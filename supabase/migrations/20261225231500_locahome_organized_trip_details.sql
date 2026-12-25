alter table public.trips
  add column if not exists departure_city text,
  add column if not exists transport_type text,
  add column if not exists accommodation_type text,
  add column if not exists package_details jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'trips_transport_type_check') then
    alter table public.trips add constraint trips_transport_type_check
      check (transport_type is null or transport_type in ('bus','plane','train','minibus','car','other'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'trips_accommodation_type_check') then
    alter table public.trips add constraint trips_accommodation_type_check
      check (accommodation_type is null or accommodation_type in ('hotel','apartment','camping','none','other'));
  end if;
end $$;
