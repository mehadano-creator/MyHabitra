ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS identity_verified_at timestamptz;

CREATE OR REPLACE FUNCTION public.guard_verified_renter_booking()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE renter_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'rental_bookings' THEN
    renter_id := NEW.tenant_id;
  ELSIF TG_TABLE_NAME = 'hotel_bookings' THEN
    renter_id := NEW.guest_id;
  ELSE
    RAISE EXCEPTION 'Unsupported booking table';
  END IF;
  IF renter_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles AS profile_row
    WHERE profile_row.id = renter_id
      AND profile_row.identity_verified_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'identity_verification_required' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS require_verified_identity_for_rental_booking ON public.rental_bookings;
CREATE TRIGGER require_verified_identity_for_rental_booking
BEFORE INSERT ON public.rental_bookings
FOR EACH ROW EXECUTE FUNCTION public.guard_verified_renter_booking();

DROP TRIGGER IF EXISTS require_verified_identity_for_hotel_booking ON public.hotel_bookings;
CREATE TRIGGER require_verified_identity_for_hotel_booking
BEFORE INSERT ON public.hotel_bookings
FOR EACH ROW EXECUTE FUNCTION public.guard_verified_renter_booking();

CREATE OR REPLACE FUNCTION public.admin_review_verification_request(
  p_request_id uuid, p_status text, p_review_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE request_row public.verification_requests%ROWTYPE;
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('approved', 'rejected')
    OR char_length(coalesce(p_review_note, '')) > 1000 THEN
    RAISE EXCEPTION 'Unsupported verification decision or note' USING ERRCODE = '22023';
  END IF;
  SELECT request.* INTO request_row
  FROM public.verification_requests AS request
  WHERE request.id = p_request_id FOR UPDATE;
  IF NOT FOUND OR request_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Only a pending verification request can be reviewed' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.verification_requests
  SET status = p_status, reviewed_at = now(), reviewed_by = auth.uid(),
      review_note = nullif(btrim(p_review_note), '')
  WHERE id = p_request_id;
  IF request_row.verification_type = 'identity' THEN
    UPDATE public.profiles
    SET identity_verified_at = CASE WHEN p_status = 'approved' THEN now() ELSE NULL END
    WHERE id = request_row.user_id;
  ELSIF request_row.verification_type = 'property' THEN
    UPDATE public.properties
    SET is_verified = (p_status = 'approved')
    WHERE id::text = request_row.property_id AND owner_id = request_row.user_id;
  ELSIF request_row.verification_type = 'host' AND p_status = 'approved' THEN
    UPDATE public.profiles
    SET roles = CASE
      WHEN 'owner' = ANY(coalesce(roles, ARRAY[]::text[])) THEN coalesce(roles, ARRAY[]::text[])
      ELSE array_append(coalesce(roles, ARRAY[]::text[]), 'owner')
    END, verified_at = now()
    WHERE id = request_row.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Host profile not found' USING ERRCODE = 'P0002'; END IF;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_verified_renter_booking() FROM PUBLIC, anon, authenticated;
