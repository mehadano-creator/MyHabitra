CREATE OR REPLACE FUNCTION public.admin_review_hotel(
 p_hotel_id uuid,p_status text,p_review_note text DEFAULT NULL
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth,pg_temp AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.platform_admins a WHERE a.user_id=auth.uid()) THEN
  RAISE EXCEPTION 'Platform administrator access required';
 END IF;
 IF p_status NOT IN ('verified','rejected','suspended') THEN RAISE EXCEPTION 'Invalid hotel review status'; END IF;
 UPDATE public.hotels
 SET verification_status=p_status,verified_by_admin_id=auth.uid(),
     verified_at=CASE WHEN p_status='verified' THEN now() ELSE NULL END,
     metadata=coalesce(metadata,'{}'::jsonb) ||
       jsonb_build_object('review_note',nullif(left(btrim(coalesce(p_review_note,'')),1000),''),'reviewed_at',now())
 WHERE id=p_hotel_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hotel not found'; END IF;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.admin_review_hotel(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_review_hotel(uuid,text,text) TO authenticated;

DROP POLICY IF EXISTS hotel_bookings_select_participant ON public.hotel_bookings;
CREATE POLICY hotel_bookings_select_participant ON public.hotel_bookings FOR SELECT TO authenticated
USING (guest_id=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=hotel_id AND h.owner_id=(select auth.uid())));
DROP POLICY IF EXISTS hotel_booking_rooms_select_participant ON public.hotel_booking_rooms;
CREATE POLICY hotel_booking_rooms_select_participant ON public.hotel_booking_rooms FOR SELECT TO authenticated
USING (EXISTS(SELECT 1 FROM public.hotel_bookings b JOIN public.hotels h ON h.id=b.hotel_id WHERE b.id=booking_id AND (b.guest_id=(select auth.uid()) OR h.owner_id=(select auth.uid()))));
