-- Database-level message rate limit to reduce automated flooding.
-- Authenticated senders may send at most 30 messages per rolling 60 seconds.
CREATE INDEX IF NOT EXISTS messages_sender_created_at_idx
  ON public.messages (sender_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_message_send_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  recent_count integer;
BEGIN
  -- Server-side/service-role operations without an end-user JWT are not throttled here.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.sender_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Message sender must match the authenticated account'
      USING ERRCODE = '42501';
  END IF;

  -- Serialize concurrent sends from the same account to prevent parallel bypasses.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(auth.uid()::text, 0)
  );

  SELECT count(*)::integer
    INTO recent_count
  FROM public.messages AS message_row
  WHERE message_row.sender_id = auth.uid()
    AND message_row.created_at > now() - interval '60 seconds';

  IF recent_count >= 30 THEN
    RAISE EXCEPTION 'Message rate limit exceeded. Please wait before sending more.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS messages_enforce_send_rate_limit ON public.messages;
CREATE TRIGGER messages_enforce_send_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_message_send_rate_limit();

REVOKE ALL ON FUNCTION public.enforce_message_send_rate_limit() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_message_send_rate_limit() FROM anon;
REVOKE ALL ON FUNCTION public.enforce_message_send_rate_limit() FROM authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.messages'::regclass
      AND tgname = 'messages_enforce_send_rate_limit'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Message rate-limit trigger was not installed';
  END IF;

  IF has_function_privilege('anon', 'public.enforce_message_send_rate_limit()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.enforce_message_send_rate_limit()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Message rate-limit trigger function remains directly executable';
  END IF;
END;
$$;