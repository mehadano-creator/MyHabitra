DO $$
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'public.properties must exist before adding rental periods and availability';
  END IF;
END;
$$;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS rental_period text,
  ADD COLUMN IF NOT EXISTS availability_start date,
  ADD COLUMN IF NOT EXISTS availability_end date,
  ADD COLUMN IF NOT EXISTS check_in_time time without time zone,
  ADD COLUMN IF NOT EXISTS check_out_time time without time zone;

DO $$
DECLARE
  rental_period_type text;
  availability_start_type text;
  availability_end_type text;
  check_in_time_type text;
  check_out_time_type text;
BEGIN
  SELECT data_type INTO rental_period_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'rental_period';

  SELECT data_type INTO availability_start_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'availability_start';

  SELECT data_type INTO availability_end_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'availability_end';

  SELECT data_type INTO check_in_time_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'check_in_time';

  SELECT data_type INTO check_out_time_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'check_out_time';

  IF rental_period_type NOT IN ('text', 'character varying') THEN
    RAISE EXCEPTION
      'public.properties.rental_period must be text-compatible';
  END IF;

  IF availability_start_type <> 'date'
    OR availability_end_type <> 'date' THEN
    RAISE EXCEPTION
      'Property availability_start and availability_end must be date columns';
  END IF;

  IF check_in_time_type <> 'time without time zone'
    OR check_out_time_type <> 'time without time zone' THEN
    RAISE EXCEPTION
      'Property check_in_time and check_out_time must be time columns';
  END IF;

  UPDATE public.properties
  SET rental_period = 'monthly'
  WHERE type = 'Rent'
    AND rental_period IS NULL;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_rental_period_allowed'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_rental_period_allowed
      CHECK (
        rental_period IS NULL
        OR rental_period IN ('daily', 'weekly', 'monthly', 'yearly')
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_rental_purpose_consistent'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_rental_purpose_consistent
      CHECK (
        (type = 'Rent' AND rental_period IS NOT NULL)
        OR (type = 'Buy' AND rental_period IS NULL)
        OR (
          (type IS NULL OR type NOT IN ('Rent', 'Buy'))
          AND rental_period IS NULL
        )
      )
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_availability_range_valid'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_availability_range_valid
      CHECK (
        availability_start IS NULL
        OR availability_end IS NULL
        OR availability_start <= availability_end
      )
      NOT VALID;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS properties_rental_period_currency_idx
  ON public.properties (type, rental_period, currency);
