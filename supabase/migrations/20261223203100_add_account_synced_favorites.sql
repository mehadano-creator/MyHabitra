CREATE TABLE public.user_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('property','hotel')),
  entity_id text NOT NULL CHECK (length(entity_id) BETWEEN 1 AND 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_favorites_unique_target UNIQUE (user_id, entity_type, entity_id)
);
ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.user_favorites TO authenticated;
CREATE POLICY user_favorites_select_own
ON public.user_favorites FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_favorites_insert_visible_target
ON public.user_favorites FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND (
    (entity_type = 'property' AND EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id::text = user_favorites.entity_id
        AND p.owner_archived_at IS NULL
    ))
    OR
    (entity_type = 'hotel' AND EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id::text = user_favorites.entity_id
        AND h.verification_status = 'verified'
    ))
  )
);
CREATE POLICY user_favorites_delete_own
ON public.user_favorites FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()));
CREATE INDEX user_favorites_user_created_idx
ON public.user_favorites(user_id, created_at DESC);