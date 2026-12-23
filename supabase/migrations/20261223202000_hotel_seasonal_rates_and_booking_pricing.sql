CREATE TABLE public.hotel_seasonal_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_type_id uuid REFERENCES public.hotel_room_types(id) ON DELETE CASCADE,
  hotel_room_id uuid REFERENCES public.hotel_rooms(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  price_per_night numeric(12,2) NOT NULL CHECK (price_per_night > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hotel_seasonal_rates_one_target CHECK (
    (room_type_id IS NOT NULL AND hotel_room_id IS NULL)
    OR (room_type_id IS NULL AND hotel_room_id IS NOT NULL)
  ),
  CONSTRAINT hotel_seasonal_rates_valid_dates CHECK (end_date > start_date)
);

ALTER TABLE public.hotel_seasonal_rates ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hotel_seasonal_rates TO authenticated;
GRANT SELECT ON public.hotel_seasonal_rates TO anon;

CREATE POLICY hotel_seasonal_rates_select_visible
ON public.hotel_seasonal_rates FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotels h
    WHERE h.id = hotel_seasonal_rates.hotel_id
      AND (h.verification_status = 'verified'
        OR h.owner_id = (SELECT auth.uid())
        OR (SELECT public.is_platform_admin()))
  )
);

CREATE POLICY hotel_seasonal_rates_insert_owner
ON public.hotel_seasonal_rates FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels h
    WHERE h.id = hotel_seasonal_rates.hotel_id
      AND h.owner_id = (SELECT auth.uid())
  )
  AND (
    (room_type_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.hotel_room_types rt
      WHERE rt.id = hotel_seasonal_rates.room_type_id
        AND rt.hotel_id = hotel_seasonal_rates.hotel_id
    ))
    OR
    (hotel_room_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.hotel_rooms r
      WHERE r.id = hotel_seasonal_rates.hotel_room_id
        AND r.hotel_id = hotel_seasonal_rates.hotel_id
    ))
  )
);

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
);

CREATE POLICY hotel_seasonal_rates_delete_owner
ON public.hotel_seasonal_rates FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.hotels h
    WHERE h.id = hotel_seasonal_rates.hotel_id
      AND h.owner_id = (SELECT auth.uid()))
);

CREATE INDEX hotel_seasonal_rates_room_type_dates_idx
ON public.hotel_seasonal_rates(room_type_id, start_date, end_date)
WHERE is_active AND room_type_id IS NOT NULL;
CREATE INDEX hotel_seasonal_rates_individual_room_dates_idx
ON public.hotel_seasonal_rates(hotel_room_id, start_date, end_date)
WHERE is_active AND hotel_room_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.create_hotel_booking(
  p_hotel_id uuid,
  p_check_in date,
  p_check_out date,
  p_num_adults integer,
  p_num_children integer,
  p_num_rooms integer,
  p_booking_mode text,
  p_room_type_id uuid DEFAULT NULL,
  p_room_ids uuid[] DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_guest uuid := auth.uid();
  v_hotel public.hotels%ROWTYPE;
  v_type public.hotel_room_types%ROWTYPE;
  v_price numeric(12,2);
  v_capacity integer;
  v_nights integer;
  v_total numeric(14,2);
  v_booking_id uuid;
  v_room_count integer;
  v_room_capacity integer;
  v_room_ids uuid[];
  v_reserved integer;
BEGIN
  IF v_guest IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_in < CURRENT_DATE
     OR p_check_out <= p_check_in OR p_check_out - p_check_in > 365 THEN
    RAISE EXCEPTION 'Invalid booking dates';
  END IF;
  IF p_num_adults NOT BETWEEN 1 AND 100
     OR coalesce(p_num_children,0) NOT BETWEEN 0 AND 100
     OR p_num_rooms NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid guest or room count';
  END IF;
  IF p_booking_mode NOT IN ('instant','request_to_book') THEN
    RAISE EXCEPTION 'Invalid booking mode';
  END IF;

  SELECT * INTO v_hotel FROM public.hotels WHERE id = p_hotel_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Hotel not found'; END IF;
  IF v_hotel.verification_status <> 'verified' THEN RAISE EXCEPTION 'Hotel is not available for booking'; END IF;
  IF v_hotel.booking_mode NOT IN (p_booking_mode,'both') THEN
    RAISE EXCEPTION 'This hotel does not allow the selected booking mode';
  END IF;
  v_nights := p_check_out - p_check_in;

  IF v_hotel.room_management_mode = 'room_types' THEN
    IF p_room_type_id IS NULL OR coalesce(cardinality(p_room_ids),0) > 0 THEN
      RAISE EXCEPTION 'Select one room type';
    END IF;
    SELECT * INTO v_type FROM public.hotel_room_types
      WHERE id = p_room_type_id AND hotel_id = p_hotel_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Room type not found'; END IF;
    IF p_num_adults + coalesce(p_num_children,0) > v_type.capacity * p_num_rooms THEN
      RAISE EXCEPTION 'Guest count exceeds room capacity';
    END IF;
    SELECT coalesce(sum(b.num_rooms),0) INTO v_reserved
    FROM public.hotel_bookings b
    WHERE b.room_type_id = p_room_type_id
      AND b.check_in < p_check_out AND b.check_out > p_check_in
      AND (b.status IN ('accepted','checked_in')
        OR (b.status = 'pending' AND b.created_at > now() - interval '48 hours'));
    IF v_reserved + p_num_rooms > v_type.total_rooms THEN
      RAISE EXCEPTION 'Not enough rooms available for these dates';
    END IF;
    SELECT avg(coalesce(rate.price_per_night, v_type.price_per_night))
      INTO v_price
    FROM generate_series(p_check_in, p_check_out - 1, interval '1 day') AS stay(day)
    LEFT JOIN LATERAL (
      SELECT sr.price_per_night
      FROM public.hotel_seasonal_rates sr
      WHERE sr.room_type_id = p_room_type_id
        AND sr.is_active
        AND sr.start_date <= stay.day::date
        AND sr.end_date > stay.day::date
      ORDER BY sr.created_at DESC
      LIMIT 1
    ) rate ON true;
    v_price := coalesce(v_price, v_type.price_per_night);
  ELSIF v_hotel.room_management_mode = 'individual_rooms' THEN
    IF p_room_type_id IS NOT NULL OR coalesce(cardinality(p_room_ids),0) <> p_num_rooms THEN
      RAISE EXCEPTION 'Select exactly the requested individual rooms';
    END IF;
    SELECT array_agg(x ORDER BY x) INTO v_room_ids
    FROM (SELECT DISTINCT unnest(p_room_ids) x) q;
    IF coalesce(cardinality(v_room_ids),0) <> p_num_rooms THEN
      RAISE EXCEPTION 'Duplicate room selection';
    END IF;
    PERFORM 1 FROM public.hotel_rooms
      WHERE id = ANY(v_room_ids) AND hotel_id = p_hotel_id AND status = 'available'
      ORDER BY id FOR UPDATE;
    GET DIAGNOSTICS v_room_count = ROW_COUNT;
    IF v_room_count <> p_num_rooms THEN
      RAISE EXCEPTION 'One or more selected rooms are unavailable';
    END IF;
    SELECT sum(capacity) INTO v_room_capacity
    FROM public.hotel_rooms
    WHERE id = ANY(v_room_ids) AND hotel_id = p_hotel_id;
    IF p_num_adults + coalesce(p_num_children,0) > v_room_capacity THEN
      RAISE EXCEPTION 'Guest count exceeds room capacity';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.hotel_booking_rooms br
      JOIN public.hotel_bookings b ON b.id = br.booking_id
      WHERE br.hotel_room_id = ANY(v_room_ids)
        AND br.is_active
        AND b.check_in < p_check_out AND b.check_out > p_check_in
        AND (b.status IN ('accepted','checked_in')
          OR (b.status = 'pending' AND b.created_at > now() - interval '48 hours'))
    ) THEN
      RAISE EXCEPTION 'One or more selected rooms are already booked for these dates';
    END IF;
    SELECT avg(daily.total_price)
      INTO v_price
    FROM generate_series(p_check_in, p_check_out - 1, interval '1 day') AS stay(day)
    CROSS JOIN LATERAL (
      SELECT sum(coalesce(rate.price_per_night, r.price_per_night)) AS total_price
      FROM public.hotel_rooms r
      LEFT JOIN LATERAL (
        SELECT sr.price_per_night
        FROM public.hotel_seasonal_rates sr
        WHERE sr.hotel_room_id = r.id
          AND sr.is_active
          AND sr.start_date <= stay.day::date
          AND sr.end_date > stay.day::date
        ORDER BY sr.created_at DESC
        LIMIT 1
      ) rate ON true
      WHERE r.id = ANY(v_room_ids)
        AND r.hotel_id = p_hotel_id
    ) daily;
    v_price := coalesce(v_price, 0);
  ELSE
    RAISE EXCEPTION 'Unsupported hotel room management mode';
  END IF;

  v_total := v_price * v_nights *
    CASE WHEN v_hotel.room_management_mode = 'room_types' THEN p_num_rooms ELSE 1 END;

  INSERT INTO public.hotel_bookings(
    hotel_id, guest_id, check_in, check_out, num_adults, num_children,
    num_rooms, booking_mode, status, room_type_id, price_per_night,
    num_nights, total_price, currency, accepted_at
  )
  VALUES(
    p_hotel_id, v_guest, p_check_in, p_check_out, p_num_adults,
    coalesce(p_num_children,0), p_num_rooms, p_booking_mode,
    CASE WHEN p_booking_mode = 'instant' THEN 'accepted' ELSE 'pending' END,
    p_room_type_id, v_price, v_nights, v_total, v_hotel.currency,
    CASE WHEN p_booking_mode = 'instant' THEN now() ELSE NULL END
  )
  RETURNING id INTO v_booking_id;

  IF v_hotel.room_management_mode = 'individual_rooms' THEN
    INSERT INTO public.hotel_booking_rooms(booking_id, hotel_room_id)
    SELECT v_booking_id, unnest(v_room_ids);
  END IF;

  IF v_hotel.owner_id <> v_guest THEN
    IF p_booking_mode = 'instant' THEN
      INSERT INTO public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
      VALUES(v_hotel.owner_id, v_guest, v_booking_id, 'hotel_booking_instant')
      ON CONFLICT (hotel_booking_id, notification_type)
        WHERE hotel_booking_id IS NOT NULL DO NOTHING;
      INSERT INTO public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
      VALUES(v_guest, v_hotel.owner_id, v_booking_id, 'hotel_booking_accepted')
      ON CONFLICT (hotel_booking_id, notification_type)
        WHERE hotel_booking_id IS NOT NULL DO NOTHING;
    ELSE
      INSERT INTO public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
      VALUES(v_hotel.owner_id, v_guest, v_booking_id, 'hotel_booking_request')
      ON CONFLICT (hotel_booking_id, notification_type)
        WHERE hotel_booking_id IS NOT NULL DO NOTHING;
    END IF;
  END IF;

  RETURN v_booking_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[])
  TO authenticated;