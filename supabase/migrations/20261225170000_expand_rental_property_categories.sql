-- Extend the rental marketplace with the remaining approved rental categories.
-- Sale, land and storage categories remain excluded.
ALTER TABLE public.properties
  DROP CONSTRAINT IF EXISTS properties_property_type_allowed;

ALTER TABLE public.properties
  ADD CONSTRAINT properties_property_type_allowed
  CHECK (
    property_type IS NULL OR property_type = ANY (
      ARRAY[
        'Apartment',
        'House',
        'Villa',
        'Studio',
        'Commercial',
        'Student accommodation',
        'Holiday rental',
        'Serviced apartment',
        'Office',
        'Coworking',
        'Flexible space',
        'Other'
      ]::text[]
    )
  );

ALTER TABLE public.properties
  VALIDATE CONSTRAINT properties_property_type_allowed;
