-- ============================================================================
-- MIGRATION 5: HOTEL BOOKING TRIGGERS & NOTIFICATIONS
-- File: 20261219000400_hotel_booking_triggers.sql
-- ============================================================================
-- Purpose: Automated triggers for expiration, notifications, inventory updates
-- LocaHome Requirements: Automatic 48-hour request expiration, audit trail
-- ============================================================================

BEGIN;

-- ============================================================================
-- TRIGGER: Auto-lock room management mode after first booking
-- ============================================================================
CREATE OR REPLACE FUNCTION public.lock_hotel_mode_on_first_booking()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'accepted' THEN
    UPDATE public.hotels
    SET mode_locked = TRUE,
        updated_at = NOW()
    WHERE id = NEW.hotel_id
    AND mode_locked = FALSE;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_lock_hotel_mode_on_first_booking
AFTER INSERT ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.lock_hotel_mode_on_first_booking();

-- ============================================================================
-- TRIGGER: Create conversation when booking is accepted (optional)
-- Purpose: Enable messaging between guest and hotel owner
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_conversation_on_booking_accepted()
RETURNS TRIGGER AS $$
DECLARE
  v_hotel_owner_id UUID;
  v_existing_conversation UUID;
BEGIN
  IF NEW.status = 'accepted' AND OLD.status != 'accepted' THEN
    -- Get hotel owner
    SELECT owner_id INTO v_hotel_owner_id FROM public.hotels WHERE id = NEW.hotel_id;
    
    -- Check if conversation already exists
    SELECT id INTO v_existing_conversation
    FROM public.conversations
    WHERE hotel_id = NEW.hotel_id
    AND (
      (participant_one_id = NEW.guest_id AND participant_two_id = v_hotel_owner_id)
      OR (participant_one_id = v_hotel_owner_id AND participant_two_id = NEW.guest_id)
    );
    
    -- Create conversation if it doesn't exist
    IF v_existing_conversation IS NULL THEN
      INSERT INTO public.conversations (
        hotel_id,
        participant_one_id,
        participant_two_id
      ) VALUES (
        NEW.hotel_id,
        NEW.guest_id,
        v_hotel_owner_id
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_conversation_on_booking_accepted
AFTER UPDATE ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.create_conversation_on_booking_accepted();

-- ============================================================================
-- TRIGGER: Create notification on booking status change
-- Purpose: Automatically notify relevant parties of status changes
-- ============================================================================
CREATE OR REPLACE FUNCTION public.notify_on_booking_status_change()
RETURNS TRIGGER AS $$
DECLARE
  v_notification_type TEXT;
  v_notify_user_id UUID;
BEGIN
  -- Determine notification type and recipient
  IF NEW.status = 'accepted' AND OLD.status = 'pending' THEN
    v_notification_type := 'hotel_booking_accepted';
    v_notify_user_id := NEW.guest_id;
  ELSIF NEW.status = 'rejected' AND OLD.status = 'pending' THEN
    v_notification_type := 'hotel_booking_rejected';
    v_notify_user_id := NEW.guest_id;
  ELSIF NEW.status = 'expired' THEN
    v_notification_type := 'hotel_booking_expired';
    v_notify_user_id := NEW.guest_id;
  ELSIF NEW.status = 'cancelled' THEN
    -- Notify the other party (if guest cancelled, notify owner; vice versa)
    v_notification_type := 'hotel_booking_cancelled';
    v_notify_user_id := (SELECT owner_id FROM public.hotels WHERE id = NEW.hotel_id);
  END IF;
  
  -- Create notification if applicable
  IF v_notification_type IS NOT NULL AND v_notify_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      user_id,
      notification_type,
      hotel_booking_id,
      read
    ) VALUES (
      v_notify_user_id,
      v_notification_type,
      NEW.id,
      FALSE
    )
    ON CONFLICT DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_on_booking_status_change
AFTER UPDATE ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_booking_status_change();

-- ============================================================================
-- FUNCTION: execute_pending_request_expiration
-- Purpose: Scheduled job to expire 48-hour old pending requests
-- Call this from application scheduler or pg_cron
-- ============================================================================
CREATE OR REPLACE FUNCTION public.execute_pending_request_expiration()
RETURNS TABLE(expired_count INT, error_message TEXT) AS $$
DECLARE
  v_expired_count INT := 0;
  v_error_msg TEXT := NULL;
BEGIN
  BEGIN
    -- Update status to expired
    UPDATE public.hotel_bookings
    SET status = 'expired',
        expired_at = NOW(),
        updated_at = NOW()
    WHERE status = 'pending'
    AND booking_mode = 'request_to_book'
    AND created_at < NOW() - INTERVAL '48 hours';
    
    GET DIAGNOSTICS v_expired_count = ROW_COUNT;
    
    -- Log the operation
    PERFORM public.log_audit_operation(
      'auto_expire_hotel_requests',
      NULL,
      NULL,
      jsonb_build_object('expired_count', v_expired_count),
      TRUE
    );
    
    RETURN QUERY SELECT v_expired_count, v_error_msg;
  EXCEPTION WHEN OTHERS THEN
    v_error_msg := SQLERRM;
    PERFORM public.log_audit_operation(
      'auto_expire_hotel_requests_error',
      NULL,
      NULL,
      jsonb_build_object('error', v_error_msg),
      FALSE,
      v_error_msg
    );
    RETURN QUERY SELECT 0, v_error_msg;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- FUNCTION: validate_booking_dates
-- Purpose: Validate date ranges at trigger time (additional layer)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_booking_dates()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.check_out <= NEW.check_in THEN
    RAISE EXCEPTION 'check_out must be after check_in';
  END IF;
  
  IF NEW.check_in < CURRENT_DATE THEN
    RAISE EXCEPTION 'check_in cannot be in the past';
  END IF;
  
  IF (NEW.check_out - NEW.check_in) > 365 THEN
    RAISE EXCEPTION 'Maximum booking duration is 365 days';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_booking_dates
BEFORE INSERT ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.validate_booking_dates();

-- ============================================================================
-- FUNCTION: validate_booking_capacity
-- Purpose: Ensure booking capacity is reasonable
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_booking_capacity()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.num_adults < 1 THEN
    RAISE EXCEPTION 'At least one adult is required';
  END IF;
  
  IF NEW.num_adults + NEW.num_children < 1 THEN
    RAISE EXCEPTION 'At least one guest is required';
  END IF;
  
  IF NEW.num_rooms < 1 THEN
    RAISE EXCEPTION 'At least one room is required';
  END IF;
  
  -- Reasonable upper limits
  IF NEW.num_adults > 100 THEN
    RAISE EXCEPTION 'Too many adults (max 100)';
  END IF;
  
  IF NEW.num_children > 100 THEN
    RAISE EXCEPTION 'Too many children (max 100)';
  END IF;
  
  IF NEW.num_rooms > 50 THEN
    RAISE EXCEPTION 'Too many rooms requested (max 50)';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_booking_capacity
BEFORE INSERT ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.validate_booking_capacity();

-- ============================================================================
-- FUNCTION: prevent_room_type_deletion_with_active_bookings
-- Purpose: Protect room types that have active bookings
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_room_type_with_active_bookings()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hotel_bookings
    WHERE room_type_id = OLD.id
    AND status IN ('pending', 'accepted', 'checked_in')
  ) THEN
    RAISE EXCEPTION 'Cannot delete room type with active bookings';
  END IF;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_protect_room_type_with_active_bookings
BEFORE DELETE ON public.hotel_room_types
FOR EACH ROW
EXECUTE FUNCTION public.protect_room_type_with_active_bookings();

-- ============================================================================
-- FUNCTION: prevent_individual_room_deletion_with_active_bookings
-- Purpose: Protect individual rooms that have active bookings
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_individual_room_with_active_bookings()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hotel_booking_rooms hbr
    JOIN public.hotel_bookings hb ON hb.id = hbr.booking_id
    WHERE hbr.hotel_room_id = OLD.id
    AND hb.status IN ('pending', 'accepted', 'checked_in')
  ) THEN
    RAISE EXCEPTION 'Cannot delete room with active bookings';
  END IF;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_protect_individual_room_with_active_bookings
BEFORE DELETE ON public.hotel_rooms
FOR EACH ROW
EXECUTE FUNCTION public.protect_individual_room_with_active_bookings();

-- ============================================================================
-- FUNCTION: update_hotel_updated_at
-- Purpose: Keep updated_at timestamp current
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_hotel_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_hotel_updated_at
BEFORE UPDATE ON public.hotels
FOR EACH ROW
EXECUTE FUNCTION public.update_hotel_updated_at();

-- ============================================================================
-- FUNCTION: update_room_type_updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_room_type_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_room_type_updated_at
BEFORE UPDATE ON public.hotel_room_types
FOR EACH ROW
EXECUTE FUNCTION public.update_room_type_updated_at();

-- ============================================================================
-- FUNCTION: update_individual_room_updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_individual_room_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_individual_room_updated_at
BEFORE UPDATE ON public.hotel_rooms
FOR EACH ROW
EXECUTE FUNCTION public.update_individual_room_updated_at();

-- ============================================================================
-- FUNCTION: update_booking_updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_booking_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_booking_updated_at
BEFORE UPDATE ON public.hotel_bookings
FOR EACH ROW
EXECUTE FUNCTION public.update_booking_updated_at();

COMMIT;
