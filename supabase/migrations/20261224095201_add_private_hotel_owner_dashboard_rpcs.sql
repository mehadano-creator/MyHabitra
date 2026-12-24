create or replace function public.get_my_hotel_dashboard()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(
    jsonb_agg(
      to_jsonb(h) || jsonb_build_object(
        'hotel_room_types',
        coalesce((
          select jsonb_agg(to_jsonb(rt) order by rt.created_at, rt.id)
          from public.hotel_room_types rt
          where rt.hotel_id = h.id
        ), '[]'::jsonb),
        'hotel_rooms',
        coalesce((
          select jsonb_agg(to_jsonb(r) order by r.created_at, r.id)
          from public.hotel_rooms r
          where r.hotel_id = h.id
        ), '[]'::jsonb)
      )
      order by h.created_at, h.id
    ),
    '[]'::jsonb
  )
  from public.hotels h
  where auth.uid() is not null
    and h.owner_id = auth.uid();
$function$;

create or replace function public.get_my_hotel_reviewed_booking_ids()
returns table(booking_id uuid)
language sql
stable
security definer
set search_path = ''
as $function$
  select distinct hr.booking_id
  from public.hotel_reviews hr
  where auth.uid() is not null
    and hr.guest_id = auth.uid();
$function$;

revoke all on function public.get_my_hotel_dashboard() from public, anon;
grant execute on function public.get_my_hotel_dashboard() to authenticated;

revoke all on function public.get_my_hotel_reviewed_booking_ids() from public, anon;
grant execute on function public.get_my_hotel_reviewed_booking_ids() to authenticated;
