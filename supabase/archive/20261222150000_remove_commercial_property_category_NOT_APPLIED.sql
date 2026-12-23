-- Remove the commercial property category at the database boundary.
-- Existing properties were checked before this migration; no Commercial rows exist.
ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_property_type_allowed;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_property_type_allowed
  CHECK (
    property_type IS NULL OR property_type = ANY (
      ARRAY['Apartment','House','Villa','Studio','Other']::text[]
    )
  );

ALTER TABLE public.properties
  VALIDATE CONSTRAINT properties_property_type_allowed;
