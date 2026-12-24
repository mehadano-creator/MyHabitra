-- Protect precise rental coordinates from direct Data API reads.
-- Coordinates are private until an administrator explicitly verifies them.
alter table public.properties
  add column if not exists location_verified boolean not null default false;

revoke select on table public.properties from public, anon, authenticated;
grant select (
  id, title, city, type, price, area, bedrooms, bathrooms, image, description,
  created_at, owner_id, currency, country, property_type, images, rental_period,
  availability_start, availability_end, check_in_time, check_out_time,
  availability_status, moderation_status, is_verified, amenities, updated_at,
  owner_archived_at, location_verified
) on table public.properties to anon, authenticated;

create or replace function public.get_public_property_map_points(p_property_ids bigint[])
returns table(property_id bigint, latitude double precision, longitude double precision)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id,
         round(p.latitude::numeric, 2)::double precision,
         round(p.longitude::numeric, 2)::double precision
  from public.properties p
  where p.id = any(coalesce(p_property_ids, array[]::bigint[]))
    and p.moderation_status = 'published'
    and p.owner_archived_at is null
    and p.location_verified = true
    and p.latitude between -90 and 90
    and p.longitude between -180 and 180;
$function$;

create or replace function public.get_my_property_private_coordinates(p_property_id bigint)
returns table(latitude double precision, longitude double precision)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.latitude, p.longitude
  from public.properties p
  where auth.uid() is not null
    and p.id = p_property_id
    and p.owner_id = auth.uid()
  limit 1;
$function$;

revoke all on function public.get_public_property_map_points(bigint[]) from public;
grant execute on function public.get_public_property_map_points(bigint[]) to anon, authenticated;
revoke all on function public.get_my_property_private_coordinates(bigint) from public, anon;
grant execute on function public.get_my_property_private_coordinates(bigint) to authenticated;
