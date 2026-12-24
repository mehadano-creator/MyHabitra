-- Add a short, user-authored introduction to profiles.
-- It is exposed only through the deliberately narrow public-profile RPC.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS about_me text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_about_me_length'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_about_me_length
      CHECK (about_me IS NULL OR char_length(about_me) <= 500) NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.profiles
  VALIDATE CONSTRAINT profiles_about_me_length;

DROP FUNCTION IF EXISTS public.get_public_profile(uuid);

CREATE FUNCTION public.get_public_profile(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  full_name text,
  city text,
  country text,
  avatar_url text,
  about_me text,
  roles text[],
  verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    p.id,
    p.full_name,
    p.city,
    p.country,
    p.avatar_url,
    p.about_me,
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
        (SELECT hs.public_profile FROM public.host_settings AS hs WHERE hs.user_id = p.id),
        TRUE
      )
    )
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_public_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(uuid) TO anon, authenticated;
