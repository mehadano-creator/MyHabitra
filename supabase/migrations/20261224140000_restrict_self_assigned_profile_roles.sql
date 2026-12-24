-- Prevent self-assigned privileged/unknown profile roles.
-- Non-admin users may only hold the public tenant role; owner approval remains admin-only.
create or replace function public.protect_profile_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_platform_admin() then
    if tg_op = 'INSERT' then
      if new.verified_at is not null
        or new.identity_verified_at is not null
        or not (coalesce(new.roles, array[]::text[]) <@ array['tenant']::text[])
      then
        raise exception 'Identity verification and host privileges can only be granted by a platform administrator'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.verified_at is distinct from old.verified_at
        or new.identity_verified_at is distinct from old.identity_verified_at
        or (
          new.roles is distinct from old.roles
          and not (coalesce(new.roles, array[]::text[]) <@ array['tenant']::text[])
        )
      then
        raise exception 'Identity verification and host privileges can only be changed by a platform administrator'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.profiles'::regclass
      and tgname = 'profiles_protect_verification'
      and not tgisinternal
  ) then
    raise exception 'Profile verification protection trigger is missing';
  end if;
end
$$;