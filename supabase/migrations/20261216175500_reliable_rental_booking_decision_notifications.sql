DO $$
BEGIN
  IF to_regclass('public.rental_bookings') IS NULL
    OR to_regclass('public.notifications') IS NULL
    OR to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'Apply the rental booking and notification migrations before this correction';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.notifications AS existing_notification
    WHERE existing_notification.booking_id IS NOT NULL
    GROUP BY
      existing_notification.booking_id,
      existing_notification.notification_type
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Duplicate booking notifications exist; resolve them before adding deduplication';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS notifications_booking_event_once_idx
  ON public.notifications (booking_id, notification_type)
  WHERE booking_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.notify_rental_booking_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_property_owner_id uuid;
  v_event_type text;
  v_recipient_user_id uuid;
  v_actor_user_id uuid;
BEGIN
  SELECT property_row.owner_id
  INTO v_property_owner_id
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'pending' THEN
      v_event_type := 'booking_request';
      v_recipient_user_id := v_property_owner_id;
      v_actor_user_id := NEW.tenant_id;
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    CASE NEW.status
      WHEN 'accepted' THEN
        v_event_type := 'booking_accepted';
        v_recipient_user_id := NEW.tenant_id;
        v_actor_user_id := v_property_owner_id;
      WHEN 'rejected' THEN
        v_event_type := 'booking_rejected';
        v_recipient_user_id := NEW.tenant_id;
        v_actor_user_id := v_property_owner_id;
      WHEN 'cancelled' THEN
        v_event_type := 'booking_cancelled';
        IF OLD.status = 'pending' AND auth.uid() = NEW.tenant_id THEN
          v_recipient_user_id := v_property_owner_id;
          v_actor_user_id := NEW.tenant_id;
        ELSE
          v_recipient_user_id := NEW.tenant_id;
          v_actor_user_id := v_property_owner_id;
        END IF;
      WHEN 'completed' THEN
        v_event_type := 'booking_completed';
        v_recipient_user_id := NEW.tenant_id;
        v_actor_user_id := v_property_owner_id;
      ELSE
        RETURN NEW;
    END CASE;
  ELSE
    RETURN NEW;
  END IF;

  IF v_event_type IS NOT NULL
    AND v_recipient_user_id IS NOT NULL
    AND v_actor_user_id IS NOT NULL
    AND v_recipient_user_id <> v_actor_user_id THEN
    INSERT INTO public.notifications (
      recipient_id,
      actor_id,
      conversation_id,
      message_id,
      booking_id,
      notification_type
    )
    VALUES (
      v_recipient_user_id,
      v_actor_user_id,
      NEW.conversation_id,
      NULL,
      NEW.id,
      v_event_type
    )
    ON CONFLICT (booking_id, notification_type)
      WHERE booking_id IS NOT NULL
    DO NOTHING;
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
$$;

REVOKE ALL ON FUNCTION public.manage_rental_booking(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_rental_booking(uuid, text)
  TO authenticated;
