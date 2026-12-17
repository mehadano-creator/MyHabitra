DO $$
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION 'public.properties must exist before applying this migration';
  END IF;
END;
$$;

DO $$
DECLARE
  owner_column_type oid;
BEGIN
  SELECT atttypid
  INTO owner_column_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'owner_id'
    AND attnum > 0
    AND NOT attisdropped;

  IF owner_column_type IS NULL THEN
    ALTER TABLE public.properties ADD COLUMN owner_id uuid;
  ELSIF owner_column_type <> 'uuid'::regtype THEN
    RAISE EXCEPTION 'public.properties.owner_id must have type uuid';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint AS constraint_row
    JOIN pg_attribute AS column_row
      ON column_row.attrelid = constraint_row.conrelid
      AND column_row.attnum = constraint_row.conkey[1]
    WHERE constraint_row.conrelid = 'public.properties'::regclass
      AND constraint_row.contype = 'f'
      AND constraint_row.confrelid = 'auth.users'::regclass
      AND column_row.attname = 'owner_id'
      AND array_length(constraint_row.conkey, 1) = 1
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_owner_id_auth_users_fkey
      FOREIGN KEY (owner_id)
      REFERENCES auth.users (id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.properties
  ALTER COLUMN owner_id SET DEFAULT auth.uid(),
  ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS properties_owner_id_idx
  ON public.properties (owner_id);

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.properties
  FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.properties TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.properties TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_public_select'
  ) THEN
    CREATE POLICY myhabitra_properties_public_select
      ON public.properties
      AS PERMISSIVE
      FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_insert'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_insert
      ON public.properties
      AS PERMISSIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (owner_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_insert_guard'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_insert_guard
      ON public.properties
      AS RESTRICTIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (owner_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_update'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_update
      ON public.properties
      AS PERMISSIVE
      FOR UPDATE
      TO authenticated
      USING (owner_id = auth.uid())
      WITH CHECK (owner_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_update_guard'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_update_guard
      ON public.properties
      AS RESTRICTIVE
      FOR UPDATE
      TO authenticated
      USING (owner_id = auth.uid())
      WITH CHECK (owner_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_delete'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_delete
      ON public.properties
      AS PERMISSIVE
      FOR DELETE
      TO authenticated
      USING (owner_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
      AND policyname = 'myhabitra_properties_owner_delete_guard'
  ) THEN
    CREATE POLICY myhabitra_properties_owner_delete_guard
      ON public.properties
      AS RESTRICTIVE
      FOR DELETE
      TO authenticated
      USING (owner_id = auth.uid());
  END IF;
END;
$$;
