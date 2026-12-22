-- LocaHome is rental-only: migrate any legacy buyer role to tenant and
-- prevent new buyer roles from being stored.
UPDATE public.profiles p
SET roles = ARRAY(
  SELECT DISTINCT CASE WHEN role_name='buyer' THEN 'tenant' ELSE role_name END
  FROM unnest(p.roles) AS role_name
  ORDER BY 1
)
WHERE 'buyer'=ANY(p.roles);
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_roles_allowed;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_roles_allowed
CHECK (
 roles <@ ARRAY['owner','tenant','agent','agency','investor','service_provider']::text[]
 AND array_position(roles,NULL::text) IS NULL
);
