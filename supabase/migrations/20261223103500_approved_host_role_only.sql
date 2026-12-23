CREATE OR REPLACE FUNCTION public.protect_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    IF TG_OP = 'INSERT'
      AND (
        NEW.verified_at IS NOT NULL
        OR NEW.identity_verified_at IS NOT NULL
      ) THEN
      RAISE EXCEPTION 'Profile verification can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE'
      AND (
        NEW.verified_at IS DISTINCT FROM OLD.verified_at
        OR NEW.identity_verified_at IS DISTINCT FROM OLD.identity_verified_at
        OR (
          OLD.verified_at IS NOT NULL
          AND NEW.roles IS DISTINCT FROM OLD.roles
        )
      ) THEN
      RAISE EXCEPTION 'Approved host status and role can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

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
    SET roles = ARRAY['owner']::text[],
        verified_at = now()
    WHERE id = request_row.user_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Host profile not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;
END;
$function$;
