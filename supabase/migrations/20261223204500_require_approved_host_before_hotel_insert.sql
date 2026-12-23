-- Hotel creation must follow the same approved-host gate as rental property creation.
-- The policy is RESTRICTIVE so it is ANDed with the existing owner_id = auth.uid() policy.
DROP POLICY IF EXISTS hotels_require_approved_host_to_insert ON public.hotels;
CREATE POLICY hotels_require_approved_host_to_insert
ON public.hotels
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
  (SELECT auth.uid()) IS NOT NULL
  AND owner_id = (SELECT auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.profiles AS profile_row
    WHERE profile_row.id = (SELECT auth.uid())
      AND profile_row.identity_verified_at IS NOT NULL
      AND profile_row.verified_at IS NOT NULL
      AND 'owner' = ANY(COALESCE(profile_row.roles, ARRAY[]::text[]))
  )
);
