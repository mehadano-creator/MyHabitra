-- Add a structured guest capacity to rental listings.
-- Existing listings remain NULL until their owners provide a verified capacity.
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS max_guests integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'properties_max_guests_range'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_max_guests_range
      CHECK (max_guests IS NULL OR max_guests BETWEEN 1 AND 50);
  END IF;
END
$$;

COMMENT ON COLUMN public.properties.max_guests IS
  'Maximum guest capacity declared by the property owner; NULL means not yet provided.';
