-- Extend rental property details without touching existing listings or bookings.
alter table public.properties
  add column if not exists beds integer,
  add column if not exists floor_number integer,
  add column if not exists address text,
  add column if not exists check_in_time time,
  add column if not exists check_out_time time,
  add column if not exists cancellation_policy text,
  add column if not exists security_deposit numeric(12,2),
  add column if not exists house_rules text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'properties_beds_nonnegative') then
    alter table public.properties add constraint properties_beds_nonnegative check (beds is null or beds >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'properties_floor_nonnegative') then
    alter table public.properties add constraint properties_floor_nonnegative check (floor_number is null or floor_number >= 0) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'properties_security_deposit_nonnegative') then
    alter table public.properties add constraint properties_security_deposit_nonnegative check (security_deposit is null or security_deposit >= 0) not valid;
  end if;
end $$;
