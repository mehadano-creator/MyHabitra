-- Owners can archive a listing without destroying booking history.
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS owner_archived_at timestamptz;

COMMENT ON COLUMN public.properties.owner_archived_at IS
  'Owner-controlled archive timestamp. Archived listings are hidden from public discovery while booking history is preserved.';

ALTER POLICY locahome_properties_publication_guard
ON public.properties
USING (
  (moderation_status = 'published' AND owner_archived_at IS NULL)
  OR owner_id = (SELECT auth.uid())
);
