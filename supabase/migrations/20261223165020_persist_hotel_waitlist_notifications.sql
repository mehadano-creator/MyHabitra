alter table public.notifications
  add column if not exists hotel_waitlist_request_id uuid
  references public.hotel_waitlist_requests(id) on delete cascade;

create unique index if not exists notifications_waitlist_request_type_uidx
  on public.notifications(hotel_waitlist_request_id, notification_type)
  where hotel_waitlist_request_id is not null;

create or replace function public.mark_hotel_waitlist_availability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_owner_id uuid;
  v_request record;
begin
  if new.status = 'cancelled' and old.status is distinct from new.status then
    select h.owner_id into v_owner_id
    from public.hotels h
    where h.id = new.hotel_id;

    for v_request in
      update public.hotel_waitlist_requests w
      set status = 'availability_open', updated_at = now()
      where w.hotel_id = new.hotel_id
        and w.status = 'waiting'
        and w.check_in < new.check_out
        and w.check_out > new.check_in
        and (w.room_type_id is null or w.room_type_id = new.room_type_id)
      returning w.id, w.guest_id
    loop
      insert into public.notifications(
        recipient_id, actor_id, notification_type, hotel_waitlist_request_id
      )
      values (
        v_request.guest_id, v_owner_id, 'hotel_waitlist_available', v_request.id
      )
      on conflict (hotel_waitlist_request_id, notification_type)
      where hotel_waitlist_request_id is not null
      do nothing;
    end loop;
  end if;
  return new;
end;
$function$;
