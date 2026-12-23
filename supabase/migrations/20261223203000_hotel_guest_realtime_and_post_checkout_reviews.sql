CREATE OR REPLACE FUNCTION public.submit_hotel_review(
  p_booking_id uuid,
  p_rating integer,
  p_comment text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_booking public.hotel_bookings%ROWTYPE;
  v_review_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5';
  END IF;
  IF char_length(coalesce(p_comment, '')) > 2000 THEN
    RAISE EXCEPTION 'Review is too long';
  END IF;
  SELECT b.* INTO v_booking
  FROM public.hotel_bookings b
  JOIN public.hotels h ON h.id = b.hotel_id
  WHERE b.id = p_booking_id AND b.guest_id = v_user AND h.owner_id <> v_user
  FOR UPDATE OF b;
  IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found or not eligible for review'; END IF;
  IF v_booking.status NOT IN ('accepted', 'checked_out')
     OR v_booking.check_out > current_date THEN
    RAISE EXCEPTION 'You can review this stay after checkout';
  END IF;
  INSERT INTO public.hotel_reviews(booking_id, hotel_id, guest_id, rating, comment)
  VALUES (v_booking.id, v_booking.hotel_id, v_user, p_rating, btrim(coalesce(p_comment, '')))
  RETURNING id INTO v_review_id;
  RETURN v_review_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'This stay has already been reviewed';
END;
$function$;
REVOKE ALL ON FUNCTION public.submit_hotel_review(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_hotel_review(uuid, integer, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.hotel_bookings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hotel_reviews;