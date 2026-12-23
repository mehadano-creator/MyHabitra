-- Support guest review lookups and cover the hotel_reviews.guest_id foreign key.
CREATE INDEX IF NOT EXISTS hotel_reviews_guest_id_idx
  ON public.hotel_reviews (guest_id);
