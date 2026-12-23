create or replace function public.search_hotel_availability(
  p_check_in date,
  p_check_out date,
  p_num_adults integer default 1,
  p_num_children integer default 0,
  p_num_rooms integer default 1
)
returns table(hotel_id uuid, has_availability boolean)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_guests integer := coalesce(p_num_adults, 1) + coalesce(p_num_children, 0);
begin
  if p_check_in is null or p_check_out is null
     or p_check_in < current_date or p_check_out <= p_check_in
     or p_check_out - p_check_in > 365 then
    raise exception 'Invalid hotel search dates';
  end if;
  if coalesce(p_num_adults, 0) not between 1 and 100
     or coalesce(p_num_children, 0) not between 0 and 100
     or coalesce(p_num_rooms, 0) not between 1 and 50 then
    raise exception 'Invalid hotel search guest or room count';
  end if;

  return query
  select h.id,
    case
      when h.room_management_mode = 'room_types' then exists (
        select 1
        from public.hotel_room_types rt
        where rt.hotel_id = h.id
          and rt.capacity * p_num_rooms >= v_guests
          and rt.total_rooms - (
            select coalesce(sum(b.num_rooms), 0)::integer
            from public.hotel_bookings b
            where b.room_type_id = rt.id
              and b.check_in < p_check_out and b.check_out > p_check_in
              and (
                b.status in ('accepted', 'checked_in')
                or (b.status = 'pending' and b.created_at > now() - interval '48 hours')
              )
          ) >= p_num_rooms
      )
      when h.room_management_mode = 'individual_rooms' then exists (
        select 1
        from (
          select count(*)::integer as room_count,
                 coalesce(sum(chosen.capacity), 0)::integer as total_capacity
          from (
            select r.capacity
            from public.hotel_rooms r
            where r.hotel_id = h.id
              and r.status = 'available'
              and not exists (
                select 1
                from public.hotel_booking_rooms br
                join public.hotel_bookings b on b.id = br.booking_id
                where br.hotel_room_id = r.id
                  and br.is_active
                  and b.check_in < p_check_out and b.check_out > p_check_in
                  and (
                    b.status in ('accepted', 'checked_in')
                    or (b.status = 'pending' and b.created_at > now() - interval '48 hours')
                  )
              )
            order by r.capacity desc
            limit p_num_rooms
          ) chosen
        ) available_rooms
        where available_rooms.room_count >= p_num_rooms
          and available_rooms.total_capacity >= v_guests
      )
      else false
    end as has_availability
  from public.hotels h
  where h.verification_status = 'verified';
end;
$function$;

revoke all on function public.search_hotel_availability(date,date,integer,integer,integer) from public;
grant execute on function public.search_hotel_availability(date,date,integer,integer,integer) to anon, authenticated;
