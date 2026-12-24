-- Remove the legacy permissive SELECT policy that exposed every property.
-- The publication guard remains the single public visibility rule:
-- published + not archived, or the authenticated owner.
drop policy if exists properties_select_public on public.properties;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'properties'
      and policyname = 'locahome_properties_publication_guard'
      and cmd = 'SELECT'
  ) then
    raise exception 'Expected LocaHome property publication guard is missing';
  end if;
end
$$;
