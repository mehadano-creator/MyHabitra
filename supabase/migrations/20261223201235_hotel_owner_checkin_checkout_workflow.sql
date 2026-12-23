CREATE OR REPLACE FUNCTION public.update_hotel_booking_stay_status(
  p_booking_id uuid,
  p_new_status text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_booking public.hotel_bookings%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_new_status NOT IN ('checked_in', 'checked_out') THEN
    RAISE EXCEPTION 'Invalid stay status';
  END IF;

  SELECT b.* INTO v_booking
  FROM public.hotel_bookings b
  JOIN public.hotels h ON h.id = b.hotel_id
  WHERE b.id = p_booking_id
    AND h.owner_id = v_user
  FOR UPDATE OF b;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found or not authorized';
  END IF;

  IF p_new_status = 'checked_in' THEN
    IF v_booking.status <> 'accepted' THEN
      RAISE EXCEPTION 'Only accepted bookings can be checked in';
    END IF;
    IF CURRENT_DATE < v_booking.check_in THEN
      RAISE EXCEPTION 'Check-in date has not started';
    END IF;
  ELSE
    IF v_booking.status <> 'checked_in' THEN
      RAISE EXCEPTION 'Only checked-in bookings can be checked out';
    END IF;
    IF CURRENT_DATE < v_booking.check_out THEN
      RAISE EXCEPTION 'Check-out date has not arrived';
    END IF;
  END IF;

  UPDATE public.hotel_bookings
  SET status = p_new_status, updated_at = now()
  WHERE id = p_booking_id;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_hotel_booking_stay_status(uuid,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_hotel_booking_stay_status(uuid,text)
  TO authenticated;

DO $migration$
DECLARE
  v_definition text;
  v_old text := 'NEW.status IN (''cancelled'', ''rejected'', ''expired'')';
  v_new text := 'NEW.status IN (''cancelled'', ''rejected'', ''expired'', ''checked_out'')';
BEGIN
  SELECT pg_get_functiondef('public.mark_hotel_waitlist_availability()'::regprocedure)
    INTO v_definition;
  IF position(v_old in v_definition) = 0 THEN
    RAISE EXCEPTION 'Could not safely extend hotel waitlist release statuses';
  END IF;
  v_definition := replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$migration$;
