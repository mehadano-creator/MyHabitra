-- Replace the SECURITY INVOKER view over private booking rows with a
-- dedicated, date-only table maintained by a server-side trigger.
DROP VIEW IF EXISTS public.accepted_booking_dates;

CREATE TABLE public.accepted_booking_dates (
  booking_id uuid PRIMARY KEY
    REFERENCES public.rental_bookings(id) ON DELETE CASCADE,
  property_id bigint NOT NULL
    REFERENCES public.properties(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  CONSTRAINT accepted_booking_dates_valid CHECK (start_date <= end_date)
);

ALTER TABLE public.accepted_booking_dates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.accepted_booking_dates FROM PUBLIC, anon, authenticated;
GRANT SELECT (property_id, start_date, end_date)
  ON TABLE public.accepted_booking_dates TO anon, authenticated;

CREATE POLICY accepted_booking_dates_public_read
  ON public.accepted_booking_dates
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE INDEX accepted_booking_dates_property_dates_idx
  ON public.accepted_booking_dates (property_id, start_date, end_date);

CREATE OR REPLACE FUNCTION public.sync_accepted_booking_dates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status = 'accepted' THEN
    INSERT INTO public.accepted_booking_dates (
      booking_id, property_id, start_date, end_date
    )
    VALUES (
      NEW.id, NEW.property_id, NEW.check_in, NEW.check_out - 1
    )
    ON CONFLICT (booking_id) DO UPDATE
      SET property_id = EXCLUDED.property_id,
          start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date;
  ELSE
    DELETE FROM public.accepted_booking_dates
    WHERE booking_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_accepted_booking_dates()
  FROM PUBLIC, anon, authenticated;

CREATE TRIGGER rental_bookings_sync_public_availability
  AFTER INSERT OR UPDATE OF status, property_id, check_in, check_out
  ON public.rental_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_accepted_booking_dates();

INSERT INTO public.accepted_booking_dates (
  booking_id, property_id, start_date, end_date
)
SELECT id, property_id, check_in, check_out - 1
FROM public.rental_bookings
WHERE status = 'accepted'
ON CONFLICT (booking_id) DO UPDATE
  SET property_id = EXCLUDED.property_id,
      start_date = EXCLUDED.start_date,
      end_date = EXCLUDED.end_date;

-- Public visitors may see verified hotel inventory, but must not execute
-- the administrator predicate. Authenticated owners/admins retain their view.
DROP POLICY IF EXISTS hotels_select_visible ON public.hotels;
CREATE POLICY hotels_select_public_verified
  ON public.hotels FOR SELECT TO anon
  USING (verification_status = 'verified');
CREATE POLICY hotels_select_authenticated_visible
  ON public.hotels FOR SELECT TO authenticated
  USING (
    verification_status = 'verified'
    OR owner_id = (SELECT auth.uid())
    OR (SELECT public.is_platform_admin())
  );

DROP POLICY IF EXISTS hotel_room_types_select_visible ON public.hotel_room_types;
CREATE POLICY hotel_room_types_select_public_verified
  ON public.hotel_room_types FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels hotel
      WHERE hotel.id = hotel_room_types.hotel_id
        AND hotel.verification_status = 'verified'
    )
  );
CREATE POLICY hotel_room_types_select_authenticated_visible
  ON public.hotel_room_types FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels hotel
      WHERE hotel.id = hotel_room_types.hotel_id
        AND (
          hotel.verification_status = 'verified'
          OR hotel.owner_id = (SELECT auth.uid())
          OR (SELECT public.is_platform_admin())
        )
    )
  );

DROP POLICY IF EXISTS hotel_rooms_select_visible ON public.hotel_rooms;
CREATE POLICY hotel_rooms_select_public_verified
  ON public.hotel_rooms FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels hotel
      WHERE hotel.id = hotel_rooms.hotel_id
        AND hotel.verification_status = 'verified'
    )
  );
CREATE POLICY hotel_rooms_select_authenticated_visible
  ON public.hotel_rooms FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels hotel
      WHERE hotel.id = hotel_rooms.hotel_id
        AND (
          hotel.verification_status = 'verified'
          OR hotel.owner_id = (SELECT auth.uid())
          OR (SELECT public.is_platform_admin())
        )
    )
  );

-- Hotel mutations are authenticated-only; row checks still restrict ownership/admin actions.
DROP POLICY IF EXISTS hotels_insert ON public.hotels;
CREATE POLICY hotels_insert
  ON public.hotels FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS hotels_update ON public.hotels;
CREATE POLICY hotels_update
  ON public.hotels FOR UPDATE TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (SELECT public.is_platform_admin())
  )
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    OR (SELECT public.is_platform_admin())
  );

DROP POLICY IF EXISTS hotels_delete ON public.hotels;
CREATE POLICY hotels_delete
  ON public.hotels FOR DELETE TO authenticated
  USING ((SELECT public.is_platform_admin()));

-- Inventory is not publicly exposed by the client; keep its policy signed-in only.
DROP POLICY IF EXISTS hotel_inventory_select_visible ON public.hotel_inventory;
CREATE POLICY hotel_inventory_select_authenticated_visible
  ON public.hotel_inventory FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels hotel
      WHERE hotel.id = hotel_inventory.hotel_id
        AND (
          hotel.verification_status = 'verified'
          OR hotel.owner_id = (SELECT auth.uid())
          OR (SELECT public.is_platform_admin())
        )
    )
  );

REVOKE EXECUTE ON FUNCTION public.is_platform_admin() FROM anon;
