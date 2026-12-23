ALTER TABLE public.hotel_seasonal_rates
  DROP CONSTRAINT hotel_seasonal_rates_room_type_no_overlap,
  DROP CONSTRAINT hotel_seasonal_rates_individual_room_no_overlap;

ALTER TABLE public.hotel_seasonal_rates
  ADD CONSTRAINT hotel_seasonal_rates_room_type_no_overlap
  EXCLUDE USING gist (
    room_type_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  ) WHERE (is_active AND room_type_id IS NOT NULL);

ALTER TABLE public.hotel_seasonal_rates
  ADD CONSTRAINT hotel_seasonal_rates_individual_room_no_overlap
  EXCLUDE USING gist (
    hotel_room_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  ) WHERE (is_active AND hotel_room_id IS NOT NULL);

DROP POLICY hotel_seasonal_rates_update_owner ON public.hotel_seasonal_rates;
CREATE POLICY hotel_seasonal_rates_update_owner
ON public.hotel_seasonal_rates FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.hotels h
    WHERE h.id = hotel_seasonal_rates.hotel_id
      AND h.owner_id = (SELECT auth.uid()))
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.hotels h
    WHERE h.id = hotel_seasonal_rates.hotel_id
      AND h.owner_id = (SELECT auth.uid()))
  AND (
    (room_type_id IS NOT NULL AND hotel_room_id IS NULL AND EXISTS (
      SELECT 1 FROM public.hotel_room_types rt
      WHERE rt.id = hotel_seasonal_rates.room_type_id
        AND rt.hotel_id = hotel_seasonal_rates.hotel_id
    ))
    OR
    (hotel_room_id IS NOT NULL AND room_type_id IS NULL AND EXISTS (
      SELECT 1 FROM public.hotel_rooms r
      WHERE r.id = hotel_seasonal_rates.hotel_room_id
        AND r.hotel_id = hotel_seasonal_rates.hotel_id
    ))
  )
);