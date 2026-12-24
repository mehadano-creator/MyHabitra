CREATE OR REPLACE FUNCTION public.submit_verification_request(
  p_verification_type text,
  p_property_id text,
  p_document_paths text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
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

  IF EXISTS (
    SELECT 1
    FROM unnest(p_document_paths) AS supplied(path)
    WHERE supplied.path IS NULL OR btrim(supplied.path) = ''
  ) OR (
    SELECT count(DISTINCT supplied.path)
    FROM unnest(p_document_paths) AS supplied(path)
  ) <> cardinality(p_document_paths) THEN
    RAISE EXCEPTION 'Each verification document must be a distinct valid file'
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
      OR substring(document_path.path FROM char_length(expected_prefix) + 1) = ''
      OR position('/' IN substring(document_path.path FROM char_length(expected_prefix) + 1)) > 0
      OR substring(document_path.path FROM char_length(expected_prefix) + 1) IN ('.', '..')
      OR NOT EXISTS (
        SELECT 1
        FROM storage.objects AS stored_object
        WHERE stored_object.bucket_id = 'locahome-verification'
          AND stored_object.name = document_path.path
          AND stored_object.metadata->>'mimetype' IN (
            'application/pdf', 'image/jpeg', 'image/png', 'image/webp'
          )
          AND coalesce((stored_object.metadata->>'size')::bigint, 0) BETWEEN 1 AND 20971520
      )
  ) THEN
    RAISE EXCEPTION 'Upload each valid private document to your own verification folder first'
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

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.submit_verification_request(text,text,text[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous callers must not submit verification requests';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.submit_verification_request(text,text,text[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated users must retain the verification submission RPC';
  END IF;
  IF NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.submit_verification_request(text,text,text[])'::regprocedure) THEN
    RAISE EXCEPTION 'Verification submission RPC must remain SECURITY DEFINER';
  END IF;
END;
$$;