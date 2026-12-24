-- Bucket configuration is managed by Supabase/server-side administration.
-- Client apps use known bucket IDs through the Storage API and need no direct
-- SQL access to storage.buckets.
SET ROLE supabase_storage_admin;
REVOKE ALL ON TABLE storage.buckets FROM PUBLIC, anon, authenticated;
RESET ROLE;

DO $$
BEGIN
  IF has_table_privilege('anon', 'storage.buckets', 'SELECT')
     OR has_table_privilege('anon', 'storage.buckets', 'INSERT')
     OR has_table_privilege('anon', 'storage.buckets', 'UPDATE')
     OR has_table_privilege('anon', 'storage.buckets', 'DELETE')
     OR has_table_privilege('authenticated', 'storage.buckets', 'SELECT')
     OR has_table_privilege('authenticated', 'storage.buckets', 'INSERT')
     OR has_table_privilege('authenticated', 'storage.buckets', 'UPDATE')
     OR has_table_privilege('authenticated', 'storage.buckets', 'DELETE') THEN
    RAISE EXCEPTION 'Client roles retain direct privileges on storage bucket configuration';
  END IF;

  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.buckets'::regclass) THEN
    RAISE EXCEPTION 'Storage bucket RLS must remain enabled';
  END IF;
END;
$$;