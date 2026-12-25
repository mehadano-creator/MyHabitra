-- LocaHome Trips: independent experiences marketplace.
-- Rental properties and rental bookings are intentionally untouched.
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 140),
  destination text not null,
  country text not null default 'Morocco',
  category text not null default 'Nature' check (category in ('Nature','Adventure','Sea','Culture','Excursion','Family','Other')),
  description text not null default '',
  itinerary text not null default '',
  start_date date not null,
  end_date date,
  duration_hours numeric(6,2) not null default 4 check (duration_hours > 0),
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  capacity integer not null default 10 check (capacity between 1 and 500),
  booked_spots integer not null default 0 check (booked_spots >= 0 and booked_spots <= capacity),
  meeting_point text not null default '',
  cover_image text,
  status text not null default 'published' check (status in ('draft','published','cancelled','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);

create table if not exists public.trip_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  participants integer not null default 1 check (participants between 1 and 20),
  message text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, user_id)
);

create index if not exists trips_public_search_idx on public.trips (status, start_date, country, destination);
create index if not exists trips_organizer_idx on public.trips (organizer_id, created_at desc);
create index if not exists trip_bookings_trip_idx on public.trip_bookings (trip_id, created_at desc);
create index if not exists trip_bookings_user_idx on public.trip_bookings (user_id, created_at desc);

alter table public.trips enable row level security;
alter table public.trip_bookings enable row level security;

grant select on public.trips to anon, authenticated;
grant insert, update, delete on public.trips to authenticated;
grant select, insert on public.trip_bookings to authenticated;
grant update (status) on public.trip_bookings to authenticated;

drop policy if exists "trips_public_read_published" on public.trips;
create policy "trips_public_read_published" on public.trips for select to anon, authenticated
using (status = 'published' or organizer_id = (select auth.uid()));

drop policy if exists "trips_organizer_insert" on public.trips;
create policy "trips_organizer_insert" on public.trips for insert to authenticated
with check (organizer_id = (select auth.uid()));

drop policy if exists "trips_organizer_update" on public.trips;
create policy "trips_organizer_update" on public.trips for update to authenticated
using (organizer_id = (select auth.uid())) with check (organizer_id = (select auth.uid()));

drop policy if exists "trips_organizer_delete" on public.trips;
create policy "trips_organizer_delete" on public.trips for delete to authenticated
using (organizer_id = (select auth.uid()));

drop policy if exists "trip_bookings_participant_read" on public.trip_bookings;
create policy "trip_bookings_participant_read" on public.trip_bookings for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.trips t where t.id = trip_id and t.organizer_id = (select auth.uid()))
);

drop policy if exists "trip_bookings_customer_insert" on public.trip_bookings;
create policy "trip_bookings_customer_insert" on public.trip_bookings for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.trips t where t.id = trip_id and t.status = 'published' and t.organizer_id <> (select auth.uid()))
);

drop policy if exists "trip_bookings_organizer_update" on public.trip_bookings;
create policy "trip_bookings_organizer_update" on public.trip_bookings for update to authenticated
using (exists (select 1 from public.trips t where t.id = trip_id and t.organizer_id = (select auth.uid())))
with check (exists (select 1 from public.trips t where t.id = trip_id and t.organizer_id = (select auth.uid())));

-- Bookings are requests only. No payment collection is enabled in this phase.

-- Keep the advertised capacity accurate when an organizer accepts or reverses a request.
create or replace function public.locahome_sync_trip_booked_spots()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer := 0;
begin
  if tg_op = 'UPDATE' then
    if old.status is distinct from 'accepted' and new.status = 'accepted' then
      v_delta := new.participants;
    elsif old.status = 'accepted' and new.status is distinct from 'accepted' then
      v_delta := -old.participants;
    elsif old.status = 'accepted' and new.status = 'accepted' and old.participants <> new.participants then
      v_delta := new.participants - old.participants;
    end if;
  end if;

  if v_delta > 0 then
    update public.trips
      set booked_spots = booked_spots + v_delta, updated_at = now()
      where id = new.trip_id and booked_spots + v_delta <= capacity;
    if not found then
      raise exception 'Not enough available places for this trip';
    end if;
  elsif v_delta < 0 then
    update public.trips
      set booked_spots = greatest(0, booked_spots + v_delta), updated_at = now()
      where id = new.trip_id;
  end if;
  return new;
end;
$$;

revoke all on function public.locahome_sync_trip_booked_spots() from public, anon, authenticated;
drop trigger if exists locahome_trip_booking_capacity on public.trip_bookings;
create trigger locahome_trip_booking_capacity
after update of status, participants on public.trip_bookings
for each row execute function public.locahome_sync_trip_booked_spots();
