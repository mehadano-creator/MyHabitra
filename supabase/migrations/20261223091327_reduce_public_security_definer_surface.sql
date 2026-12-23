-- Public review reads are now protected directly by table grants and RLS,
-- so the RPC does not need SECURITY DEFINER privileges.
ALTER FUNCTION public.get_property_reviews(text, integer) SECURITY INVOKER;

-- This legacy helper is no longer used by the app, RLS policies, or database functions.
REVOKE ALL ON FUNCTION public.is_hotel_verified(uuid) FROM PUBLIC, anon, authenticated;
