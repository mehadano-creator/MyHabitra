-- Public profile data is exposed through a narrow SECURITY DEFINER RPC.
-- Private contact details and profile_private_details are intentionally excluded.
create or replace function public.get_public_profile(p_user_id uuid)
returns table (
  id uuid,
  full_name text,
  city text,
  country text,
  avatar_url text,
  roles text[],
  verified boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.full_name,
    p.city,
    p.country,
    p.avatar_url,
    case when 'owner' = any(p.roles) then array['owner']::text[] else array['tenant']::text[] end,
    (p.verified_at is not null)
  from public.profiles p
  where p.id = p_user_id
    and coalesce(array_length(p.roles, 1), 0) > 0
  limit 1;
$$;

revoke all on function public.get_public_profile(uuid) from public;
grant execute on function public.get_public_profile(uuid) to anon, authenticated;
