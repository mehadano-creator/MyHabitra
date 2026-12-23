-- Respect each host's public profile visibility preference.
-- Hosts who disable public_profile must not be exposed through the public profile RPC.
CREATE OR REPLACE FUNCTION public.get_public_profile(p_user_id uuid)
RETURNS TABLE(id uuid, full_name text, city text, country text, avatar_url text, roles text[], verified boolean)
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
