-- Hotel verification must be granted only by a platform administrator.
-- Prevent owners from self-publishing a hotel or transferring its ownership.
create or replace function public.protect_hotel_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not public.is_platform_admin() then
    if tg_op = 'INSERT' then
      if new.verification_status is distinct from 'pending'
        or new.verified_at is not null
        or new.verified_by_admin_id is not null
      then
        raise exception 'Hotel verification can only be granted by a platform administrator'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.owner_id is distinct from old.owner_id then
        raise exception 'Hotel ownership can only be transferred by a platform administrator'
          using errcode = '42501';
      end if;
      if new.verification_status is distinct from old.verification_status
        or new.verified_at is distinct from old.verified_at
        or new.verified_by_admin_id is distinct from old.verified_by_admin_id
      then
        raise exception 'Hotel verification can only be changed by a platform administrator'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists hotels_protect_verification on public.hotels;
create trigger hotels_protect_verification
before insert or update of owner_id, verification_status, verified_at, verified_by_admin_id
on public.hotels
for each row execute function public.protect_hotel_verification();

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.hotels'::regclass
      and tgname = 'hotels_protect_verification'
      and not tgisinternal
  ) then
    raise exception 'Hotel verification protection trigger was not installed';
  end if;
end
$$;