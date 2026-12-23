CREATE OR REPLACE FUNCTION public.join_hotel_waitlist(
  p_hotel_id uuid,
  p_check_in date,
  p_check_out date,
  p_num_adults integer,
  p_num_children integer,
  p_num_rooms integer,
  p_room_type_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_hotel public.hotels%ROWTYPE;
  v_request uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_check_in IS NULL OR p_check_out IS NULL
     OR p_check_in < CURRENT_DATE
     OR p_check_out <= p_check_in
     OR p_check_out - p_check_in > 365 THEN
    RAISE EXCEPTION 'Invalid waitlist dates';
  END IF;

  IF p_num_adults NOT BETWEEN 1 AND 100
     OR coalesce(p_num_children, 0) NOT BETWEEN 0 AND 100
     OR p_num_rooms NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid waitlist guest or room count';
  END IF;

  SELECT * INTO v_hotel
  FROM public.hotels
  WHERE id = p_hotel_id
  FOR UPDATE;

  IF NOT FOUND OR v_hotel.verification_status <> 'verified' THEN
    RAISE EXCEPTION 'Hotel is not available';
  END IF;

  IF v_hotel.room_management_mode = 'room_types' THEN
    IF p_room_type_id IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.hotel_room_types
      WHERE id = p_room_type_id
        AND hotel_id = p_hotel_id
    ) THEN
      RAISE EXCEPTION 'Select a valid room type';
    END IF;
  ELSIF v_hotel.room_management_mode = 'individual_rooms' THEN
    IF p_room_type_id IS NOT NULL THEN
      RAISE EXCEPTION 'Individual-room hotels do not use a room type';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported hotel room management mode';
  END IF;

  INSERT INTO public.hotel_waitlist_requests(
    hotel_id, guest_id, check_in, check_out, room_type_id,
    num_rooms, num_adults, num_children
  )
  VALUES (
    p_hotel_id, v_user, p_check_in, p_check_out, p_room_type_id,
    p_num_rooms, p_num_adults, coalesce(p_num_children, 0)
  )
  RETURNING id INTO v_request;

  RETURN v_request;
END;
$function$;

REVOKE ALL ON FUNCTION public.join_hotel_waitlist(uuid,date,date,integer,integer,integer,uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_hotel_waitlist(uuid,date,date,integer,integer,integer,uuid)
  TO authenticated;
