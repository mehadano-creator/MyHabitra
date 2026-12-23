-- One verified review per completed hotel stay. Reviews are created only through the guarded RPC.
create table if not exists public.hotel_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.hotel_bookings(id) on delete restrict,
  hotel_id uuid not null references public.hotels(id) on delete restrict,
  guest_id uuid not null references auth.users(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists hotel_reviews_hotel_created_idx on public.hotel_reviews(hotel_id, created_at desc);
alter table public.hotel_reviews enable row level security;
drop policy if exists hotel_reviews_public_read on public.hotel_reviews;
create policy hotel_reviews_public_read on public.hotel_reviews for select to anon, authenticated using (true);
grant select on public.hotel_reviews to anon, authenticated;
revoke insert, update, delete on public.hotel_reviews from anon, authenticated;
create or replace function public.submit_hotel_review(p_booking_id uuid,p_rating integer,p_comment text default '')
returns uuid language plpgsql security definer set search_path=public,auth,pg_temp as $function$
declare v_user uuid:=auth.uid(); v_booking public.hotel_bookings%rowtype; v_review_id uuid;
begin
 if v_user is null then raise exception 'Authentication required'; end if;
 if p_rating is null or p_rating<1 or p_rating>5 then raise exception 'Rating must be between 1 and 5'; end if;
 if char_length(coalesce(p_comment,''))>2000 then raise exception 'Review is too long'; end if;
 select b.* into v_booking from public.hotel_bookings b join public.hotels h on h.id=b.hotel_id
 where b.id=p_booking_id and b.guest_id=v_user and h.owner_id<>v_user for update of b;
 if not found then raise exception 'Booking not found or not eligible for review'; end if;
 if v_booking.status<>'accepted' or v_booking.check_out>current_date then raise exception 'You can review this stay after checkout'; end if;
 insert into public.hotel_reviews(booking_id,hotel_id,guest_id,rating,comment)
 values(v_booking.id,v_booking.hotel_id,v_user,p_rating,btrim(coalesce(p_comment,''))) returning id into v_review_id;
 return v_review_id;
exception when unique_violation then raise exception 'This stay has already been reviewed';
end; $function$;
revoke all on function public.submit_hotel_review(uuid,integer,text) from public,anon;
grant execute on function public.submit_hotel_review(uuid,integer,text) to authenticated;
