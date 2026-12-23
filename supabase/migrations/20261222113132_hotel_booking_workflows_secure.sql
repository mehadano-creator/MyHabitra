-- LocaHome hotel booking workflows (applied to Supabase project zrmjxixfxzjfopanhfje).
-- The migration creates private booking records, participant-only reads, and
-- transactional RPCs. Direct client writes are revoked; all mutations validate
-- auth.uid(), hotel ownership, verification, dates, capacity and availability.

CREATE TABLE IF NOT EXISTS public.hotel_bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 hotel_id uuid NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
 guest_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 check_in date NOT NULL, check_out date NOT NULL,
 num_adults integer NOT NULL CHECK (num_adults BETWEEN 1 AND 100),
 num_children integer NOT NULL DEFAULT 0 CHECK (num_children BETWEEN 0 AND 100),
 num_rooms integer NOT NULL CHECK (num_rooms BETWEEN 1 AND 50),
 booking_mode text NOT NULL CHECK (booking_mode IN ('instant','request_to_book')),
 status text NOT NULL CHECK (status IN ('pending','accepted','rejected','expired','cancelled','checked_in','checked_out')),
 room_type_id uuid REFERENCES public.hotel_room_types(id) ON DELETE SET NULL,
 price_per_night numeric(12,2) NOT NULL CHECK (price_per_night > 0),
 num_nights integer NOT NULL CHECK (num_nights > 0),
 total_price numeric(14,2) NOT NULL CHECK (total_price > 0),
 currency text NOT NULL DEFAULT 'MAD' CHECK (currency IN ('MAD','EUR')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 accepted_at timestamptz, rejected_at timestamptz, cancelled_at timestamptz,
 CONSTRAINT hotel_bookings_valid_dates CHECK (check_out > check_in)
);
CREATE INDEX IF NOT EXISTS hotel_bookings_hotel_dates_idx ON public.hotel_bookings(hotel_id,check_in,check_out);
CREATE INDEX IF NOT EXISTS hotel_bookings_guest_idx ON public.hotel_bookings(guest_id,created_at DESC);
CREATE INDEX IF NOT EXISTS hotel_bookings_room_type_idx ON public.hotel_bookings(room_type_id,check_in,check_out) WHERE room_type_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.hotel_booking_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL REFERENCES public.hotel_bookings(id) ON DELETE CASCADE,
 hotel_room_id uuid NOT NULL REFERENCES public.hotel_rooms(id) ON DELETE RESTRICT,
 is_active boolean NOT NULL DEFAULT true,
 UNIQUE(booking_id,hotel_room_id)
);
CREATE INDEX IF NOT EXISTS hotel_booking_rooms_room_active_idx ON public.hotel_booking_rooms(hotel_room_id,is_active);

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS hotel_booking_id uuid REFERENCES public.hotel_bookings(id) ON DELETE CASCADE;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_activity_target_valid;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_activity_target_valid CHECK (
 (notification_type='message' AND conversation_id IS NOT NULL AND message_id IS NOT NULL AND booking_id IS NULL AND hotel_booking_id IS NULL)
 OR (notification_type IN ('booking_request','booking_accepted','booking_rejected','booking_cancelled','booking_completed') AND booking_id IS NOT NULL AND message_id IS NULL AND hotel_booking_id IS NULL)
 OR (notification_type IN ('hotel_booking_request','hotel_booking_accepted','hotel_booking_rejected','hotel_booking_cancelled') AND hotel_booking_id IS NOT NULL AND message_id IS NULL AND booking_id IS NULL)
) NOT VALID;
ALTER TABLE public.notifications VALIDATE CONSTRAINT notifications_activity_target_valid;

ALTER TABLE public.hotel_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_booking_rooms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hotel_bookings_select_participant ON public.hotel_bookings;
CREATE POLICY hotel_bookings_select_participant ON public.hotel_bookings FOR SELECT TO authenticated
USING (guest_id=auth.uid() OR EXISTS(SELECT 1 FROM public.hotels h WHERE h.id=hotel_id AND h.owner_id=auth.uid()));
DROP POLICY IF EXISTS hotel_booking_rooms_select_participant ON public.hotel_booking_rooms;
CREATE POLICY hotel_booking_rooms_select_participant ON public.hotel_booking_rooms FOR SELECT TO authenticated
USING (EXISTS(SELECT 1 FROM public.hotel_bookings b JOIN public.hotels h ON h.id=b.hotel_id WHERE b.id=booking_id AND (b.guest_id=auth.uid() OR h.owner_id=auth.uid())));
REVOKE ALL ON public.hotel_bookings FROM anon,authenticated;
GRANT SELECT ON public.hotel_bookings TO authenticated;
REVOKE ALL ON public.hotel_booking_rooms FROM anon,authenticated;
GRANT SELECT ON public.hotel_booking_rooms TO authenticated;

CREATE OR REPLACE FUNCTION public.create_hotel_booking(
 p_hotel_id uuid,p_check_in date,p_check_out date,p_num_adults integer,p_num_children integer,
 p_num_rooms integer,p_booking_mode text,p_room_type_id uuid DEFAULT NULL,p_room_ids uuid[] DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth,pg_temp AS $$
DECLARE
 v_guest uuid:=auth.uid(); v_hotel public.hotels%ROWTYPE; v_type public.hotel_room_types%ROWTYPE;
 v_price numeric(12,2); v_nights integer; v_total numeric(14,2); v_booking_id uuid;
 v_room_count integer; v_room_capacity integer; v_room_ids uuid[]; v_reserved integer;
BEGIN
 IF v_guest IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_check_in IS NULL OR p_check_out IS NULL OR p_check_in<CURRENT_DATE OR p_check_out<=p_check_in OR p_check_out-p_check_in>365 THEN RAISE EXCEPTION 'Invalid booking dates'; END IF;
 IF p_num_adults NOT BETWEEN 1 AND 100 OR coalesce(p_num_children,0) NOT BETWEEN 0 AND 100 OR p_num_rooms NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Invalid guest or room count'; END IF;
 IF p_booking_mode NOT IN ('instant','request_to_book') THEN RAISE EXCEPTION 'Invalid booking mode'; END IF;
 SELECT * INTO v_hotel FROM public.hotels WHERE id=p_hotel_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Hotel not found'; END IF;
 IF v_hotel.owner_id=v_guest THEN RAISE EXCEPTION 'Owners cannot book their own hotel'; END IF;
 IF v_hotel.verification_status<>'verified' THEN RAISE EXCEPTION 'Hotel is not available for booking'; END IF;
 v_nights:=p_check_out-p_check_in;
 IF v_hotel.room_management_mode='room_types' THEN
  IF p_room_type_id IS NULL OR coalesce(cardinality(p_room_ids),0)>0 THEN RAISE EXCEPTION 'Select one room type'; END IF;
  SELECT * INTO v_type FROM public.hotel_room_types WHERE id=p_room_type_id AND hotel_id=p_hotel_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Room type not found'; END IF;
  IF p_num_adults+coalesce(p_num_children,0)>v_type.capacity*p_num_rooms THEN RAISE EXCEPTION 'Guest count exceeds room capacity'; END IF;
  SELECT coalesce(sum(b.num_rooms),0) INTO v_reserved FROM public.hotel_bookings b
   WHERE b.room_type_id=p_room_type_id AND b.check_in<p_check_out AND b.check_out>p_check_in
   AND (b.status IN ('accepted','checked_in') OR (b.status='pending' AND b.created_at>now()-interval '48 hours'));
  IF v_reserved+p_num_rooms>v_type.total_rooms THEN RAISE EXCEPTION 'Not enough rooms available for these dates'; END IF;
  v_price:=v_type.price_per_night;
 ELSIF v_hotel.room_management_mode='individual_rooms' THEN
  IF p_room_type_id IS NOT NULL OR coalesce(cardinality(p_room_ids),0)<>p_num_rooms THEN RAISE EXCEPTION 'Select exactly the requested individual rooms'; END IF;
  SELECT array_agg(x ORDER BY x) INTO v_room_ids FROM (SELECT DISTINCT unnest(p_room_ids) x) q;
  IF coalesce(cardinality(v_room_ids),0)<>p_num_rooms THEN RAISE EXCEPTION 'Duplicate room selection'; END IF;
  PERFORM 1 FROM public.hotel_rooms WHERE id=ANY(v_room_ids) AND hotel_id=p_hotel_id AND status='available' ORDER BY id FOR UPDATE;
  GET DIAGNOSTICS v_room_count=ROW_COUNT;
  IF v_room_count<>p_num_rooms THEN RAISE EXCEPTION 'One or more selected rooms are unavailable'; END IF;
  SELECT sum(capacity),sum(price_per_night) INTO v_room_capacity,v_price FROM public.hotel_rooms WHERE id=ANY(v_room_ids) AND hotel_id=p_hotel_id;
  IF p_num_adults+coalesce(p_num_children,0)>v_room_capacity THEN RAISE EXCEPTION 'Guest count exceeds room capacity'; END IF;
  IF EXISTS(SELECT 1 FROM public.hotel_booking_rooms br JOIN public.hotel_bookings b ON b.id=br.booking_id
   WHERE br.hotel_room_id=ANY(v_room_ids) AND br.is_active AND b.check_in<p_check_out AND b.check_out>p_check_in
   AND (b.status IN ('accepted','checked_in') OR (b.status='pending' AND b.created_at>now()-interval '48 hours'))) THEN
   RAISE EXCEPTION 'One or more selected rooms are already booked for these dates';
  END IF;
 ELSE RAISE EXCEPTION 'Unsupported hotel room management mode'; END IF;
 v_total:=v_price*v_nights;
 INSERT INTO public.hotel_bookings(hotel_id,guest_id,check_in,check_out,num_adults,num_children,num_rooms,booking_mode,status,room_type_id,price_per_night,num_nights,total_price,currency,accepted_at)
 VALUES(p_hotel_id,v_guest,p_check_in,p_check_out,p_num_adults,coalesce(p_num_children,0),p_num_rooms,p_booking_mode,
 CASE WHEN p_booking_mode='instant' THEN 'accepted' ELSE 'pending' END,p_room_type_id,v_price,v_nights,v_total,v_hotel.currency,
 CASE WHEN p_booking_mode='instant' THEN now() ELSE NULL END) RETURNING id INTO v_booking_id;
 IF v_hotel.room_management_mode='individual_rooms' THEN INSERT INTO public.hotel_booking_rooms(booking_id,hotel_room_id) SELECT v_booking_id,unnest(v_room_ids); END IF;
 INSERT INTO public.notifications(recipient_id,actor_id,hotel_booking_id,notification_type)
 VALUES(v_hotel.owner_id,v_guest,v_booking_id,CASE WHEN p_booking_mode='instant' THEN 'hotel_booking_accepted' ELSE 'hotel_booking_request' END);
 RETURN v_booking_id;
END; $$;

CREATE OR REPLACE FUNCTION public.respond_to_hotel_booking(p_booking_id uuid,p_decision text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth,pg_temp AS $$
DECLARE v_user uuid:=auth.uid(); v_booking public.hotel_bookings%ROWTYPE;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 IF p_decision NOT IN ('accept','reject') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT b.* INTO v_booking FROM public.hotel_bookings b JOIN public.hotels h ON h.id=b.hotel_id WHERE b.id=p_booking_id AND h.owner_id=v_user FOR UPDATE OF b;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found or not authorized'; END IF;
 IF v_booking.status<>'pending' THEN RAISE EXCEPTION 'Only pending requests can be processed'; END IF;
 IF v_booking.created_at<=now()-interval '48 hours' THEN
  UPDATE public.hotel_bookings SET status='expired',updated_at=now() WHERE id=p_booking_id;
  UPDATE public.hotel_booking_rooms SET is_active=false WHERE booking_id=p_booking_id;
  RETURN false;
 END IF;
 IF p_decision='accept' THEN UPDATE public.hotel_bookings SET status='accepted',accepted_at=now(),updated_at=now() WHERE id=p_booking_id;
 ELSE UPDATE public.hotel_bookings SET status='rejected',rejected_at=now(),updated_at=now() WHERE id=p_booking_id;
  UPDATE public.hotel_booking_rooms SET is_active=false WHERE booking_id=p_booking_id; END IF;
 INSERT INTO public.notifications(recipient_id,actor_id,hotel_booking_id,notification_type)
 VALUES(v_booking.guest_id,v_user,p_booking_id,CASE WHEN p_decision='accept' THEN 'hotel_booking_accepted' ELSE 'hotel_booking_rejected' END);
 RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION public.cancel_hotel_booking(p_booking_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,auth,pg_temp AS $$
DECLARE v_user uuid:=auth.uid(); v_booking public.hotel_bookings%ROWTYPE; v_owner uuid; v_recipient uuid;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT b.* INTO v_booking FROM public.hotel_bookings b JOIN public.hotels h ON h.id=b.hotel_id
 WHERE b.id=p_booking_id AND (b.guest_id=v_user OR h.owner_id=v_user) FOR UPDATE OF b;
 IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found or not authorized'; END IF;
 SELECT owner_id INTO v_owner FROM public.hotels WHERE id=v_booking.hotel_id;
 IF v_booking.status NOT IN ('pending','accepted') THEN RAISE EXCEPTION 'Booking cannot be cancelled'; END IF;
 v_recipient:=CASE WHEN v_user=v_booking.guest_id THEN v_owner ELSE v_booking.guest_id END;
 UPDATE public.hotel_bookings SET status='cancelled',cancelled_at=now(),updated_at=now() WHERE id=p_booking_id;
 UPDATE public.hotel_booking_rooms SET is_active=false WHERE booking_id=p_booking_id;
 INSERT INTO public.notifications(recipient_id,actor_id,hotel_booking_id,notification_type) VALUES(v_recipient,v_user,p_booking_id,'hotel_booking_cancelled');
 RETURN true;
END; $$;

REVOKE ALL ON FUNCTION public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[]) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.respond_to_hotel_booking(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.cancel_hotel_booking(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_hotel_booking(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_hotel_booking(uuid) TO authenticated;


-- Preserve the combined capacity of individually selected rooms.
DO $$
DECLARE v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[])'::regprocedure)
    INTO v_definition;
  v_definition := replace(v_definition, 'SELECT min(capacity),sum(price_per_night)', 'SELECT sum(capacity),sum(price_per_night)');
  EXECUTE v_definition;
END $$;


-- Multiply room-type nightly prices by the requested room quantity.
DO $$
DECLARE v_definition text;
BEGIN
 SELECT pg_get_functiondef('public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[])'::regprocedure) INTO v_definition;
 v_definition := replace(v_definition,
   'v_total:=v_price*v_nights;',
   'v_total:=v_price*v_nights*CASE WHEN v_hotel.room_management_mode=''room_types'' THEN p_num_rooms ELSE 1 END;');
 EXECUTE v_definition;
END $$;
