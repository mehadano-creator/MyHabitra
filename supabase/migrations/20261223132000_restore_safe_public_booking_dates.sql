-- Preserve public availability without exposing rental booking rows or tenant data.
-- The view returns only property ID and occupied dates; the base table remains
-- inaccessible to anonymous users under RLS.
ALTER VIEW public.accepted_booking_dates
  SET (security_invoker = false);
