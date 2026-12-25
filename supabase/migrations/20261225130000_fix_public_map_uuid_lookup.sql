-- Correct public map lookup to use the UUID primary keys of properties.
-- Precise coordinates remain hidden from direct table reads.
create or replace function public.get_public_property_map_points(p_property_ids uuid[])
returns table(property_id uuid, latitude double precision, longitude double precision)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id,
         round(p.latitude::numeric, 2)::double precision,
         round(p.longitude::numeric, 2)::double precision
  from public.properties p
  where p.id = any(coalesce(p_property_ids, array[]::uuid[]))
    and p.moderation_status = 'published'
    and p.owner_archived_at is null
    and p.location_verified = true
    and p.latitude between -90 and 90
    and p.longitude between -180 and 180;
$function$;

revoke all on function public.get_public_property_map_points(uuid[]) from public;
grant execute on function public.get_public_property_map_points(uuid[]) to anon, authenticated;
