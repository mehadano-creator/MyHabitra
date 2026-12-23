CREATE OR REPLACE FUNCTION public.protect_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    IF TG_OP = 'INSERT'
      AND (NEW.verified_at IS NOT NULL OR NEW.identity_verified_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Profile verification can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE'
      AND (
        NEW.verified_at IS DISTINCT FROM OLD.verified_at
        OR NEW.identity_verified_at IS DISTINCT FROM OLD.identity_verified_at
      ) THEN
      RAISE EXCEPTION 'Profile verification can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP POLICY IF EXISTS properties_require_approved_host_to_insert ON public.properties;
CREATE POLICY properties_require_approved_host_to_insert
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

CREATE UNIQUE INDEX IF NOT EXISTS verification_requests_one_pending_host_per_user
ON public.verification_requests (user_id)
WHERE verification_type = 'host' AND status = 'pending';

CREATE OR REPLACE FUNCTION public.submit_verification_request(
  p_verification_type text,
  p_property_id text,
  p_document_paths text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  request_id uuid;
  expected_prefix text;
  required_documents integer := CASE WHEN p_verification_type = 'host' THEN 2 ELSE 1 END;
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'An active signed-in account is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_verification_type IS NULL
    OR p_verification_type NOT IN ('identity', 'property', 'host')
    OR coalesce(cardinality(p_document_paths), 0) NOT BETWEEN required_documents AND 5 THEN
    RAISE EXCEPTION 'Attach the required 1 to 5 documents; host applications require at least 2 documents'
      USING ERRCODE = '22023';
  END IF;
  IF (p_verification_type IN ('identity', 'host') AND p_property_id IS NOT NULL)
    OR (p_verification_type = 'property' AND p_property_id IS NULL) THEN
    RAISE EXCEPTION 'The verification subject is invalid'
      USING ERRCODE = '22023';
  END IF;

  IF p_verification_type = 'host' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles AS profile_row
      WHERE profile_row.id = auth.uid()
        AND profile_row.identity_verified_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Identity verification must be approved before applying for host status'
        USING ERRCODE = '42501';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.profiles AS profile_row
      WHERE profile_row.id = auth.uid()
        AND profile_row.verified_at IS NOT NULL
        AND 'owner' = ANY(COALESCE(profile_row.roles, ARRAY[]::text[]))
    ) THEN
      RAISE EXCEPTION 'This account already has approved host status'
        USING ERRCODE = '23505';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.verification_requests AS existing_request
      WHERE existing_request.user_id = auth.uid()
        AND existing_request.verification_type = 'host'
        AND existing_request.status = 'pending'
    ) THEN
      RAISE EXCEPTION 'A host application is already awaiting review'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  IF p_verification_type = 'property'
    AND NOT EXISTS (
      SELECT 1
      FROM public.properties AS property_row
      WHERE property_row.id::text = p_property_id
        AND property_row.owner_id = auth.uid()
    ) THEN
    RAISE EXCEPTION 'Only a property owner can request property verification'
      USING ERRCODE = '42501';
  END IF;

  expected_prefix := auth.uid()::text || '/verification/';
  IF EXISTS (
    SELECT 1
    FROM unnest(p_document_paths) AS document_path(path)
    WHERE document_path.path NOT LIKE expected_prefix || '%'
      OR NOT EXISTS (
        SELECT 1
        FROM storage.objects AS stored_object
        WHERE stored_object.bucket_id = 'locahome-verification'
          AND stored_object.name = document_path.path
      )
  ) THEN
    RAISE EXCEPTION 'Upload each private document to your verification folder first'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.verification_requests (
    user_id, verification_type, property_id, document_paths
  )
  VALUES (
    auth.uid(), p_verification_type, p_property_id, p_document_paths
  )
  RETURNING id INTO request_id;

  RETURN request_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_verification_request(text, text, text[])
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_verification_request(text, text, text[])
  TO authenticated;
