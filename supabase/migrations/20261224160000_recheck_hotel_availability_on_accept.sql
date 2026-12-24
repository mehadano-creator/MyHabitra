create or replace function public.respond_to_hotel_booking(p_booking_id uuid, p_decision text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_booking public.hotel_bookings%rowtype;
  v_hotel public.hotels%rowtype;
  v_room_type public.hotel_room_types%rowtype;
  v_reserved integer;
  v_selected_room_count integer;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('accept', 'reject') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;

  -- Lock hotel first, matching create_hotel_booking lock order.
  select h.* into v_hotel
  from public.hotels h
  join public.hotel_bookings b on b.hotel_id = h.id
  where b.id = p_booking_id and h.owner_id = v_user;
  if not found then
    raise exception 'Booking not found or not authorized' using errcode = '42501';
  end if;

  select h.* into v_hotel
  from public.hotels h
  where h.id = v_hotel.id
  for update;

  select b.* into v_booking
  from public.hotel_bookings b
  where b.id = p_booking_id and b.hotel_id = v_hotel.id
  for update;
  if not found then
    raise exception 'Booking not found or not authorized' using errcode = '42501';
  end if;
  if v_booking.status <> 'pending' then
    raise exception 'Only pending requests can be processed' using errcode = 'P0001';
  end if;

  if v_booking.created_at <= now() - interval '48 hours'
     or v_booking.check_in < current_date then
    update public.hotel_bookings
      set status = 'expired', updated_at = now()
      where id = p_booking_id;
    update public.hotel_booking_rooms set is_active = false
      where booking_id = p_booking_id;
    insert into public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
      values (v_booking.guest_id, v_user, p_booking_id, 'hotel_booking_expired')
      on conflict (hotel_booking_id, notification_type)
        where hotel_booking_id is not null do nothing;
    return false;
  end if;

  if p_decision = 'accept' then
    if v_hotel.verification_status <> 'verified' then
      raise exception 'Hotel is not currently verified' using errcode = 'P0001';
    end if;

    if v_hotel.room_management_mode = 'room_types' then
      if v_booking.room_type_id is null then
        raise exception 'Booking has no room type' using errcode = 'P0001';
      end if;
      select rt.* into v_room_type
      from public.hotel_room_types rt
      where rt.id = v_booking.room_type_id
        and rt.hotel_id = v_hotel.id
      for update;
      if not found then
        raise exception 'Room type is no longer available' using errcode = 'P0001';
      end if;

      select coalesce(sum(b.num_rooms), 0)::integer into v_reserved
      from public.hotel_bookings b
      where b.id <> p_booking_id
        and b.room_type_id = v_booking.room_type_id
        and b.check_in < v_booking.check_out
        and b.check_out > v_booking.check_in
        and (
          b.status in ('accepted', 'checked_in')
          or (b.status = 'pending' and b.created_at > now() - interval '48 hours')
        );
      if v_reserved + v_booking.num_rooms > v_room_type.total_rooms then
        raise exception 'Room availability changed; this booking can no longer be accepted'
          using errcode = 'P0001';
      end if;
    elsif v_hotel.room_management_mode = 'individual_rooms' then
      select count(*)::integer into v_selected_room_count
      from public.hotel_booking_rooms br
      join public.hotel_rooms r on r.id = br.hotel_room_id
      where br.booking_id = p_booking_id
        and r.hotel_id = v_hotel.id
        and r.status = 'available';
      if v_selected_room_count <> v_booking.num_rooms then
        raise exception 'One or more selected rooms are no longer available'
          using errcode = 'P0001';
      end if;

      if exists (
        select 1
        from public.hotel_booking_rooms current_br
        join public.hotel_booking_rooms other_br
          on other_br.hotel_room_id = current_br.hotel_room_id
         and other_br.booking_id <> p_booking_id
         and other_br.is_active
        join public.hotel_bookings other_booking
          on other_booking.id = other_br.booking_id
        where current_br.booking_id = p_booking_id
          and current_br.is_active
          and other_booking.check_in < v_booking.check_out
          and other_booking.check_out > v_booking.check_in
          and (
            other_booking.status in ('accepted', 'checked_in')
            or (other_booking.status = 'pending'
                and other_booking.created_at > now() - interval '48 hours')
          )
      ) then
        raise exception 'Room availability changed; this booking can no longer be accepted'
          using errcode = 'P0001';
      end if;
    else
      raise exception 'Unsupported hotel room management mode' using errcode = 'P0001';
    end if;

    update public.hotel_bookings
      set status = 'accepted', accepted_at = now(), updated_at = now()
      where id = p_booking_id;
  else
    update public.hotel_bookings
      set status = 'rejected', rejected_at = now(), updated_at = now()
      where id = p_booking_id;
    update public.hotel_booking_rooms set is_active = false
      where booking_id = p_booking_id;
  end if;

  insert into public.notifications(recipient_id, actor_id, hotel_booking_id, notification_type)
  values (
    v_booking.guest_id,
    v_user,
    p_booking_id,
    case when p_decision = 'accept'
      then 'hotel_booking_accepted'
      else 'hotel_booking_rejected'
    end
  )
  on conflict (hotel_booking_id, notification_type)
    where hotel_booking_id is not null do nothing;

  return true;
end;
$function$;