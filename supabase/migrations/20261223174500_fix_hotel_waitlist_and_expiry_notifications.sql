-- Keep the notification constraint aligned with the hotel booking and waitlist
-- events emitted by the current RPCs and trigger functions.
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_activity_target_valid;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_activity_target_valid CHECK (
    (
      notification_type = 'message'
      AND conversation_id IS NOT NULL
      AND message_id IS NOT NULL
      AND booking_id IS NULL
      AND hotel_booking_id IS NULL
      AND hotel_waitlist_request_id IS NULL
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
      AND hotel_booking_id IS NULL
      AND hotel_waitlist_request_id IS NULL
    )
    OR (
      notification_type IN (
        'hotel_booking_request',
        'hotel_booking_accepted',
        'hotel_booking_rejected',
        'hotel_booking_cancelled',
        'hotel_booking_instant',
        'hotel_booking_expired'
      )
      AND hotel_booking_id IS NOT NULL
      AND message_id IS NULL
      AND booking_id IS NULL
      AND hotel_waitlist_request_id IS NULL
    )
    OR (
      notification_type = 'hotel_waitlist_available'
      AND hotel_waitlist_request_id IS NOT NULL
      AND message_id IS NULL
      AND booking_id IS NULL
      AND hotel_booking_id IS NULL
    )
  );

-- A rejected or expired reservation releases inventory just like a cancellation.
-- Notify matching waitlist guests for every transition from an inventory-holding
-- state to a released state.
CREATE OR REPLACE FUNCTION public.mark_hotel_waitlist_availability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid;
  v_request record;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     AND OLD.status IN ('pending', 'accepted', 'checked_in')
     AND NEW.status IN ('cancelled', 'rejected', 'expired') THEN
    SELECT h.owner_id INTO v_owner_id
    FROM public.hotels h
    WHERE h.id = NEW.hotel_id;

    FOR v_request IN
      UPDATE public.hotel_waitlist_requests w
      SET status = 'availability_open', updated_at = now()
      WHERE w.hotel_id = NEW.hotel_id
        AND w.status = 'waiting'
        AND w.check_in < NEW.check_out
        AND w.check_out > NEW.check_in
        AND (w.room_type_id IS NULL OR w.room_type_id = NEW.room_type_id)
      RETURNING w.id, w.guest_id
    LOOP
      INSERT INTO public.notifications(
        recipient_id, actor_id, notification_type, hotel_waitlist_request_id
      )
      VALUES (
        v_request.guest_id, v_owner_id, 'hotel_waitlist_available', v_request.id
      )
      ON CONFLICT (hotel_waitlist_request_id, notification_type)
      WHERE hotel_waitlist_request_id IS NOT NULL
      DO NOTHING;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_hotel_waitlist_availability()
  FROM PUBLIC, anon, authenticated;
