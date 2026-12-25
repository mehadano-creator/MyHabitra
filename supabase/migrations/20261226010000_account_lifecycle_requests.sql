-- Allow members to submit account deactivation/deletion requests without exposing
-- destructive service-role operations to the browser.
CREATE TABLE IF NOT EXISTS public.account_lifecycle_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type text NOT NULL CHECK (request_type IN ('deactivate','delete')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewing','completed','rejected','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS account_lifecycle_requests_user_created_idx
  ON public.account_lifecycle_requests(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS account_lifecycle_one_pending_per_type
  ON public.account_lifecycle_requests(user_id, request_type)
  WHERE status IN ('pending','reviewing');
ALTER TABLE public.account_lifecycle_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS account_lifecycle_read_own ON public.account_lifecycle_requests;
CREATE POLICY account_lifecycle_read_own ON public.account_lifecycle_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
REVOKE ALL ON public.account_lifecycle_requests FROM anon, public;
GRANT SELECT ON public.account_lifecycle_requests TO authenticated;
CREATE OR REPLACE FUNCTION public.submit_my_account_lifecycle_request(p_request_type text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_request_type NOT IN ('deactivate','delete') THEN RAISE EXCEPTION 'Invalid request type'; END IF;
  INSERT INTO public.account_lifecycle_requests(user_id, request_type)
  VALUES (auth.uid(), p_request_type)
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_my_account_lifecycle_request(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_my_account_lifecycle_request(text) TO authenticated;
