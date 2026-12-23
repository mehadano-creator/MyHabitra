-- This function is intended to run only from its hotel currency sync trigger.
-- It must not be exposed as a callable PostgREST RPC to public client roles.
REVOKE ALL ON FUNCTION public.sync_hotel_room_currency() FROM PUBLIC, anon, authenticated;
