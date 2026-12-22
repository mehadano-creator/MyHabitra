ALTER TABLE public.verification_requests
  DROP CONSTRAINT IF EXISTS verification_requests_verification_type_check,
  DROP CONSTRAINT IF EXISTS verification_request_subject_valid;

ALTER TABLE public.verification_requests
  ADD CONSTRAINT verification_requests_verification_type_check
    CHECK (verification_type IN ('identity', 'property', 'host')),
  ADD CONSTRAINT verification_request_subject_valid
    CHECK (
      (verification_type = 'identity' AND property_id IS NULL)
      OR (verification_type = 'property' AND property_id IS NOT NULL)
      OR (verification_type = 'host' AND property_id IS NULL)
    );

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

CREATE OR REPLACE FUNCTION public.admin_review_verification_request(
  p_request_id uuid,
  p_status text,
  p_review_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  request_row public.verification_requests%ROWTYPE;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('approved', 'rejected')
    OR char_length(coalesce(p_review_note, '')) > 1000 THEN
    RAISE EXCEPTION 'Unsupported verification decision or note'
      USING ERRCODE = '22023';
  END IF;

  SELECT request.*
  INTO request_row
  FROM public.verification_requests AS request
  WHERE request.id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR request_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending verification request can be reviewed'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.verification_requests
  SET status = p_status,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      review_note = nullif(btrim(p_review_note), '')
  WHERE id = p_request_id;

  IF request_row.verification_type = 'identity' THEN
    UPDATE public.profiles
    SET identity_verified_at = CASE WHEN p_status = 'approved' THEN now() ELSE NULL END
    WHERE id = request_row.user_id;
  ELSIF request_row.verification_type = 'property' THEN
    UPDATE public.properties
    SET is_verified = (p_status = 'approved')
    WHERE id::text = request_row.property_id
      AND owner_id = request_row.user_id;
  ELSIF request_row.verification_type = 'host' AND p_status = 'approved' THEN
    UPDATE public.profiles
    SET roles = CASE
          WHEN 'owner' = ANY(coalesce(roles, ARRAY[]::text[]))
            THEN coalesce(roles, ARRAY[]::text[])
          ELSE array_append(coalesce(roles, ARRAY[]::text[]), 'owner')
        END,
        verified_at = now()
    WHERE id = request_row.user_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Host profile not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_verification_request(uuid, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_verification_request(uuid, text, text)
  TO authenticated;
