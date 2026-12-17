SET search_path TO public, extensions;

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

DO $$
DECLARE
  property_id_type text;
  availability_status_type text;
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'public.properties must exist before adding property occupancy management';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.properties'::regclass
      AND attname = 'owner_id'
      AND attnum > 0
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION
      'Apply the properties owner policies migration before occupancy management';
  END IF;

  SELECT format_type(atttypid, atttypmod)
  INTO property_id_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'id'
    AND attnum > 0
    AND NOT attisdropped;

  IF property_id_type IS NULL THEN
    RAISE EXCEPTION 'public.properties.id is required for occupancy management';
  END IF;

  ALTER TABLE public.properties
    ADD COLUMN IF NOT EXISTS availability_status text NOT NULL DEFAULT 'available';

  SELECT data_type
  INTO availability_status_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'properties'
    AND column_name = 'availability_status';

  IF availability_status_type NOT IN ('text', 'character varying') THEN
    RAISE EXCEPTION
      'public.properties.availability_status must be text-compatible';
  END IF;

  UPDATE public.properties
  SET availability_status = 'available'
  WHERE availability_status IS NULL;

  IF EXISTS (
    SELECT 1
    FROM public.properties
    WHERE availability_status NOT IN ('available', 'temporarily_unavailable')
  ) THEN
    RAISE EXCEPTION
      'public.properties.availability_status contains an unsupported value';
  END IF;

  ALTER TABLE public.properties
    ALTER COLUMN availability_status SET DEFAULT 'available',
    ALTER COLUMN availability_status SET NOT NULL;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_availability_status_allowed'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_availability_status_allowed
      CHECK (
        availability_status IN ('available', 'temporarily_unavailable')
      )
      NOT VALID;
  END IF;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.property_occupancy_periods (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id %s NOT NULL
        REFERENCES public.properties (id) ON DELETE CASCADE,
      start_date date NOT NULL,
      end_date date NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT property_occupancy_dates_valid
        CHECK (start_date <= end_date),
      CONSTRAINT property_occupancy_periods_no_overlap
        EXCLUDE USING gist (
          property_id WITH =,
          daterange(start_date, end_date, ''[]'') WITH &&
        )
    )',
    property_id_type
  );
END;
$$;

RESET search_path;

CREATE INDEX IF NOT EXISTS property_occupancy_periods_property_dates_idx
  ON public.property_occupancy_periods (property_id, start_date, end_date);

ALTER TABLE public.property_occupancy_periods
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.property_occupancy_periods
  FROM PUBLIC, anon, authenticated;

GRANT SELECT (property_id, start_date, end_date)
  ON TABLE public.property_occupancy_periods TO anon;
GRANT SELECT (id, property_id, start_date, end_date)
  ON TABLE public.property_occupancy_periods TO authenticated;
GRANT INSERT (property_id, start_date, end_date)
  ON TABLE public.property_occupancy_periods TO authenticated;
GRANT UPDATE (start_date, end_date)
  ON TABLE public.property_occupancy_periods TO authenticated;
GRANT DELETE ON TABLE public.property_occupancy_periods TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'property_occupancy_periods'
      AND policyname = 'property_occupancy_periods_public_dates'
  ) THEN
    CREATE POLICY property_occupancy_periods_public_dates
      ON public.property_occupancy_periods
      FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'property_occupancy_periods'
      AND policyname = 'property_occupancy_periods_owner_insert'
  ) THEN
    CREATE POLICY property_occupancy_periods_owner_insert
      ON public.property_occupancy_periods
      FOR INSERT
      TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = property_occupancy_periods.property_id
            AND property_row.owner_id = auth.uid()
            AND property_row.type = 'Rent'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'property_occupancy_periods'
      AND policyname = 'property_occupancy_periods_owner_update'
  ) THEN
    CREATE POLICY property_occupancy_periods_owner_update
      ON public.property_occupancy_periods
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = property_occupancy_periods.property_id
            AND property_row.owner_id = auth.uid()
            AND property_row.type = 'Rent'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = property_occupancy_periods.property_id
            AND property_row.owner_id = auth.uid()
            AND property_row.type = 'Rent'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'property_occupancy_periods'
      AND policyname = 'property_occupancy_periods_owner_delete'
  ) THEN
    CREATE POLICY property_occupancy_periods_owner_delete
      ON public.property_occupancy_periods
      FOR DELETE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = property_occupancy_periods.property_id
            AND property_row.owner_id = auth.uid()
            AND property_row.type = 'Rent'
        )
      );
  END IF;
END;
$$;
