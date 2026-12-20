-- ============================================================================
-- MIGRATION 3: HOTEL RLS POLICIES & SECURITY HARDENING
-- File: 20261219000200_hotel_rls_policies.sql
-- ============================================================================
-- Purpose: Comprehensive RLS policies, ownership verification, admin controls
-- LocaHome Requirements: Secure ownership, prevent privilege escalation
-- ============================================================================

BEGIN;

-- ============================================================================
-- FUNCTION: get_hotel_id_from_booking
-- Purpose: Extract hotel_id from booking (used in RLS policies)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_hotel_id_from_booking(booking_id UUID)
RETURNS UUID AS $$
  SELECT hotel_id FROM public.hotel_bookings WHERE id = booking_id;
$$ LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: is_hotel_owner
-- Purpose: Verify if current user is owner of specific hotel
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_hotel_owner(hotel_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: is_hotel_booking_guest
-- Purpose: Verify if current user is guest of specific booking
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_hotel_booking_guest(booking_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.hotel_bookings 
    WHERE id = booking_id 
    AND guest_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: is_hotel_booking_owner
-- Purpose: Verify if current user owns the hotel for a specific booking
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_hotel_booking_owner(booking_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.hotel_bookings hb
    JOIN public.hotels h ON h.id = hb.hotel_id
    WHERE hb.id = booking_id 
    AND h.owner_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- TRIGGER: Prevent changing hotel owner after creation
-- ============================================================================
CREATE OR REPLACE FUNCTION public.prevent_hotel_owner_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.owner_id IS NOT NULL AND OLD.owner_id != NEW.owner_id THEN
    RAISE EXCEPTION 'Hotel owner cannot be changed after creation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_hotel_owner_change
BEFORE UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.prevent_hotel_owner_change();

-- ============================================================================
-- TRIGGER: Prevent changing room_management_mode after first booking
-- ============================================================================
CREATE OR REPLACE FUNCTION public.lock_room_management_mode_after_booking()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.hotel_bookings WHERE hotel_id = NEW.id LIMIT 1) THEN
    NEW.mode_locked = TRUE;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_lock_mode_after_booking
BEFORE UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.lock_room_management_mode_after_booking();

-- ============================================================================
-- TRIGGER: Prevent mode change if already locked
-- ============================================================================
CREATE OR REPLACE FUNCTION public.prevent_mode_change_when_locked()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.mode_locked = TRUE AND OLD.room_management_mode != NEW.room_management_mode THEN
    RAISE EXCEPTION 'Cannot change room management mode after first booking is created';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_mode_change_when_locked
BEFORE UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.prevent_mode_change_when_locked();

-- ============================================================================
-- TRIGGER: Prevent privilege escalation - hotel owner cannot edit verification
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_hotel_verification()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.verification_status IS NOT NULL THEN
    -- Only Super Admin can change verification status
    IF NOT public.is_platform_admin() THEN
      IF OLD.verification_status != NEW.verification_status THEN
        RAISE EXCEPTION 'Only platform admins can change verification status';
      END IF;
      IF OLD.verified_by_admin_id IS NOT NULL AND NEW.verified_by_admin_id IS NOT NULL AND OLD.verified_by_admin_id != NEW.verified_by_admin_id THEN
        RAISE EXCEPTION 'Only platform admins can assign verifier';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_protect_hotel_verification
BEFORE UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.protect_hotel_verification();

-- ============================================================================
-- TRIGGER: Prevent Super Admin privilege escalation on booking operations
-- Purpose: Hotel owners cannot perform admin-level operations
-- ============================================================================
CREATE OR REPLACE FUNCTION public.prevent_booking_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  -- Hotel owner can only modify their own bookings
  IF NOT public.is_platform_admin() THEN
    IF NOT public.is_hotel_booking_owner(NEW.id) THEN
      RAISE EXCEPTION 'Hotel owners can only modify bookings for their own hotels';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Note: This trigger is applied in migration 4 (booking functions)
-- because direct updates to hotel_bookings are blocked by RLS

-- ============================================================================
-- FUNCTION: verify_hotel_ownership_or_admin
-- Purpose: Central ownership verification function (used in RPC functions)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_hotel_ownership_or_admin(hotel_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF public.is_platform_admin() THEN
    RETURN TRUE;
  END IF;
  
  IF public.is_hotel_owner(hotel_id) THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: verify_booking_access
-- Purpose: Check if user can access a specific booking
-- Three roles: guest, hotel_owner, platform_admin
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_booking_access(booking_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  -- Guest can access their own booking
  IF public.is_hotel_booking_guest(booking_id) THEN
    RETURN TRUE;
  END IF;
  
  -- Hotel owner can access bookings for their hotels
  IF public.is_hotel_booking_owner(booking_id) THEN
    RETURN TRUE;
  END IF;
  
  -- Super Admin can access any booking
  IF public.is_platform_admin() THEN
    RETURN TRUE;
  END IF;
  
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: get_min_available_rooms_for_dates_and_type
-- Purpose: Atomically fetch minimum available rooms for a date range
-- Used for inventory re-validation at request acceptance
-- For room_types mode only
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_min_available_rooms_for_dates_and_type(
  p_room_type_id UUID,
  p_check_in DATE,
  p_check_out DATE
)
RETURNS INT AS $$
DECLARE
  v_min_available INT;
  v_total_rooms INT;
BEGIN
  -- Get total rooms of this type
  SELECT total_rooms INTO v_total_rooms FROM public.hotel_room_types WHERE id = p_room_type_id;
  
  IF v_total_rooms IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Calculate minimum available across all dates in range
  -- This is the minimum available_count for any date between check_in and check_out
  SELECT COALESCE(MIN(available_count), v_total_rooms) INTO v_min_available
  FROM public.hotel_inventory
  WHERE room_type_id = p_room_type_id
  AND date >= p_check_in
  AND date < p_check_out;
  
  RETURN COALESCE(v_min_available, v_total_rooms);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: get_overlapping_accepted_bookings_for_individual_room
-- Purpose: Check if individual room has overlapping ACCEPTED bookings
-- Used to validate instant booking requests
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_overlapping_accepted_bookings_for_individual_room(
  p_room_id UUID,
  p_check_in DATE,
  p_check_out DATE
)
RETURNS TABLE(booking_id UUID, check_in DATE, check_out DATE) AS $$
BEGIN
  RETURN QUERY
  SELECT hb.id, hb.check_in, hb.check_out
  FROM public.hotel_bookings hb
  JOIN public.hotel_booking_rooms hbr ON hbr.booking_id = hb.id
  WHERE hbr.hotel_room_id = p_room_id
  AND hb.status = 'accepted'
  AND hb.check_in < p_check_out
  AND hb.check_out > p_check_in;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- ENHANCED RLS: Prevent conversations with unverified hotels
-- ============================================================================
CREATE POLICY conversations_insert_verified_hotel
ON public.conversations FOR INSERT
WITH CHECK (
  hotel_id IS NULL
  OR (
    hotel_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.hotels 
      WHERE id = hotel_id 
      AND verification_status = 'verified'
    )
  )
);

-- ============================================================================
-- ENHANCED RLS: Notifications - Prevent access to unrelated notifications
-- ============================================================================
CREATE POLICY notifications_select_own_hotel
ON public.notifications FOR SELECT
USING (
  -- Existing rules for conversations/bookings still apply
  -- Add: Can see notifications for conversations linked to their hotel
  hotel_booking_id IS NULL
  OR (
    hotel_booking_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.hotel_bookings hb
      WHERE hb.id = hotel_booking_id
      AND (
        hb.guest_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.hotels 
          WHERE id = hb.hotel_id 
          AND owner_id = auth.uid()
        )
        OR public.is_platform_admin()
      )
    )
  )
);

-- ============================================================================
-- SECURITY: Audit trail for sensitive operations
-- TABLE: audit_hotel_operations
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.audit_hotel_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Operation details
  operation TEXT NOT NULL,  -- 'instant_booking', 'request_creation', 'acceptance', etc.
  performed_by_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  performed_by_role TEXT,  -- 'guest', 'hotel_owner', 'platform_admin'
  
  -- Related entities
  hotel_id UUID REFERENCES public.hotels(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.hotel_bookings(id) ON DELETE SET NULL,
  
  -- Details
  details JSONB DEFAULT '{}'::JSONB,
  success BOOLEAN NOT NULL DEFAULT TRUE,
  error_message TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_hotel_operations_booking_id ON public.audit_hotel_operations(booking_id);
CREATE INDEX idx_audit_hotel_operations_hotel_id ON public.audit_hotel_operations(hotel_id);
CREATE INDEX idx_audit_hotel_operations_performed_by ON public.audit_hotel_operations(performed_by_id);
CREATE INDEX idx_audit_hotel_operations_operation ON public.audit_hotel_operations(operation);

-- ============================================================================
-- FUNCTION: log_audit_operation
-- Purpose: Log sensitive operations for security audit trail
-- ============================================================================
CREATE OR REPLACE FUNCTION public.log_audit_operation(
  p_operation TEXT,
  p_hotel_id UUID DEFAULT NULL,
  p_booking_id UUID DEFAULT NULL,
  p_details JSONB DEFAULT '{}'::JSONB,
  p_success BOOLEAN DEFAULT TRUE,
  p_error_message TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_audit_id UUID;
  v_role TEXT;
BEGIN
  -- Determine user role
  v_role := CASE
    WHEN public.is_platform_admin() THEN 'platform_admin'
    WHEN p_hotel_id IS NOT NULL AND public.is_hotel_owner(p_hotel_id) THEN 'hotel_owner'
    ELSE 'guest'
  END;
  
  INSERT INTO public.audit_hotel_operations (
    operation,
    performed_by_id,
    performed_by_role,
    hotel_id,
    booking_id,
    details,
    success,
    error_message
  ) VALUES (
    p_operation,
    auth.uid(),
    v_role,
    p_hotel_id,
    p_booking_id,
    p_details,
    p_success,
    p_error_message
  ) RETURNING id INTO v_audit_id;
  
  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMIT;
