-- Host status must be granted only by an administrator after document review.
CREATE OR REPLACE FUNCTION public.protect_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    IF TG_OP = 'INSERT' AND (
      NEW.verified_at IS NOT NULL
      OR NEW.identity_verified_at IS NOT NULL
      OR 'owner' = ANY(COALESCE(NEW.roles, ARRAY[]::text[]))
    ) THEN
      RAISE EXCEPTION 'Identity and host privileges can only be granted by a platform administrator'
        USING ERRCODE = '42501';
    END IF;

    IF TG_OP = 'UPDATE' AND (
      NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.identity_verified_at IS DISTINCT FROM OLD.identity_verified_at
      OR (
        NEW.roles IS DISTINCT FROM OLD.roles
        AND (
          OLD.verified_at IS NOT NULL
          OR 'owner' = ANY(COALESCE(NEW.roles, ARRAY[]::text[]))
        )
      )
    ) THEN
      RAISE EXCEPTION 'Identity verification and host privileges can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP POLICY IF EXISTS properties_host_gate_restrictive ON public.properties;
CREATE POLICY properties_host_gate_restrictive
ON public.properties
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

-- Normalize any unapproved self-assigned Host role without touching approved hosts.
UPDATE public.profiles
SET roles = CASE
  WHEN 'tenant' = ANY(COALESCE(roles, ARRAY[]::text[]))
    THEN array_remove(roles, 'owner')
  ELSE ARRAY['tenant']::text[]
END
WHERE verified_at IS NULL
  AND 'owner' = ANY(COALESCE(roles, ARRAY[]::text[]))
  AND NOT EXISTS (
    SELECT 1 FROM public.platform_admins AS admin_row
    WHERE admin_row.user_id = profiles.id
  );
