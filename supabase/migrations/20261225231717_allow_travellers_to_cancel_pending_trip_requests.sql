CREATE OR REPLACE FUNCTION public.cancel_my_trip_booking(p_booking_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking_row record;
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'An active signed-in account is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT booking.id, booking.status
  INTO booking_row
  FROM public.trip_bookings AS booking
  WHERE booking.id = p_booking_id
    AND booking.user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip request not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF booking_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending trip requests can be cancelled'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.trip_bookings
  SET status = 'cancelled',
      updated_at = now()
  WHERE id = p_booking_id;

  RETURN 'cancelled';
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_my_trip_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_my_trip_booking(uuid) TO authenticated;

COMMENT ON FUNCTION public.cancel_my_trip_booking(uuid) IS
  'Allows a traveller to cancel only their own pending organized-trip request.';
