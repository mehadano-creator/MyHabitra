-- Expanded LocaHome profile presentation fields.
-- Cover images are public only when a user chooses to publish their profile.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS occupation text,
  ADD COLUMN IF NOT EXISTS languages text[] NOT NULL DEFAULT '{}'::text[];

-- Rebuild the public profile RPC with the additional explicitly public fields.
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
    p.full_name,
    p.city,
    p.country,
    p.avatar_url,
    p.cover_url,
    p.about_me,
    p.occupation,
    p.languages,
    CASE
      WHEN 'owner' = ANY(p.roles) THEN ARRAY['owner']::text[]
      ELSE ARRAY['tenant']::text[]
    END,
    (p.verified_at IS NOT NULL)
  FROM public.profiles AS p
  WHERE p.id = p_user_id
    AND COALESCE(array_length(p.roles, 1), 0) > 0
    AND (
      NOT ('owner' = ANY(p.roles))
      OR COALESCE(
        (SELECT hs.public_profile
         FROM public.host_settings AS hs
         WHERE hs.user_id = p.id),
        TRUE
      )
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_public_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(uuid) TO anon, authenticated;
