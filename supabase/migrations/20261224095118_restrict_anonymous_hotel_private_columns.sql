-- Anonymous visitors may browse verified hotels, but must not receive direct
-- contact details or internal moderation identifiers from the hotels table.
revoke select on table public.hotels from anon;
grant select (
  id, owner_id, name, description, address, city, website,
  room_management_mode, verification_status, category, currency,
  created_at, updated_at, metadata, country, booking_mode
) on table public.hotels to anon;

-- Individual room numbers are operational details, not public listing data.
revoke select on table public.hotel_rooms from anon;
grant select (
  id, hotel_id, description, capacity, beds, price_per_night, currency,
  status, amenities, photos, created_at, updated_at
) on table public.hotel_rooms to anon;

-- Public reviews must not expose the guest or booking identifiers.
revoke select on table public.hotel_reviews from anon;
grant select (
  id, hotel_id, rating, comment, created_at
) on table public.hotel_reviews to anon;
