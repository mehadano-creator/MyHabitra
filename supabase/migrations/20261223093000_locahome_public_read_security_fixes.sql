-- Keep non-published listings private even when legacy permissive SELECT policies exist.
-- Owners can still read their own listings; public visitors can read published listings only.
CREATE POLICY locahome_properties_visibility_ceiling
ON public.properties
AS RESTRICTIVE
FOR SELECT
TO anon, authenticated
USING (
  moderation_status = 'published'
  OR owner_id = (SELECT auth.uid())
);

-- Reviews are public only through the existing published-status RLS policy.
-- Grant read access required for PostgREST; RLS continues to filter every row.
GRANT SELECT ON TABLE public.property_reviews TO anon, authenticated;
