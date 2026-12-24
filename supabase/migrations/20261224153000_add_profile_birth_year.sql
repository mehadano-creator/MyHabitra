-- Store the year of birth in the private profile record.
-- Keep the legacy age column for existing application checks and migrate old
-- age-only records to an approximate birth year (year precision only).
ALTER TABLE public.profile_private_details
  ADD COLUMN IF NOT EXISTS birth_year smallint;

UPDATE public.profile_private_details
SET birth_year = (EXTRACT(YEAR FROM CURRENT_DATE)::integer - age)::smallint
WHERE birth_year IS NULL
  AND age IS NOT NULL;

ALTER TABLE public.profile_private_details
  DROP CONSTRAINT IF EXISTS profile_private_details_birth_year_valid;

ALTER TABLE public.profile_private_details
  ADD CONSTRAINT profile_private_details_birth_year_valid
  CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100);
