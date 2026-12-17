SET search_path TO public, extensions;

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

DO $$
DECLARE
  property_id_type text;
BEGIN
  IF to_regclass('public.properties') IS NULL
    OR to_regclass('public.profiles') IS NULL
    OR to_regclass('public.property_occupancy_periods') IS NULL
    OR to_regclass('public.conversations') IS NULL
    OR to_regclass('public.messages') IS NULL
    OR to_regclass('public.notifications') IS NULL THEN
    RAISE EXCEPTION
      'Apply profiles, properties, rental availability, occupancy, messaging, and notification migrations first';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.properties'::regclass
      AND attname = 'owner_id'
      AND atttypid = 'uuid'::regtype
      AND attnum > 0
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION
      'public.properties.owner_id must exist and use uuid';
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

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'type'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'rental_period'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'price'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'currency'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'availability_status'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'availability_start'
  ) OR NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'properties'
      AND column_name = 'availability_end'
  ) THEN
    RAISE EXCEPTION
      'Apply rental-period and availability migrations before booking requests';
  END IF;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.rental_bookings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id %s NOT NULL
        REFERENCES public.properties (id) ON DELETE RESTRICT,
      tenant_id uuid NOT NULL
        REFERENCES auth.users (id) ON DELETE CASCADE,
      conversation_id uuid NOT NULL
        REFERENCES public.conversations (id) ON DELETE CASCADE,
      check_in date NOT NULL,
      check_out date NOT NULL,
      rental_period text NOT NULL
        CHECK (rental_period IN (''daily'', ''weekly'', ''monthly'', ''yearly'')),
      unit_price numeric NOT NULL CHECK (unit_price > 0),
      total_price numeric NOT NULL CHECK (total_price > 0),
      currency text NOT NULL CHECK (currency IN (''MAD'', ''EUR'')),
      request_message text
        CHECK (request_message IS NULL OR char_length(request_message) <= 2000),
      status text NOT NULL DEFAULT ''pending''
        CHECK (status IN (''pending'', ''accepted'', ''rejected'', ''cancelled'', ''completed'')),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT rental_bookings_dates_valid CHECK (check_in < check_out)
    )',
    property_id_type
  );
END;
$$;

CREATE INDEX IF NOT EXISTS rental_bookings_tenant_created_idx
  ON public.rental_bookings (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS rental_bookings_property_status_dates_idx
  ON public.rental_bookings (property_id, status, check_in, check_out);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.rental_bookings'::regclass
      AND conname = 'rental_bookings_accepted_no_overlap'
  ) THEN
    ALTER TABLE public.rental_bookings
      ADD CONSTRAINT rental_bookings_accepted_no_overlap
      EXCLUDE USING gist (
        property_id WITH =,
        daterange(check_in, check_out, '[)') WITH &&
      )
      WHERE (status = 'accepted');
  END IF;
END;
$$;

ALTER TABLE public.rental_bookings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rental_bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rental_bookings TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'rental_bookings'
      AND policyname = 'rental_bookings_participant_select'
  ) THEN
    CREATE POLICY rental_bookings_participant_select
      ON public.rental_bookings
      FOR SELECT
      TO authenticated
      USING (
        tenant_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = rental_bookings.property_id
            AND property_row.owner_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'rental_bookings'
      AND policyname = 'rental_bookings_participant_select_guard'
  ) THEN
    CREATE POLICY rental_bookings_participant_select_guard
      ON public.rental_bookings
      AS RESTRICTIVE
      FOR SELECT
      TO authenticated
      USING (
        tenant_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = rental_bookings.property_id
            AND property_row.owner_id = auth.uid()
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_occupancy_booking_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  property_owner_id uuid;
BEGIN
  SELECT property_row.owner_id
  INTO property_owner_id
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The rental property no longer exists'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.rental_bookings AS booking
    WHERE booking.property_id = NEW.property_id
      AND booking.status = 'accepted'
      AND booking.check_in <= NEW.end_date
      AND booking.check_out > NEW.start_date
  ) THEN
    RAISE EXCEPTION 'This occupancy period overlaps an accepted booking'
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_occupancy_booking_overlap()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS property_occupancy_reject_booking_overlap
  ON public.property_occupancy_periods;
CREATE TRIGGER property_occupancy_reject_booking_overlap
  BEFORE INSERT OR UPDATE OF property_id, start_date, end_date
  ON public.property_occupancy_periods
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_occupancy_booking_overlap();

CREATE OR REPLACE VIEW public.accepted_booking_dates AS
SELECT
  property_id,
  check_in AS start_date,
  check_out - 1 AS end_date
FROM public.rental_bookings
WHERE status = 'accepted';

GRANT SELECT ON public.accepted_booking_dates TO anon, authenticated;

ALTER TABLE public.notifications
  ALTER COLUMN conversation_id DROP NOT NULL,
  ALTER COLUMN message_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS booking_id uuid
    REFERENCES public.rental_bookings (id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS notification_type text NOT NULL DEFAULT 'message';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND conname = 'notifications_activity_target_valid'
  ) THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_activity_target_valid
      CHECK (
        (
          notification_type = 'message'
          AND conversation_id IS NOT NULL
          AND message_id IS NOT NULL
          AND booking_id IS NULL
        )
        OR (
          notification_type IN (
            'booking_request',
            'booking_accepted',
            'booking_rejected',
            'booking_cancelled',
            'booking_completed'
          )
          AND booking_id IS NOT NULL
          AND message_id IS NULL
        )
      )
      NOT VALID;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_rental_booking_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  property_owner_id uuid;
  event_type text;
  recipient_user_id uuid;
  actor_user_id uuid;
BEGIN
  SELECT property_row.owner_id
  INTO property_owner_id
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id;

  IF TG_OP = 'INSERT' THEN
    event_type := 'booking_request';
    recipient_user_id := property_owner_id;
    actor_user_id := NEW.tenant_id;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    event_type := CASE NEW.status
      WHEN 'accepted' THEN 'booking_accepted'
      WHEN 'rejected' THEN 'booking_rejected'
      WHEN 'cancelled' THEN 'booking_cancelled'
      WHEN 'completed' THEN 'booking_completed'
      ELSE NULL
    END;
    recipient_user_id := NEW.tenant_id;
    actor_user_id := property_owner_id;
  ELSE
    RETURN NEW;
  END IF;

  IF event_type IS NOT NULL
    AND recipient_user_id IS NOT NULL
    AND actor_user_id IS NOT NULL
    AND recipient_user_id <> actor_user_id THEN
    INSERT INTO public.notifications (
      recipient_id,
      actor_id,
      conversation_id,
      message_id,
      booking_id,
      notification_type
    )
    VALUES (
      recipient_user_id,
      actor_user_id,
      NEW.conversation_id,
      NULL,
      NEW.id,
      event_type
    );
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_rental_booking_event()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS rental_bookings_notify_participants
  ON public.rental_bookings;
CREATE TRIGGER rental_bookings_notify_participants
  AFTER INSERT OR UPDATE OF status
  ON public.rental_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_rental_booking_event();

DO $$
DECLARE
  property_id_type text;
BEGIN
  SELECT format_type(atttypid, atttypmod)
  INTO property_id_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'id'
    AND attnum > 0
    AND NOT attisdropped;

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

  EXECUTE format($function$
    CREATE OR REPLACE FUNCTION public.get_owner_rental_bookings()
    RETURNS TABLE (
      booking_id uuid,
      property_id %s,
      tenant_id uuid,
      conversation_id uuid,
      check_in date,
      check_out date,
      rental_period text,
      unit_price numeric,
      total_price numeric,
      currency text,
      request_message text,
      status text,
      created_at timestamptz,
      updated_at timestamptz,
      property_title text,
      tenant_full_name text,
      tenant_phone text,
      tenant_country text,
      tenant_city text,
      tenant_avatar_url text
    )
    LANGUAGE sql
    STABLE
    SECURITY DEFINER
    SET search_path = ''
    AS $body$
      SELECT
        booking.id,
        booking.property_id,
        booking.tenant_id,
        booking.conversation_id,
        booking.check_in,
        booking.check_out,
        booking.rental_period,
        booking.unit_price,
        booking.total_price,
        booking.currency,
        booking.request_message,
        booking.status,
        booking.created_at,
        booking.updated_at,
        property_row.title,
        profile.full_name,
        profile.phone,
        profile.country,
        profile.city,
        profile.avatar_url
      FROM public.rental_bookings AS booking
      JOIN public.properties AS property_row
        ON property_row.id = booking.property_id
      LEFT JOIN public.profiles AS profile
        ON profile.id = booking.tenant_id
      WHERE property_row.owner_id = auth.uid()
      ORDER BY booking.created_at DESC
    $body$
  $function$, property_id_type);
END;
$$;

CREATE OR REPLACE FUNCTION public.manage_rental_booking(
  p_booking_id uuid,
  p_action text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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

  SELECT listing.*
  INTO property_row
  FROM public.properties AS listing
  WHERE listing.id = booking_row.property_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The property for this booking no longer exists'
      USING ERRCODE = 'P0002';
  END IF;
  IF property_row.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the current property owner can manage this booking'
      USING ERRCODE = '42501';
  END IF;

  SELECT booking.*
  INTO booking_row
  FROM public.rental_bookings AS booking
  WHERE booking.id = p_booking_id
  FOR UPDATE;

  CASE p_action
    WHEN 'accept' THEN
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
      IF booking_row.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending booking requests can be rejected'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'rejected';
    WHEN 'cancel' THEN
      IF booking_row.status <> 'accepted' THEN
        RAISE EXCEPTION 'Only accepted bookings can be cancelled'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'cancelled';
    WHEN 'complete' THEN
      IF booking_row.status <> 'accepted'
        OR booking_row.check_out > CURRENT_DATE THEN
        RAISE EXCEPTION 'A booking can be completed only after check-out'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'completed';
  END CASE;

  UPDATE public.rental_bookings
  SET status = next_status,
      updated_at = now()
  WHERE id = p_booking_id;

  RETURN next_status;
END;
$$;

REVOKE ALL ON FUNCTION public.get_owner_rental_bookings()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.manage_rental_booking(uuid, text)
  FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  property_id_type text;
BEGIN
  SELECT format_type(atttypid, atttypmod)
  INTO property_id_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'id'
    AND attnum > 0
    AND NOT attisdropped;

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

GRANT EXECUTE ON FUNCTION public.get_owner_rental_bookings()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_rental_booking(uuid, text)
  TO authenticated;

RESET search_path;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'rental_bookings'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.rental_bookings;
      END IF;
    EXCEPTION
      WHEN insufficient_privilege THEN
        RAISE NOTICE
          'Could not enable booking Realtime; application refresh remains available';
    END;
  END IF;
END;
$$;
