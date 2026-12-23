create table if not exists public.hotel_waitlist_requests (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  guest_id uuid not null references auth.users(id) on delete cascade,
  check_in date not null,
  check_out date not null,
  room_type_id uuid references public.hotel_room_types(id) on delete set null,
  num_rooms integer not null check (num_rooms between 1 and 50),
  num_adults integer not null check (num_adults between 1 and 100),
  num_children integer not null default 0 check (num_children between 0 and 100),
  status text not null default 'waiting' check (status in ('waiting','availability_open','booked','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hotel_waitlist_valid_dates check (check_out > check_in)
);
create index if not exists hotel_waitlist_guest_created_idx on public.hotel_waitlist_requests(guest_id, created_at desc);
create index if not exists hotel_waitlist_hotel_dates_idx on public.hotel_waitlist_requests(hotel_id, check_in, check_out) where status = 'waiting';
alter table public.hotel_waitlist_requests enable row level security;
drop policy if exists "Guests read their hotel waitlist requests" on public.hotel_waitlist_requests;
create policy "Guests read their hotel waitlist requests" on public.hotel_waitlist_requests
  for select to authenticated using (guest_id = (select auth.uid()));
revoke all on public.hotel_waitlist_requests from anon, authenticated;
grant select on public.hotel_waitlist_requests to authenticated;

create or replace function public.join_hotel_waitlist(
  p_hotel_id uuid, p_check_in date, p_check_out date,
  p_num_adults integer, p_num_children integer, p_num_rooms integer,
  p_room_type_id uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_hotel public.hotels%rowtype;
  v_request uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_check_in is null or p_check_out is null or p_check_in < current_date
     or p_check_out <= p_check_in or p_check_out - p_check_in > 365 then
    raise exception 'Invalid waitlist dates';
  end if;
  if p_num_adults not between 1 and 100 or coalesce(p_num_children,0) not between 0 and 100
     or p_num_rooms not between 1 and 50 then
    raise exception 'Invalid waitlist guest or room count';
  end if;
  select * into v_hotel from public.hotels where id = p_hotel_id for update;
  if not found or v_hotel.owner_id <> v_user then
    raise exception 'Only the hotel owner can add this hotel to their personal waitlist';
  end if;
  if v_hotel.verification_status <> 'verified' then raise exception 'Hotel is not available'; end if;
  if v_hotel.room_management_mode = 'room_types' then
    if p_room_type_id is null or not exists (
      select 1 from public.hotel_room_types where id = p_room_type_id and hotel_id = p_hotel_id
    ) then raise exception 'Select a valid room type'; end if;
  elsif v_hotel.room_management_mode <> 'individual_rooms' then
    raise exception 'Unsupported hotel room management mode';
  end if;
  insert into public.hotel_waitlist_requests(
    hotel_id, guest_id, check_in, check_out, room_type_id,
    num_rooms, num_adults, num_children
  ) values (
    p_hotel_id, v_user, p_check_in, p_check_out, p_room_type_id,
    p_num_rooms, p_num_adults, coalesce(p_num_children,0)
  ) returning id into v_request;
  return v_request;
end;
$$;
revoke all on function public.join_hotel_waitlist(uuid,date,date,integer,integer,integer,uuid) from public, anon;
grant execute on function public.join_hotel_waitlist(uuid,date,date,integer,integer,integer,uuid) to authenticated;

create or replace function public.mark_hotel_waitlist_availability()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from new.status then
    update public.hotel_waitlist_requests w
      set status = 'availability_open', updated_at = now()
    where w.hotel_id = new.hotel_id
      and w.status = 'waiting'
      and w.check_in < new.check_out and w.check_out > new.check_in
      and (w.room_type_id is null or w.room_type_id = new.room_type_id);
  end if;
  return new;
end;
$$;
drop trigger if exists hotel_booking_cancelled_waitlist on public.hotel_bookings;
create trigger hotel_booking_cancelled_waitlist
after update of status on public.hotel_bookings
for each row execute function public.mark_hotel_waitlist_availability();

do $$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef('public.create_hotel_booking'::regproc);
  v_definition := replace(
    v_definition,
    '  IF v_hotel.owner_id = v_guest THEN RAISE EXCEPTION ''Owners cannot book their own hotel''; END IF;' || E'\n',
    ''
  );
  if position('Owners cannot book their own hotel' in v_definition) > 0 then
    raise exception 'Could not safely remove the own-hotel booking restriction';
  end if;
  execute v_definition;
end;
$$;
