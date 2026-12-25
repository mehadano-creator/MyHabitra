DROP POLICY IF EXISTS account_lifecycle_read_own ON public.account_lifecycle_requests;
CREATE POLICY account_lifecycle_read_own
ON public.account_lifecycle_requests
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);