INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'locahome-media',
  'locahome-media',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "LocaHome users upload their own media" ON storage.objects;
CREATE POLICY "LocaHome users upload their own media"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'locahome-media'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "LocaHome users delete their own media" ON storage.objects;
CREATE POLICY "LocaHome users delete their own media"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'locahome-media'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

CREATE OR REPLACE FUNCTION public.get_my_conversation_participant_profiles()
RETURNS TABLE (
  conversation_id uuid,
  user_id uuid,
  full_name text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    conversation.id,
    participant.id,
    participant.full_name,
    participant.avatar_url
  FROM public.conversations AS conversation
  JOIN public.profiles AS participant
    ON participant.id = CASE
      WHEN conversation.participant_one_id = (SELECT auth.uid())
        THEN conversation.participant_two_id
      ELSE conversation.participant_one_id
    END
  WHERE (SELECT auth.uid()) IN (
    conversation.participant_one_id,
    conversation.participant_two_id
  );
$function$;

REVOKE ALL ON FUNCTION public.get_my_conversation_participant_profiles()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_conversation_participant_profiles()
TO authenticated;
