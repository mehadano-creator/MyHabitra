ALTER TABLE public.hotel_seasonal_rates
  ADD CONSTRAINT hotel_seasonal_rates_room_type_no_overlap
  EXCLUDE USING gist (
    room_type_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  ) WHERE (room_type_id IS NOT NULL);

ALTER TABLE public.hotel_seasonal_rates
  ADD CONSTRAINT hotel_seasonal_rates_individual_room_no_overlap
  EXCLUDE USING gist (
    hotel_room_id WITH =,
    daterange(start_date, end_date, '[)') WITH &&
  ) WHERE (hotel_room_id IS NOT NULL);