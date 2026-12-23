-- Remove unnecessary client-side DDL privileges from existing public tables.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE UPDATE ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- Secure future objects created by the migration role by default.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;

-- Security-definer RPCs must never allow booking on hidden/removed listings.
CREATE OR REPLACE FUNCTION public.request_rental_booking(p_property_id bigint, p_check_in date, p_check_out date, p_message text DEFAULT NULL::text)
 RETURNS TABLE(booking_id uuid, conversation_id uuid, check_in date, check_out date, rental_period text, unit_price numeric, total_price numeric, currency text, status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
    DECLARE
      v_listing record;
      v_tenant_user_id uuid := auth.uid();
      v_conversation_participant_one_id uuid;
      v_conversation_participant_two_id uuid;
      v_conversation_row_id uuid;
      v_nights integer;
      v_billing_units integer;
      v_price_per_unit numeric;
      v_booking_total numeric;
      v_new_booking_id uuid;
      v_clean_message text;
    BEGIN
      IF v_tenant_user_id IS NULL THEN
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
      INTO v_listing
      FROM public.properties AS property_listing
      WHERE property_listing.id = p_property_id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'This rental listing cannot be booked by this user'
          USING ERRCODE = '42501';
      END IF;
      IF v_listing.moderation_status IS DISTINCT FROM 'published' THEN
        RAISE EXCEPTION 'This rental listing is not available for booking'
          USING ERRCODE = '42501';
      END IF;
      IF v_listing.type IS DISTINCT FROM 'Rent'
        OR v_listing.owner_id IS NULL
        OR v_listing.owner_id = v_tenant_user_id THEN
        RAISE EXCEPTION 'This rental listing cannot be booked by this user'
          USING ERRCODE = '42501';
      END IF;
      IF v_listing.availability_status IS DISTINCT FROM 'available' THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF v_listing.rental_period IS NULL
        OR v_listing.rental_period NOT IN ('daily', 'weekly', 'monthly', 'yearly') THEN
        RAISE EXCEPTION 'The listing has no valid rental pricing period'
          USING ERRCODE = '22023';
      END IF;
      IF v_listing.availability_start IS NOT NULL
        AND p_check_in < v_listing.availability_start THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF v_listing.availability_end IS NOT NULL
        AND p_check_out - 1 > v_listing.availability_end THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF v_listing.price IS NULL
        OR v_listing.price::text !~ '^[0-9]+([.][0-9]+)?$' THEN
        RAISE EXCEPTION 'The listing price is invalid'
          USING ERRCODE = '22023';
      END IF;

      v_price_per_unit := v_listing.price::numeric;
      IF v_price_per_unit <= 0
        OR v_listing.currency IS NULL
        OR v_listing.currency NOT IN ('MAD', 'EUR') THEN
        RAISE EXCEPTION 'The listing price or currency is invalid'
          USING ERRCODE = '22023';
      END IF;

      v_nights := p_check_out - p_check_in;
      v_billing_units := CASE v_listing.rental_period
        WHEN 'daily' THEN v_nights
        WHEN 'weekly' THEN ceil(v_nights::numeric / 7)::integer
        WHEN 'monthly' THEN ceil(v_nights::numeric / 30)::integer
        WHEN 'yearly' THEN ceil(v_nights::numeric / 365)::integer
      END;
      v_booking_total := round(v_price_per_unit * v_billing_units, 2);
      v_clean_message := NULLIF(btrim(p_message), '');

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

      v_conversation_participant_one_id :=
        LEAST(v_tenant_user_id, v_listing.owner_id);
      v_conversation_participant_two_id :=
        GREATEST(v_tenant_user_id, v_listing.owner_id);
      INSERT INTO public.conversations (
        property_id,
        participant_one_id,
        participant_two_id
      )
      VALUES (
        p_property_id,
        v_conversation_participant_one_id,
        v_conversation_participant_two_id
      )
      ON CONFLICT ON CONSTRAINT conversations_property_participants_unique
      DO NOTHING;

      SELECT conversation.id
      INTO v_conversation_row_id
      FROM public.conversations AS conversation
      WHERE conversation.property_id = p_property_id
        AND conversation.participant_one_id =
          v_conversation_participant_one_id
        AND conversation.participant_two_id =
          v_conversation_participant_two_id;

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
        v_tenant_user_id,
        v_conversation_row_id,
        p_check_in,
        p_check_out,
        v_listing.rental_period,
        v_price_per_unit,
        v_booking_total,
        v_listing.currency,
        v_clean_message
      )
      RETURNING id INTO v_new_booking_id;

      RETURN QUERY
      SELECT
        v_new_booking_id,
        v_conversation_row_id,
        p_check_in,
        p_check_out,
        v_listing.rental_period,
        v_price_per_unit,
        v_booking_total,
        v_listing.currency,
        'pending'::text;
    END;
    $function$
;
CREATE OR REPLACE FUNCTION public.manage_rental_booking(p_booking_id uuid, p_action text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  booking_row record;
  property_row record;
  next_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage rental bookings'
      USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL
    OR p_action NOT IN ('accept', 'reject', 'cancel', 'complete') THEN
    RAISE EXCEPTION 'Unsupported booking action'
      USING ERRCODE = '22023';
  END IF;

  SELECT booking.*
  INTO booking_row
  FROM public.rental_bookings AS booking
  WHERE booking.id = p_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The booking no longer exists'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT property_listing.*
  INTO property_row
  FROM public.properties AS property_listing
  WHERE property_listing.id = booking_row.property_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The property for this booking no longer exists'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT booking.*
  INTO booking_row
  FROM public.rental_bookings AS booking
  WHERE booking.id = p_booking_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The booking no longer exists'
      USING ERRCODE = 'P0002';
  END IF;
  IF property_row.owner_id IS DISTINCT FROM auth.uid()
    AND booking_row.tenant_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only a booking participant can manage this booking'
      USING ERRCODE = '42501';
  END IF;

  CASE p_action
    WHEN 'accept' THEN
      IF property_row.owner_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Only the property owner can accept this booking'
          USING ERRCODE = '42501';
      END IF;
      IF property_row.moderation_status IS DISTINCT FROM 'published' THEN
        RAISE EXCEPTION 'This rental listing is not available for booking'
          USING ERRCODE = 'P0001';
      END IF;
      IF booking_row.status <> 'pending'
        OR property_row.availability_status IS DISTINCT FROM 'available' THEN
        RAISE EXCEPTION 'This booking can no longer be accepted'
          USING ERRCODE = 'P0001';
      END IF;
      IF booking_row.check_in < CURRENT_DATE
        OR (
          property_row.availability_start IS NOT NULL
          AND booking_row.check_in < property_row.availability_start
        )
        OR (
          property_row.availability_end IS NOT NULL
          AND booking_row.check_out - 1 > property_row.availability_end
        ) THEN
        RAISE EXCEPTION 'booking_unavailable'
          USING ERRCODE = 'P0001';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM public.property_occupancy_periods AS occupied
        WHERE occupied.property_id = booking_row.property_id
          AND booking_row.check_in <= occupied.end_date
          AND booking_row.check_out > occupied.start_date
      ) OR EXISTS (
        SELECT 1
        FROM public.rental_bookings AS existing_booking
        WHERE existing_booking.property_id = booking_row.property_id
          AND existing_booking.id <> booking_row.id
          AND existing_booking.status = 'accepted'
          AND existing_booking.check_in < booking_row.check_out
          AND existing_booking.check_out > booking_row.check_in
      ) THEN
        RAISE EXCEPTION 'booking_dates_unavailable'
          USING ERRCODE = '23P01';
      END IF;
      next_status := 'accepted';
    WHEN 'reject' THEN
      IF property_row.owner_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Only the property owner can reject this booking'
          USING ERRCODE = '42501';
      END IF;
      IF booking_row.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending booking requests can be rejected'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'rejected';
    WHEN 'cancel' THEN
      IF booking_row.status = 'pending'
        AND booking_row.tenant_id = auth.uid() THEN
        next_status := 'cancelled';
      ELSIF booking_row.status = 'accepted'
        AND property_row.owner_id = auth.uid() THEN
        next_status := 'cancelled';
      ELSE
        RAISE EXCEPTION
          'Tenants can cancel pending requests and owners can cancel accepted bookings'
          USING ERRCODE = 'P0001';
      END IF;
    WHEN 'complete' THEN
      IF property_row.owner_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Only the property owner can complete this booking'
          USING ERRCODE = '42501';
      END IF;
      IF booking_row.status <> 'accepted'
        OR booking_row.check_out > CURRENT_DATE THEN
        RAISE EXCEPTION 'A booking can be completed only after check-out'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'completed';
  END CASE;

  UPDATE public.rental_bookings AS booking
  SET status = next_status,
      updated_at = now()
  WHERE booking.id = p_booking_id;

  RETURN next_status;
END;
$function$
;
