-- Restore the table privileges required by existing, restrictive RLS policies.
-- This does not widen row access: the policies continue to control which rows/actions are allowed.

grant select on table public.hotels to anon, authenticated;
grant select on table public.hotel_rooms to anon, authenticated;
grant select on table public.hotel_reviews to anon, authenticated;
grant select on table public.hotel_inventory to authenticated;

grant insert on table public.conversations to authenticated;
grant insert, update on table public.messages to authenticated;
grant update on table public.notifications to authenticated;
