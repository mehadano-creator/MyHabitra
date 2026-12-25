-- Profile completion and per-field public visibility controls.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS gender text,
  ADD COLUMN IF NOT EXISTS profile_visibility jsonb NOT NULL DEFAULT
    '{"full_name":true,"avatar_url":true,"cover_url":true,"city":true,"occupation":true,"about_me":true,"gender":false}'::jsonb;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_gender_allowed;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_gender_allowed
  CHECK (gender IS NULL OR gender IN ('male','female','other'));

DROP FUNCTION IF EXISTS public.get_public_profile(uuid);

CREATE FUNCTION public.get_public_profile(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  full_name text,
  city text,
  country text,
  avatar_url text,
  cover_url text,
  about_me text,
  occupation text,
  languages text[],
  gender text,
  roles text[],
  verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    p.id,
    CASE WHEN COALESCE((p.profile_visibility->>'full_name')::boolean, TRUE) THEN p.full_name ELSE NULL END,
    CASE WHEN COALESCE((p.profile_visibility->>'city')::boolean, TRUE) THEN p.city ELSE NULL END,
    p.country,
    CASE WHEN COALESCE((p.profile_visibility->>'avatar_url')::boolean, TRUE) THEN p.avatar_url ELSE NULL END,
    CASE WHEN COALESCE((p.profile_visibility->>'cover_url')::boolean, TRUE) THEN p.cover_url ELSE NULL END,
    CASE WHEN COALESCE((p.profile_visibility->>'about_me')::boolean, TRUE) THEN p.about_me ELSE NULL END,
    CASE WHEN COALESCE((p.profile_visibility->>'occupation')::boolean, TRUE) THEN p.occupation ELSE NULL END,
    CASE WHEN COALESCE((p.profile_visibility->>'occupation')::boolean, TRUE) THEN p.languages ELSE ARRAY[]::text[] END,
    CASE WHEN COALESCE((p.profile_visibility->>'gender')::boolean, FALSE) THEN p.gender ELSE NULL END,
    CASE WHEN 'owner' = ANY(p.roles) THEN ARRAY['owner']::text[] ELSE ARRAY['tenant']::text[] END,
    (p.verified_at IS NOT NULL)
  FROM public.profiles AS p
  WHERE p.id = p_user_id
    AND COALESCE(array_length(p.roles, 1), 0) > 0
    AND (
      NOT ('owner' = ANY(p.roles))
      OR COALESCE(
        (SELECT hs.public_profile FROM public.host_settings AS hs WHERE hs.user_id = p.id),
        TRUE
      )
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_public_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(uuid) TO anon, authenticated;
