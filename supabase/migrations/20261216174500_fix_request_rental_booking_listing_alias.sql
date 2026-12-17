DO $$
DECLARE
  property_id_type text;
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'public.properties must exist before repairing rental booking requests';
  END IF;

  SELECT format_type(atttypid, atttypmod)
  INTO property_id_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'id'
    AND attnum > 0
    AND NOT attisdropped;

  IF property_id_type IS NULL THEN
    RAISE EXCEPTION 'public.properties.id is required for rental bookings';
  END IF;

  EXECUTE format($function$
    CREATE OR REPLACE FUNCTION public.request_rental_booking(
      p_property_id %s,
      p_check_in date,
      p_check_out date,
      p_message text DEFAULT NULL
    )
    RETURNS TABLE (
      booking_id uuid,
      conversation_id uuid,
      check_in date,
      check_out date,
      rental_period text,
      unit_price numeric,
      total_price numeric,
      currency text,
      status text
    )
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $body$
    DECLARE
      listing record;
      tenant_user_id uuid := auth.uid();
      participant_one_id uuid;
      participant_two_id uuid;
      conversation_row_id uuid;
      nights integer;
      billing_units integer;
      price_per_unit numeric;
      booking_total numeric;
      new_booking_id uuid;
      clean_message text;
    BEGIN
      IF tenant_user_id IS NULL THEN
        RAISE EXCEPTION 'Sign in before requesting a rental'
          USING ERRCODE = '42501';
      END IF;
      IF p_check_in IS NULL OR p_check_out IS NULL
        OR p_check_in < CURRENT_DATE
        OR p_check_in >= p_check_out THEN
        RAISE EXCEPTION 'booking_dates_invalid'
          USING ERRCODE = '22023';
      END IF;
      IF p_message IS NOT NULL AND char_length(p_message) > 2000 THEN
        RAISE EXCEPTION 'booking_message_too_long'
          USING ERRCODE = '22023';
      END IF;

      SELECT property_listing.*
      INTO listing
      FROM public.properties AS property_listing
      WHERE property_listing.id = p_property_id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'This rental listing cannot be booked by this user'
          USING ERRCODE = '42501';
      END IF;
      IF listing.type IS DISTINCT FROM 'Rent'
        OR listing.owner_id IS NULL
        OR listing.owner_id = tenant_user_id THEN
        RAISE EXCEPTION 'This rental listing cannot be booked by this user'
          USING ERRCODE = '42501';
      END IF;
      IF listing.availability_status IS DISTINCT FROM 'available' THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF listing.rental_period IS NULL
        OR listing.rental_period NOT IN ('daily', 'weekly', 'monthly', 'yearly') THEN
        RAISE EXCEPTION 'The listing has no valid rental pricing period'
          USING ERRCODE = '22023';
      END IF;
      IF listing.availability_start IS NOT NULL
        AND p_check_in < listing.availability_start THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF listing.availability_end IS NOT NULL
        AND p_check_out - 1 > listing.availability_end THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF listing.price IS NULL
        OR listing.price::text !~ '^[0-9]+([.][0-9]+)?$' THEN
        RAISE EXCEPTION 'The listing price is invalid'
          USING ERRCODE = '22023';
      END IF;

      price_per_unit := listing.price::numeric;
      IF price_per_unit <= 0
        OR listing.currency IS NULL
        OR listing.currency NOT IN ('MAD', 'EUR') THEN
        RAISE EXCEPTION 'The listing price or currency is invalid'
          USING ERRCODE = '22023';
      END IF;

      nights := p_check_out - p_check_in;
      billing_units := CASE listing.rental_period
        WHEN 'daily' THEN nights
        WHEN 'weekly' THEN ceil(nights::numeric / 7)::integer
        WHEN 'monthly' THEN ceil(nights::numeric / 30)::integer
        WHEN 'yearly' THEN ceil(nights::numeric / 365)::integer
      END;
      booking_total := round(price_per_unit * billing_units, 2);
      clean_message := NULLIF(btrim(p_message), '');

      IF EXISTS (
        SELECT 1
        FROM public.property_occupancy_periods AS occupied
        WHERE occupied.property_id = p_property_id
          AND p_check_in <= occupied.end_date
          AND p_check_out > occupied.start_date
      ) OR EXISTS (
        SELECT 1
        FROM public.rental_bookings AS existing_booking
        WHERE existing_booking.property_id = p_property_id
          AND existing_booking.status = 'accepted'
          AND existing_booking.check_in < p_check_out
          AND existing_booking.check_out > p_check_in
      ) THEN
        RAISE EXCEPTION 'booking_dates_unavailable'
          USING ERRCODE = '23P01';
      END IF;

      participant_one_id := LEAST(tenant_user_id, listing.owner_id);
      participant_two_id := GREATEST(tenant_user_id, listing.owner_id);
      INSERT INTO public.conversations (
        property_id,
        participant_one_id,
        participant_two_id
      )
      VALUES (
        p_property_id,
        participant_one_id,
        participant_two_id
      )
      ON CONFLICT (property_id, participant_one_id, participant_two_id)
      DO NOTHING;

      SELECT conversation.id
      INTO conversation_row_id
      FROM public.conversations AS conversation
      WHERE conversation.property_id = p_property_id
        AND conversation.participant_one_id = participant_one_id
        AND conversation.participant_two_id = participant_two_id;

      INSERT INTO public.rental_bookings (
        property_id,
        tenant_id,
        conversation_id,
        check_in,
        check_out,
        rental_period,
        unit_price,
        total_price,
        currency,
        request_message
      )
      VALUES (
        p_property_id,
        tenant_user_id,
        conversation_row_id,
        p_check_in,
        p_check_out,
        listing.rental_period,
        price_per_unit,
        booking_total,
        listing.currency,
        clean_message
      )
      RETURNING id INTO new_booking_id;

      RETURN QUERY
      SELECT
        new_booking_id,
        conversation_row_id,
        p_check_in,
        p_check_out,
        listing.rental_period,
        price_per_unit,
        booking_total,
        listing.currency,
        'pending'::text;
    END;
    $body$
  $function$, property_id_type);

  EXECUTE format(
    'REVOKE ALL ON FUNCTION public.request_rental_booking(%s, date, date, text)
       FROM PUBLIC, anon, authenticated',
    property_id_type
  );
  EXECUTE format(
    'GRANT EXECUTE ON FUNCTION public.request_rental_booking(%s, date, date, text)
       TO authenticated',
    property_id_type
  );
END;
$$;
