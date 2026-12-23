-- Enforce LocaHome's rental-only marketplace at the database boundary.
-- Existing live rows were checked before applying: all 3 are Rent listings,
-- all have a rental period, and none use Land.
ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_property_type_allowed;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_property_type_allowed
  CHECK (
    property_type IS NULL OR property_type = ANY (
      ARRAY['Apartment','House','Villa','Studio','Commercial','Other']::text[]
    )
  );

ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_rental_purpose_consistent;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_rental_purpose_consistent
  CHECK (
    type = 'Rent'
    AND rental_period = ANY (
      ARRAY['daily','weekly','monthly','yearly']::text[]
    )
  );

ALTER TABLE public.properties
  VALIDATE CONSTRAINT properties_property_type_allowed;

ALTER TABLE public.properties
  VALIDATE CONSTRAINT properties_rental_purpose_consistent;

-- The owner-check RPC is only needed by signed-in owners.
REVOKE ALL ON FUNCTION public.get_hotel_by_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_hotel_by_owner(uuid) TO authenticated;

-- Pin trigger function search paths to avoid mutable search_path warnings.
ALTER FUNCTION public.prevent_room_type_on_individual_rooms()
  SET search_path = public, pg_catalog;
ALTER FUNCTION public.prevent_individual_room_on_room_types()
  SET search_path = public, pg_catalog;
