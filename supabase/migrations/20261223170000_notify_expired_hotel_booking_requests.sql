-- Notify the guest when a stale hotel request is expired during owner review.
CREATE OR REPLACE FUNCTION public.respond_to_hotel_booking(p_booking_id uuid, p_decision text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_booking public.hotel_bookings%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_decision NOT IN ('accept','reject') THEN
    RAISE EXCEPTION 'Invalid decision';
  END IF;

  SELECT b.* INTO v_booking
  FROM public.hotel_bookings b
  JOIN public.hotels h ON h.id = b.hotel_id
  WHERE b.id = p_booking_id AND h.owner_id = v_user
  FOR UPDATE OF b;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found or not authorized';
  END IF;
  IF v_booking.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending requests can be processed';
  END IF;

  IF v_booking.created_at <= now() - interval '48 hours' THEN
    UPDATE public.hotel_bookings
    SET status = 'expired', updated_at = now()
    WHERE id = p_booking_id;

    UPDATE public.hotel_booking_rooms
    SET is_active = false
    WHERE booking_id = p_booking_id;

    INSERT INTO public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
    VALUES (v_booking.guest_id, v_user, p_booking_id, 'hotel_booking_expired')
    ON CONFLICT (hotel_booking_id, notification_type)
      WHERE hotel_booking_id IS NOT NULL DO NOTHING;

    RETURN false;
  END IF;

  IF p_decision = 'accept' THEN
    UPDATE public.hotel_bookings
    SET status = 'accepted', accepted_at = now(), updated_at = now()
    WHERE id = p_booking_id;
  ELSE
    UPDATE public.hotel_bookings
    SET status = 'rejected', rejected_at = now(), updated_at = now()
    WHERE id = p_booking_id;

    UPDATE public.hotel_booking_rooms
    SET is_active = false
    WHERE booking_id = p_booking_id;
  END IF;

  INSERT INTO public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
  VALUES (
    v_booking.guest_id,
    v_user,
    p_booking_id,
    CASE WHEN p_decision = 'accept'
      THEN 'hotel_booking_accepted'
      ELSE 'hotel_booking_rejected'
    END
  )
  ON CONFLICT (hotel_booking_id, notification_type)
    WHERE hotel_booking_id IS NOT NULL DO NOTHING;

  RETURN true;
END;
$function$;
