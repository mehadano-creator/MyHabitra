DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL
    OR to_regclass('public.properties') IS NULL
    OR to_regclass('public.rental_bookings') IS NULL
    OR to_regclass('public.conversations') IS NULL THEN
    RAISE EXCEPTION
      'Apply profile, property, messaging, and rental booking migrations first';
  END IF;
  IF to_regclass('public.property_occupancy_periods') IS NULL
    OR to_regclass('public.messages') IS NULL THEN
    RAISE EXCEPTION
      'Apply occupancy and messaging migrations before marketplace trust features';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.properties'::regclass
      AND attname = 'owner_id'
      AND attnum > 0
      AND NOT attisdropped
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.properties'::regclass
      AND attname = 'city'
      AND attnum > 0
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION
      'Apply the properties owner and location schema migrations first';
  END IF;
END;
$$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.properties'::regclass
      AND conname = 'properties_moderation_status_allowed'
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_moderation_status_allowed
      CHECK (moderation_status IN ('published', 'hidden', 'removed'))
      NOT VALID;
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_suspensions (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  suspended_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 1000),
  suspended_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_admins FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.user_suspensions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.platform_admins TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_suspensions TO service_role;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins AS admin
    WHERE admin.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_user_suspended()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_suspensions AS suspension
    WHERE suspension.user_id = (SELECT auth.uid())
  );
$function$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_user_suspended() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_user_suspended() TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    IF TG_OP = 'INSERT' AND NEW.verified_at IS NOT NULL THEN
      RAISE EXCEPTION 'Profile verification can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
      RAISE EXCEPTION 'Profile verification can only be changed by a platform administrator'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.protect_profile_verification()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS profiles_protect_verification
  ON public.profiles;
CREATE TRIGGER profiles_protect_verification
  BEFORE INSERT OR UPDATE OF verified_at ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_verification();

CREATE OR REPLACE FUNCTION public.protect_property_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  old_row jsonb;
  new_row jsonb;
BEGIN
  IF public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  new_row := to_jsonb(NEW);
  IF TG_OP = 'INSERT' THEN
    IF NEW.moderation_status IS DISTINCT FROM 'published'
      OR NEW.is_verified IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'Property moderation and verification are administrator-controlled'
        USING ERRCODE = '42501';
    END IF;
    IF new_row ? 'location_verified'
      AND coalesce((new_row ->> 'location_verified')::boolean, false) THEN
      RAISE EXCEPTION 'Only an administrator can verify a property location'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  old_row := to_jsonb(OLD);
  IF NEW.moderation_status IS DISTINCT FROM OLD.moderation_status
    OR NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    RAISE EXCEPTION 'Property moderation and verification are administrator-controlled'
      USING ERRCODE = '42501';
  END IF;

  IF new_row ? 'location_verified' THEN
    IF new_row ->> 'location_verified'
      IS DISTINCT FROM old_row ->> 'location_verified' THEN
      RAISE EXCEPTION 'Only an administrator can verify a property location'
        USING ERRCODE = '42501';
    END IF;
    IF coalesce((old_row ->> 'location_verified')::boolean, false)
      AND (
        new_row -> 'latitude' IS DISTINCT FROM old_row -> 'latitude'
        OR new_row -> 'longitude' IS DISTINCT FROM old_row -> 'longitude'
      ) THEN
      RAISE EXCEPTION 'A verified location cannot be changed by the property owner'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.protect_property_moderation()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS properties_protect_moderation
  ON public.properties;
CREATE TRIGGER properties_protect_moderation
  BEFORE INSERT OR UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_property_moderation();

DROP POLICY IF EXISTS myhabitra_properties_publication_guard
  ON public.properties;
CREATE POLICY myhabitra_properties_publication_guard
  ON public.properties
  AS RESTRICTIVE
  FOR SELECT
  TO anon, authenticated
  USING (
    moderation_status = 'published'
    OR owner_id = (SELECT auth.uid())
  );

CREATE OR REPLACE VIEW public.verified_profile_ids AS
SELECT profile.id
FROM public.profiles AS profile
WHERE profile.verified_at IS NOT NULL;
GRANT SELECT ON public.verified_profile_ids TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.property_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE
    REFERENCES public.rental_bookings (id) ON DELETE CASCADE,
  property_id text NOT NULL,
  reviewer_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  owner_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(btrim(comment)) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS property_reviews_property_created_idx
  ON public.property_reviews (property_id, created_at DESC)
  WHERE status = 'published';

ALTER TABLE public.property_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.property_reviews FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE VIEW public.property_review_summaries AS
SELECT
  review.property_id,
  round(avg(review.rating)::numeric, 1) AS average_rating,
  count(*)::integer AS review_count
FROM public.property_reviews AS review
JOIN public.properties AS property_row
  ON property_row.id::text = review.property_id
 AND property_row.moderation_status = 'published'
WHERE review.status = 'published'
GROUP BY review.property_id;
GRANT SELECT ON public.property_review_summaries TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_property_review(
  p_booking_id uuid,
  p_rating integer,
  p_comment text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking_row record;
  review_id uuid;
  clean_comment text := btrim(coalesce(p_comment, ''));
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'An active signed-in tenant is required to submit a review'
      USING ERRCODE = '42501';
  END IF;
  IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5
    OR char_length(clean_comment) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Enter a rating from 1 to 5 and a comment of up to 2000 characters'
      USING ERRCODE = '22023';
  END IF;

  SELECT booking.id, booking.property_id, booking.tenant_id, booking.status,
         property_row.owner_id
  INTO booking_row
  FROM public.rental_bookings AS booking
  JOIN public.properties AS property_row
    ON property_row.id = booking.property_id
  WHERE booking.id = p_booking_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only the tenant on a completed booking can review this property'
      USING ERRCODE = '42501';
  END IF;
  IF booking_row.tenant_id IS DISTINCT FROM auth.uid()
    OR booking_row.status IS DISTINCT FROM 'completed' THEN
    RAISE EXCEPTION 'Only the tenant on a completed booking can review this property'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.property_reviews (
    booking_id,
    property_id,
    reviewer_id,
    owner_id,
    rating,
    comment
  )
  VALUES (
    booking_row.id,
    booking_row.property_id::text,
    auth.uid(),
    booking_row.owner_id,
    p_rating,
    clean_comment
  )
  RETURNING id INTO review_id;
  RETURN review_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'This completed booking has already been reviewed'
      USING ERRCODE = '23505';
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_property_reviews(
  p_property_id text,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  id uuid,
  rating smallint,
  comment text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT review.id, review.rating, review.comment, review.created_at
  FROM public.property_reviews AS review
  JOIN public.properties AS property_row
    ON property_row.id::text = review.property_id
   AND property_row.moderation_status = 'published'
  WHERE review.property_id = p_property_id
    AND review.status = 'published'
  ORDER BY review.created_at DESC
  LIMIT greatest(1, least(coalesce(p_limit, 20), 50));
$function$;

CREATE OR REPLACE FUNCTION public.get_my_property_reviews()
RETURNS TABLE (
  booking_id uuid,
  property_id text,
  rating smallint,
  comment text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT review.booking_id, review.property_id, review.rating,
         review.comment, review.created_at
  FROM public.property_reviews AS review
  WHERE review.reviewer_id = (SELECT auth.uid());
$function$;

REVOKE ALL ON FUNCTION public.submit_property_review(uuid, integer, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_property_reviews(text, integer)
  FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_property_reviews()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_property_review(uuid, integer, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_property_reviews(text, integer)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_property_reviews()
  TO authenticated;

CREATE TABLE IF NOT EXISTS public.verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  verification_type text NOT NULL
    CHECK (verification_type IN ('identity', 'property')),
  property_id text,
  document_paths text[] NOT NULL
    CHECK (cardinality(document_paths) BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 1000),
  CONSTRAINT verification_request_subject_valid
    CHECK (
      (verification_type = 'identity' AND property_id IS NULL)
      OR (verification_type = 'property' AND property_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS verification_requests_one_pending_subject_idx
  ON public.verification_requests (
    user_id,
    verification_type,
    coalesce(property_id, '')
  )
  WHERE status = 'pending';

ALTER TABLE public.verification_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.verification_requests FROM PUBLIC, anon, authenticated;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'locahome-verification',
  'locahome-verification',
  false,
  20971520,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS locahome_verification_upload_own
  ON storage.objects;
CREATE POLICY locahome_verification_upload_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'locahome-verification'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] = 'verification'
    AND NOT public.is_user_suspended()
  );

DROP POLICY IF EXISTS locahome_verification_read_own_or_admin
  ON storage.objects;
CREATE POLICY locahome_verification_read_own_or_admin
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'locahome-verification'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_platform_admin()
    )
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
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'An active signed-in account is required'
      USING ERRCODE = '42501';
  END IF;
  IF p_verification_type IS NULL
    OR p_verification_type NOT IN ('identity', 'property')
    OR coalesce(cardinality(p_document_paths), 0) NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Choose a verification type and attach 1 to 5 documents'
      USING ERRCODE = '22023';
  END IF;
  IF (p_verification_type = 'identity' AND p_property_id IS NOT NULL)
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
    user_id,
    verification_type,
    property_id,
    document_paths
  )
  VALUES (
    auth.uid(),
    p_verification_type,
    p_property_id,
    p_document_paths
  )
  RETURNING id INTO request_id;

  RETURN request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_verification_requests()
RETURNS TABLE (
  id uuid,
  verification_type text,
  property_id text,
  status text,
  submitted_at timestamptz,
  reviewed_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT request.id,
         request.verification_type,
         request.property_id,
         request.status,
         request.submitted_at,
         request.reviewed_at
  FROM public.verification_requests AS request
  WHERE request.user_id = (SELECT auth.uid())
  ORDER BY request.submitted_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.submit_verification_request(text, text, text[])
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_verification_requests()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_verification_request(text, text, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_verification_requests()
  TO authenticated;

CREATE TABLE IF NOT EXISTS public.marketplace_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('property', 'account')),
  target_property_id text,
  target_user_id uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  target_key text NOT NULL,
  reason text NOT NULL
    CHECK (reason IN ('fraud', 'misleading', 'safety', 'harassment', 'other')),
  description text NOT NULL
    CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  review_note text CHECK (review_note IS NULL OR char_length(review_note) <= 1000),
  CONSTRAINT marketplace_report_target_valid
    CHECK (
      (target_type = 'property'
        AND target_property_id IS NOT NULL
        AND target_user_id IS NULL)
      OR (target_type = 'account'
        AND target_property_id IS NULL
        AND target_user_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_reports_one_open_target_idx
  ON public.marketplace_reports (reporter_id, target_key)
  WHERE status IN ('open', 'reviewing');
CREATE INDEX IF NOT EXISTS marketplace_reports_status_created_idx
  ON public.marketplace_reports (status, created_at DESC);

ALTER TABLE public.marketplace_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_reports FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_marketplace_report(
  p_target_type text,
  p_property_id text,
  p_target_user_id uuid,
  p_reason text,
  p_description text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  report_id uuid;
  report_target_key text;
  clean_description text := btrim(coalesce(p_description, ''));
BEGIN
  IF auth.uid() IS NULL OR public.is_user_suspended() THEN
    RAISE EXCEPTION 'An active signed-in account is required to submit a report'
      USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL
    OR p_reason NOT IN ('fraud', 'misleading', 'safety', 'harassment', 'other')
    OR char_length(clean_description) NOT BETWEEN 10 AND 2000 THEN
    RAISE EXCEPTION 'Choose a report reason and provide 10 to 2000 characters'
      USING ERRCODE = '22023';
  END IF;

  IF p_target_type = 'property'
    AND p_property_id IS NOT NULL
    AND p_target_user_id IS NULL
    AND EXISTS (
      SELECT 1
      FROM public.properties AS property_row
      WHERE property_row.id::text = p_property_id
        AND property_row.owner_id <> auth.uid()
    ) THEN
    report_target_key := 'property:' || p_property_id;
  ELSIF p_target_type = 'account'
    AND p_property_id IS NULL
    AND p_target_user_id IS NOT NULL
    AND p_target_user_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM auth.users AS target_user
      WHERE target_user.id = p_target_user_id
    ) THEN
    report_target_key := 'account:' || p_target_user_id::text;
  ELSE
    RAISE EXCEPTION 'The report target is invalid'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.marketplace_reports (
    reporter_id,
    target_type,
    target_property_id,
    target_user_id,
    target_key,
    reason,
    description
  )
  VALUES (
    auth.uid(),
    p_target_type,
    p_property_id,
    p_target_user_id,
    report_target_key,
    p_reason,
    clean_description
  )
  RETURNING id INTO report_id;
  RETURN report_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'You already have an open report for this target'
      USING ERRCODE = '23505';
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_marketplace_reports()
RETURNS TABLE (
  id uuid,
  target_type text,
  target_property_id text,
  target_user_id uuid,
  reason text,
  status text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT report.id,
         report.target_type,
         report.target_property_id,
         report.target_user_id,
         report.reason,
         report.status,
         report.created_at
  FROM public.marketplace_reports AS report
  WHERE report.reporter_id = (SELECT auth.uid())
  ORDER BY report.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.submit_marketplace_report(text, text, uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_marketplace_reports()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_marketplace_report(text, text, uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_marketplace_reports()
  TO authenticated;

CREATE TABLE IF NOT EXISTS public.rental_booking_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL
    REFERENCES public.rental_bookings (id) ON DELETE CASCADE,
  previous_status text,
  new_status text NOT NULL
    CHECK (new_status IN ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
  change_note text CHECK (change_note IS NULL OR char_length(change_note) <= 1000),
  changed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rental_booking_status_history
  ADD COLUMN IF NOT EXISTS change_note text;

CREATE INDEX IF NOT EXISTS rental_booking_status_history_booking_idx
  ON public.rental_booking_status_history (booking_id, changed_at);
ALTER TABLE public.rental_booking_status_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rental_booking_status_history
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rental_booking_status_history TO authenticated;

DROP POLICY IF EXISTS rental_booking_status_history_participants
  ON public.rental_booking_status_history;
CREATE POLICY rental_booking_status_history_participants
  ON public.rental_booking_status_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.rental_bookings AS booking
      LEFT JOIN public.properties AS property_row
        ON property_row.id = booking.property_id
      WHERE booking.id = rental_booking_status_history.booking_id
        AND (
          booking.tenant_id = auth.uid()
          OR property_row.owner_id = auth.uid()
        )
    )
  );

CREATE OR REPLACE FUNCTION public.record_rental_booking_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.rental_booking_status_history (
      booking_id,
      previous_status,
      new_status,
      changed_by,
      changed_at
    )
    VALUES (
      NEW.id,
      NULL,
      NEW.status,
      auth.uid(),
      NEW.created_at
    );
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.rental_booking_status_history (
      booking_id,
      previous_status,
      new_status,
      changed_by
    )
    VALUES (
      NEW.id,
      OLD.status,
      NEW.status,
      auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_rental_booking_status()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS rental_bookings_record_status_history
  ON public.rental_bookings;
CREATE TRIGGER rental_bookings_record_status_history
  AFTER INSERT OR UPDATE OF status ON public.rental_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.record_rental_booking_status();

CREATE TABLE IF NOT EXISTS public.marketplace_email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL
    CHECK (event_type IN (
      'booking_request',
      'booking_accepted',
      'booking_rejected',
      'booking_cancelled',
      'booking_completed',
      'verification_approved',
      'verification_rejected',
      'account_suspended',
      'account_reactivated'
    )),
  recipient_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  booking_id uuid REFERENCES public.rental_bookings (id) ON DELETE CASCADE,
  verification_request_id uuid
    REFERENCES public.verification_requests (id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_email_outbox_subject_valid
    CHECK (
      (booking_id IS NOT NULL AND verification_request_id IS NULL)
      OR (booking_id IS NULL AND verification_request_id IS NOT NULL)
      OR (
        booking_id IS NULL
        AND verification_request_id IS NULL
        AND event_type IN ('account_suspended', 'account_reactivated')
      )
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS marketplace_email_outbox_booking_once_idx
  ON public.marketplace_email_outbox (booking_id, event_type)
  WHERE booking_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_email_outbox_verification_once_idx
  ON public.marketplace_email_outbox (verification_request_id, event_type)
  WHERE verification_request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS marketplace_email_outbox_pending_idx
  ON public.marketplace_email_outbox (available_at, created_at)
  WHERE status IN ('pending', 'processing');
ALTER TABLE public.marketplace_email_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_email_outbox
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.marketplace_email_outbox
  TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_booking_transactional_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  property_owner_id uuid;
  recipient_id uuid;
  event_name text;
  actor_id uuid;
  event_payload jsonb;
BEGIN
  SELECT property_row.owner_id,
         jsonb_build_object('title', property_row.title)
  INTO property_owner_id, event_payload
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id;

  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    event_name := 'booking_request';
    recipient_id := property_owner_id;
    actor_id := NEW.tenant_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    CASE NEW.status
      WHEN 'accepted' THEN
        event_name := 'booking_accepted';
        recipient_id := NEW.tenant_id;
        actor_id := property_owner_id;
      WHEN 'rejected' THEN
        event_name := 'booking_rejected';
        recipient_id := NEW.tenant_id;
        actor_id := property_owner_id;
      WHEN 'cancelled' THEN
        event_name := 'booking_cancelled';
        IF OLD.status = 'pending' AND auth.uid() = NEW.tenant_id THEN
          recipient_id := property_owner_id;
          actor_id := NEW.tenant_id;
        ELSE
          recipient_id := NEW.tenant_id;
          actor_id := property_owner_id;
        END IF;
      WHEN 'completed' THEN
        event_name := 'booking_completed';
        recipient_id := NEW.tenant_id;
        actor_id := property_owner_id;
      ELSE
        RETURN NEW;
    END CASE;
  ELSE
    RETURN NEW;
  END IF;

  IF recipient_id IS NOT NULL AND actor_id IS NOT NULL
    AND recipient_id <> actor_id THEN
    INSERT INTO public.marketplace_email_outbox (
      event_type,
      recipient_user_id,
      booking_id,
      payload
    )
    VALUES (
      event_name,
      recipient_id,
      NEW.id,
      jsonb_build_object(
        'property_title', coalesce(event_payload ->> 'title', ''),
        'check_in', NEW.check_in,
        'check_out', NEW.check_out,
        'total_price', NEW.total_price,
        'currency', NEW.currency,
        'rental_period', NEW.rental_period
      )
    )
    ON CONFLICT (booking_id, event_type)
      WHERE booking_id IS NOT NULL
    DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enqueue_booking_transactional_email()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS rental_bookings_enqueue_transactional_email
  ON public.rental_bookings;
CREATE TRIGGER rental_bookings_enqueue_transactional_email
  AFTER INSERT OR UPDATE OF status ON public.rental_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_booking_transactional_email();

CREATE OR REPLACE FUNCTION public.enqueue_verification_transactional_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
    AND NEW.status IN ('approved', 'rejected') THEN
    INSERT INTO public.marketplace_email_outbox (
      event_type,
      recipient_user_id,
      verification_request_id,
      payload
    )
    VALUES (
      'verification_' || NEW.status,
      NEW.user_id,
      NEW.id,
      jsonb_build_object(
        'verification_type', NEW.verification_type,
        'property_id', NEW.property_id
      )
    )
    ON CONFLICT (verification_request_id, event_type)
      WHERE verification_request_id IS NOT NULL
    DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enqueue_verification_transactional_email()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS verification_requests_enqueue_transactional_email
  ON public.verification_requests;
CREATE TRIGGER verification_requests_enqueue_transactional_email
  AFTER UPDATE OF status ON public.verification_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_verification_transactional_email();

CREATE OR REPLACE FUNCTION public.enqueue_account_suspension_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.marketplace_email_outbox (
      event_type,
      recipient_user_id,
      payload
    )
    VALUES ('account_suspended', NEW.user_id, '{}'::jsonb);
    RETURN NEW;
  ELSE
    INSERT INTO public.marketplace_email_outbox (
      event_type,
      recipient_user_id,
      payload
    )
    VALUES ('account_reactivated', OLD.user_id, '{}'::jsonb);
    RETURN OLD;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.enqueue_account_suspension_email()
  FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS user_suspensions_enqueue_transactional_email
  ON public.user_suspensions;
CREATE TRIGGER user_suspensions_enqueue_transactional_email
  AFTER INSERT OR DELETE ON public.user_suspensions
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_account_suspension_email();

CREATE OR REPLACE FUNCTION public.claim_marketplace_email_batch(p_limit integer DEFAULT 25)
RETURNS TABLE (
  id uuid,
  event_type text,
  recipient_user_id uuid,
  payload jsonb,
  attempts integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only the server email dispatcher can claim email events'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH eligible AS (
    SELECT outbox.id
    FROM public.marketplace_email_outbox AS outbox
    WHERE (
      outbox.status = 'pending'
      AND outbox.available_at <= now()
    ) OR (
      outbox.status = 'processing'
      AND outbox.claimed_at < now() - interval '10 minutes'
    )
    ORDER BY outbox.available_at, outbox.created_at
    FOR UPDATE SKIP LOCKED
    LIMIT greatest(1, least(coalesce(p_limit, 25), 100))
  )
  UPDATE public.marketplace_email_outbox AS outbox
  SET status = 'processing',
      attempts = outbox.attempts + 1,
      claimed_at = now()
  FROM eligible
  WHERE outbox.id = eligible.id
  RETURNING outbox.id, outbox.event_type, outbox.recipient_user_id,
            outbox.payload, outbox.attempts;
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_marketplace_email(
  p_id uuid,
  p_succeeded boolean,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  attempt_count integer;
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Only the server email dispatcher can update email events'
      USING ERRCODE = '42501';
  END IF;

  SELECT outbox.attempts
  INTO attempt_count
  FROM public.marketplace_email_outbox AS outbox
  WHERE outbox.id = p_id
    AND outbox.status = 'processing'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The email event is not currently being processed'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_succeeded THEN
    UPDATE public.marketplace_email_outbox
    SET status = 'sent',
        sent_at = now(),
        claimed_at = NULL,
        last_error = NULL
    WHERE id = p_id;
  ELSE
    UPDATE public.marketplace_email_outbox
    SET status = CASE WHEN attempt_count >= 6 THEN 'failed' ELSE 'pending' END,
        available_at = now() + make_interval(
          secs => least(3600, 60 * power(2, attempt_count)::integer)
        ),
        claimed_at = NULL,
        last_error = left(coalesce(p_error, 'Email delivery failed'), 1000)
    WHERE id = p_id;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_marketplace_email_batch(integer)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_marketplace_email(uuid, boolean, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_marketplace_email_batch(integer)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_marketplace_email(uuid, boolean, text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  roles text[],
  created_at timestamptz,
  verified_at timestamptz,
  suspended_at timestamptz,
  suspension_reason text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT auth_user.id,
         auth_user.email::text,
         profile.full_name,
         profile.roles,
         auth_user.created_at,
         profile.verified_at,
         suspension.suspended_at,
         suspension.reason
  FROM auth.users AS auth_user
  LEFT JOIN public.profiles AS profile ON profile.id = auth_user.id
  LEFT JOIN public.user_suspensions AS suspension
    ON suspension.user_id = auth_user.id
  ORDER BY auth_user.created_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_properties()
RETURNS TABLE (
  property_id text,
  title text,
  city text,
  owner_id uuid,
  owner_name text,
  moderation_status text,
  is_verified boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT property_row.id::text,
         property_row.title::text,
         property_row.city::text,
         property_row.owner_id,
         profile.full_name,
         property_row.moderation_status,
         property_row.is_verified
  FROM public.properties AS property_row
  LEFT JOIN public.profiles AS profile ON profile.id = property_row.owner_id
  ORDER BY property_row.id::text DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_reports()
RETURNS TABLE (
  id uuid,
  reporter_id uuid,
  reporter_email text,
  target_type text,
  target_property_id text,
  target_user_id uuid,
  reason text,
  description text,
  status text,
  created_at timestamptz,
  review_note text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT report.id,
         report.reporter_id,
         reporter.email::text,
         report.target_type,
         report.target_property_id,
         report.target_user_id,
         report.reason,
         report.description,
         report.status,
         report.created_at,
         report.review_note
  FROM public.marketplace_reports AS report
  LEFT JOIN auth.users AS reporter ON reporter.id = report.reporter_id
  ORDER BY
    CASE report.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END,
    report.created_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_verification_requests()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  user_email text,
  verification_type text,
  property_id text,
  document_paths text[],
  status text,
  submitted_at timestamptz,
  review_note text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT request.id,
         request.user_id,
         auth_user.email::text,
         request.verification_type,
         request.property_id,
         request.document_paths,
         request.status,
         request.submitted_at,
         request.review_note
  FROM public.verification_requests AS request
  LEFT JOIN auth.users AS auth_user ON auth_user.id = request.user_id
  ORDER BY
    CASE request.status WHEN 'pending' THEN 0 ELSE 1 END,
    request.submitted_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_bookings()
RETURNS TABLE (
  booking_id uuid,
  property_id text,
  property_title text,
  tenant_id uuid,
  tenant_email text,
  owner_id uuid,
  owner_email text,
  status text,
  check_in date,
  check_out date,
  total_price numeric,
  currency text,
  created_at timestamptz,
  last_status_note text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT booking.id,
         booking.property_id::text,
         property_row.title::text,
         booking.tenant_id,
         tenant.email::text,
         property_row.owner_id,
         owner.email::text,
         booking.status,
         booking.check_in,
         booking.check_out,
         booking.total_price,
         booking.currency,
         booking.created_at,
         latest_status.change_note
  FROM public.rental_bookings AS booking
  JOIN public.properties AS property_row ON property_row.id = booking.property_id
  LEFT JOIN auth.users AS tenant ON tenant.id = booking.tenant_id
  LEFT JOIN auth.users AS owner ON owner.id = property_row.owner_id
  LEFT JOIN LATERAL (
    SELECT history.change_note
    FROM public.rental_booking_status_history AS history
    WHERE history.booking_id = booking.id
    ORDER BY history.changed_at DESC
    LIMIT 1
  ) AS latest_status ON true
  ORDER BY booking.created_at DESC
  LIMIT 500;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_manage_rental_booking(
  p_booking_id uuid,
  p_action text,
  p_reason text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  booking_row public.rental_bookings%ROWTYPE;
  next_status text;
  clean_reason text := btrim(coalesce(p_reason, ''));
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('reject', 'cancel', 'complete')
    OR char_length(clean_reason) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'Choose a supported action and provide a 10 to 1000 character reason'
      USING ERRCODE = '22023';
  END IF;

  SELECT booking.*
  INTO booking_row
  FROM public.rental_bookings AS booking
  WHERE booking.id = p_booking_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found' USING ERRCODE = 'P0002';
  END IF;

  CASE p_action
    WHEN 'reject' THEN
      IF booking_row.status <> 'pending' THEN
        RAISE EXCEPTION 'Only pending requests can be rejected by an administrator'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'rejected';
    WHEN 'cancel' THEN
      IF booking_row.status <> 'accepted' THEN
        RAISE EXCEPTION 'Only accepted bookings can be cancelled by an administrator'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'cancelled';
    WHEN 'complete' THEN
      IF booking_row.status <> 'accepted'
        OR booking_row.check_out > CURRENT_DATE THEN
        RAISE EXCEPTION 'Only an accepted booking after check-out can be completed'
          USING ERRCODE = 'P0001';
      END IF;
      next_status := 'completed';
  END CASE;

  UPDATE public.rental_bookings
  SET status = next_status,
      updated_at = now()
  WHERE id = p_booking_id;

  UPDATE public.rental_booking_status_history AS history
  SET change_note = clean_reason
  WHERE history.id = (
    SELECT latest_history.id
    FROM public.rental_booking_status_history AS latest_history
    WHERE latest_history.booking_id = p_booking_id
      AND latest_history.new_status = next_status
      AND latest_history.changed_by = auth.uid()
    ORDER BY latest_history.changed_at DESC
    LIMIT 1
  );
  RETURN next_status;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_property_moderation(
  p_property_id text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('published', 'hidden', 'removed') THEN
    RAISE EXCEPTION 'Unsupported moderation status' USING ERRCODE = '22023';
  END IF;
  UPDATE public.properties
  SET moderation_status = p_status
  WHERE id::text = p_property_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Property not found' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_marketplace_report(
  p_report_id uuid,
  p_status text,
  p_review_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL
    OR p_status NOT IN ('open', 'reviewing', 'resolved', 'dismissed')
    OR char_length(coalesce(p_review_note, '')) > 1000 THEN
    RAISE EXCEPTION 'Unsupported report status or note' USING ERRCODE = '22023';
  END IF;
  UPDATE public.marketplace_reports
  SET status = p_status,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      review_note = nullif(btrim(p_review_note), '')
  WHERE id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found' USING ERRCODE = 'P0002';
  END IF;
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
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only a pending verification request can be reviewed'
      USING ERRCODE = 'P0001';
  END IF;
  IF request_row.status <> 'pending' THEN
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
    SET verified_at = CASE WHEN p_status = 'approved' THEN now() ELSE NULL END
    WHERE id = request_row.user_id;
  ELSE
    UPDATE public.properties
    SET is_verified = (p_status = 'approved')
    WHERE id::text = request_row.property_id
      AND owner_id = request_row.user_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspension(
  p_user_id uuid,
  p_suspended boolean,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
  END IF;
  IF p_suspended IS NULL THEN
    RAISE EXCEPTION 'Choose whether the account should be suspended'
      USING ERRCODE = '22023';
  END IF;
  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'An administrator cannot suspend their own account'
      USING ERRCODE = '22023';
  END IF;

  IF p_suspended THEN
    IF char_length(btrim(coalesce(p_reason, ''))) NOT BETWEEN 1 AND 1000 THEN
      RAISE EXCEPTION 'Enter a suspension reason'
        USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.user_suspensions (user_id, suspended_by, reason)
    VALUES (p_user_id, auth.uid(), btrim(p_reason))
    ON CONFLICT (user_id) DO UPDATE
      SET suspended_by = EXCLUDED.suspended_by,
          reason = EXCLUDED.reason,
          suspended_at = now();
  ELSE
    DELETE FROM public.user_suspensions
    WHERE user_id = p_user_id;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_properties() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_reports() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_verification_requests() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_bookings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_manage_rental_booking(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_property_moderation(text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_marketplace_report(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_review_verification_request(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_suspension(uuid, boolean, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_properties() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_reports() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_verification_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_bookings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_manage_rental_booking(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_property_moderation(text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_marketplace_report(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_verification_request(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_suspension(uuid, boolean, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_suspended_user_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL
    AND NOT public.is_platform_admin()
    AND public.is_user_suspended() THEN
    RAISE EXCEPTION 'This account is suspended from marketplace actions'
      USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.reject_suspended_user_write()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_reject_suspended_write ON public.profiles;
CREATE TRIGGER profiles_reject_suspended_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();

DROP TRIGGER IF EXISTS properties_reject_suspended_write ON public.properties;
CREATE TRIGGER properties_reject_suspended_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();

DROP TRIGGER IF EXISTS conversations_reject_suspended_insert ON public.conversations;
CREATE TRIGGER conversations_reject_suspended_insert
  BEFORE INSERT ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();

DROP TRIGGER IF EXISTS messages_reject_suspended_insert ON public.messages;
CREATE TRIGGER messages_reject_suspended_insert
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();

DROP TRIGGER IF EXISTS bookings_reject_suspended_write ON public.rental_bookings;
CREATE TRIGGER bookings_reject_suspended_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();

DROP TRIGGER IF EXISTS occupancy_reject_suspended_write
  ON public.property_occupancy_periods;
CREATE TRIGGER occupancy_reject_suspended_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.property_occupancy_periods
  FOR EACH ROW EXECUTE FUNCTION public.reject_suspended_user_write();
