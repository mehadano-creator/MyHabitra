-- Keep public profile discovery on the safe get_public_profile() RPC only.
-- Direct table access exposed every selected profile column to anonymous users.
DROP POLICY IF EXISTS public_verified_profile_badge_read ON public.profiles;

-- Accepted booking rows contain tenant IDs, conversation IDs, messages and prices.
-- Public availability is served through property_occupancy_periods instead.
DROP POLICY IF EXISTS public_accepted_booking_dates_read ON public.rental_bookings;

-- The approved-host insert gate is already enforced by the newer restrictive
-- policy. Remove the duplicate restrictive predicate without weakening access.
DROP POLICY IF EXISTS properties_require_approved_host_to_insert ON public.properties;

-- Cover foreign keys reported by Supabase's database performance advisor.
CREATE INDEX IF NOT EXISTS hotels_verified_by_admin_id_idx
  ON public.hotels (verified_by_admin_id);
CREATE INDEX IF NOT EXISTS marketplace_email_outbox_recipient_user_id_idx
  ON public.marketplace_email_outbox (recipient_user_id);
CREATE INDEX IF NOT EXISTS marketplace_reports_reviewed_by_idx
  ON public.marketplace_reports (reviewed_by);
CREATE INDEX IF NOT EXISTS marketplace_reports_target_user_id_idx
  ON public.marketplace_reports (target_user_id);
CREATE INDEX IF NOT EXISTS messages_sender_id_idx
  ON public.messages (sender_id);
CREATE INDEX IF NOT EXISTS notifications_actor_id_idx
  ON public.notifications (actor_id);
CREATE INDEX IF NOT EXISTS notifications_conversation_id_idx
  ON public.notifications (conversation_id);
CREATE INDEX IF NOT EXISTS notifications_hotel_booking_id_idx
  ON public.notifications (hotel_booking_id);
CREATE INDEX IF NOT EXISTS property_reviews_owner_id_idx
  ON public.property_reviews (owner_id);
CREATE INDEX IF NOT EXISTS property_reviews_reviewer_id_idx
  ON public.property_reviews (reviewer_id);
CREATE INDEX IF NOT EXISTS rental_booking_status_history_changed_by_idx
  ON public.rental_booking_status_history (changed_by);
CREATE INDEX IF NOT EXISTS rental_bookings_conversation_id_idx
  ON public.rental_bookings (conversation_id);
CREATE INDEX IF NOT EXISTS user_suspensions_suspended_by_idx
  ON public.user_suspensions (suspended_by);
CREATE INDEX IF NOT EXISTS verification_requests_reviewed_by_idx
  ON public.verification_requests (reviewed_by);
