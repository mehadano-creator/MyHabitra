ALTER TABLE public.hotels ADD COLUMN IF NOT EXISTS booking_mode text NOT NULL DEFAULT 'request_to_book';
ALTER TABLE public.hotels DROP CONSTRAINT IF EXISTS hotels_booking_mode_check;
ALTER TABLE public.hotels ADD CONSTRAINT hotels_booking_mode_check
 CHECK (booking_mode IN ('instant','request_to_book','both'));

DO $$
DECLARE v_definition text;
BEGIN
 SELECT pg_get_functiondef('public.create_hotel_booking(uuid,date,date,integer,integer,integer,text,uuid,uuid[])'::regprocedure) INTO v_definition;
 v_definition := replace(v_definition,
 $old$IF v_hotel.verification_status<>'verified' THEN RAISE EXCEPTION 'Hotel is not available for booking'; END IF;$old$,
 $new$IF v_hotel.verification_status<>'verified' THEN RAISE EXCEPTION 'Hotel is not available for booking'; END IF;
 IF v_hotel.booking_mode NOT IN (p_booking_mode,'both') THEN RAISE EXCEPTION 'This hotel does not allow the selected booking mode'; END IF;$new$);
 EXECUTE v_definition;
END $$;
