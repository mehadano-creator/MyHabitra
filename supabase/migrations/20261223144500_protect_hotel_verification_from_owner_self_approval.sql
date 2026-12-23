CREATE OR REPLACE FUNCTION public.protect_hotel_verification_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  -- Trusted server-side/service-role writes may proceed; authenticated owners may not self-verify.
  IF auth.uid() IS NULL OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'pending';
    NEW.verified_by_admin_id := NULL;
    NEW.verified_at := NULL;
    RETURN NEW;
  END IF;

  NEW.verification_status := OLD.verification_status;
  NEW.verified_by_admin_id := OLD.verified_by_admin_id;
  NEW.verified_at := OLD.verified_at;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS protect_hotel_verification_fields ON public.hotels;
CREATE TRIGGER protect_hotel_verification_fields
BEFORE INSERT OR UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.protect_hotel_verification_fields();
