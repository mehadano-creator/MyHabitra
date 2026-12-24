-- Keep the same safe public columns for signed-in users. Owner-only details
-- are retrieved through get_my_hotel_dashboard(), which checks auth.uid().
revoke select on table public.hotels from authenticated;
grant select (
  id, owner_id, name, description, address, city, website,
  room_management_mode, verification_status, category, currency,
  created_at, updated_at, metadata, country, booking_mode
) on table public.hotels to authenticated;

-- Room numbers are private operational data; the owner dashboard RPC returns
-- them only to the authenticated owner of each hotel.
revoke select on table public.hotel_rooms from authenticated;
grant select (
  id, hotel_id, description, capacity, beds, price_per_night, currency,
  status, amenities, photos, created_at, updated_at
) on table public.hotel_rooms to authenticated;

-- Guest and booking identifiers are never directly readable from review rows.
-- Guests can retrieve their own reviewed booking IDs through the owner-checked RPC.
revoke select on table public.hotel_reviews from authenticated;
grant select (
  id, hotel_id, rating, comment, created_at
) on table public.hotel_reviews to authenticated;
