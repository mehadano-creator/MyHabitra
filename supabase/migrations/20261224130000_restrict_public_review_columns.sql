-- Limit anonymous review reads to public display fields.
-- Authenticated review workflows retain their existing table privileges and RLS.
revoke select on table public.hotel_reviews from anon;
grant select (id, hotel_id, rating, comment, created_at)
  on table public.hotel_reviews to anon;

revoke select on table public.property_reviews from anon;
grant select (id, property_id, rating, comment, status, created_at)
  on table public.property_reviews to anon;

do $$
begin
  if has_table_privilege('anon', 'public.hotel_reviews', 'select')
     or has_table_privilege('anon', 'public.property_reviews', 'select') then
    raise exception 'Anonymous table-level review access is still enabled';
  end if;
  if not has_column_privilege('anon', 'public.hotel_reviews', 'comment', 'select')
     or has_column_privilege('anon', 'public.hotel_reviews', 'guest_id', 'select')
     or has_column_privilege('anon', 'public.hotel_reviews', 'booking_id', 'select') then
    raise exception 'Hotel review public column privileges are incorrect';
  end if;
  if not has_column_privilege('anon', 'public.property_reviews', 'comment', 'select')
     or has_column_privilege('anon', 'public.property_reviews', 'reviewer_id', 'select')
     or has_column_privilege('anon', 'public.property_reviews', 'owner_id', 'select')
     or has_column_privilege('anon', 'public.property_reviews', 'booking_id', 'select') then
    raise exception 'Property review public column privileges are incorrect';
  end if;
end
$$;