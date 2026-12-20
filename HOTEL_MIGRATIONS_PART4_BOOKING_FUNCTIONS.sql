-- ============================================================================
-- MIGRATION 4: HOTEL BOOKING FUNCTIONS (RPC)
-- File: 20261219000300_hotel_booking_functions.sql
-- ============================================================================
-- Purpose: Atomic RPC functions for instant booking, requests, acceptance, rejection
-- LocaHome Requirements: Concurrency-safe, MAD currency, re-validation at acceptance
-- ============================================================================

BEGIN;

-- ============================================================================
-- RPC FUNCTION: create_instant_hotel_booking
-- Purpose: Create and immediately accept a booking (instant booking mode)
-- Atomically reserves availability, creates booking, confirms in one transaction
-- Uses FOR UPDATE locks to serialize concurrent attempts
--
-- Parameters:
--  p_hotel_id: Hotel where rooms are booked
--  p_room_type_id: Room type (NULL if individual_rooms mode)
--  p_room_ids: Individual room IDs (NULL if room_types mode)
--  p_check_in: Check-in date (inclusive)
--  p_check_out: Check-out date (exclusive)
--  p_num_adults: Number of adults
--  p_num_children: Number of children (default 0)
--  p_num_rooms: Number of rooms to book
--
-- Returns: booking_id if successful, NULL if unavailable
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_instant_hotel_booking(
  p_hotel_id UUID,
  p_room_type_id UUID DEFAULT NULL,
  p_room_ids UUID[] DEFAULT NULL,
  p_check_in DATE,
  p_check_out DATE,
  p_num_adults INT,
  p_num_children INT DEFAULT 0,
  p_num_rooms INT
)
RETURNS UUID AS $$
DECLARE
  v_booking_id UUID;
  v_guest_id UUID;
  v_hotel_verified BOOLEAN;
  v_hotel_mode TEXT;
  v_price_per_night DECIMAL(10, 2);
  v_min_available INT;
  v_booking_dates_valid BOOLEAN;
  v_audit_id UUID;
BEGIN
  -- Get current user (guest)
  v_guest_id := auth.uid();
  
  IF v_guest_id IS NULL THEN
    RAISE EXCEPTION 'Must be authenticated to book a hotel';
  END IF;
  
  -- Validate dates
  v_booking_dates_valid := p_check_out > p_check_in;
  IF NOT v_booking_dates_valid THEN
    RAISE EXCEPTION 'Check-out date must be after check-in date';
  END IF;
  
  -- Verify hotel exists and is verified
  SELECT verification_status, room_management_mode INTO v_hotel_verified, v_hotel_mode
  FROM public.hotels
  WHERE id = p_hotel_id
  FOR UPDATE;  -- Lock hotel row to prevent concurrent mode changes
  
  IF v_hotel_verified != 'verified' THEN
    RAISE EXCEPTION 'Hotel must be verified before booking';
  END IF;
  
  -- ========================================================================
  -- ROOM TYPES MODE: Check inventory atomically
  -- ========================================================================
  IF v_hotel_mode = 'room_types' THEN
    IF p_room_type_id IS NULL THEN
      RAISE EXCEPTION 'room_type_id required for room_types mode';
    END IF;
    
    -- Get room type and lock it
    SELECT price_per_night INTO v_price_per_night
    FROM public.hotel_room_types
    WHERE id = p_room_type_id
    AND hotel_id = p_hotel_id
    FOR UPDATE;
    
    IF v_price_per_night IS NULL THEN
      RAISE EXCEPTION 'Room type not found or not available';
    END IF;
    
    -- Check minimum available inventory across entire date range
    v_min_available := public.get_min_available_rooms_for_dates_and_type(
      p_room_type_id,
      p_check_in,
      p_check_out
    );
    
    IF v_min_available < p_num_rooms THEN
      -- Audit failed attempt
      v_audit_id := public.log_audit_operation(
        'instant_booking_failed_no_inventory',
        p_hotel_id,
        NULL,
        jsonb_build_object(
          'room_type_id', p_room_type_id,
          'requested_rooms', p_num_rooms,
          'available_rooms', v_min_available
        )
      );
      RETURN NULL;
    END IF;
    
  -- ========================================================================
  -- INDIVIDUAL ROOMS MODE: Check for overlapping bookings
  -- ========================================================================
  ELSIF v_hotel_mode = 'individual_rooms' THEN
    IF p_room_ids IS NULL OR array_length(p_room_ids, 1) = 0 THEN
      RAISE EXCEPTION 'room_ids required for individual_rooms mode';
    END IF;
    
    IF array_length(p_room_ids, 1) != p_num_rooms THEN
      RAISE EXCEPTION 'Number of room_ids must match num_rooms';
    END IF;
    
    -- Check each room for overlapping accepted bookings
    FOR i IN 1..array_length(p_room_ids, 1) LOOP
      IF EXISTS (
        SELECT 1 FROM public.get_overlapping_accepted_bookings_for_individual_room(
          p_room_ids[i],
          p_check_in,
          p_check_out
        )
      ) THEN
        v_audit_id := public.log_audit_operation(
          'instant_booking_failed_room_unavailable',
          p_hotel_id,
          NULL,
          jsonb_build_object(
            'room_id', p_room_ids[i],
            'check_in', p_check_in,
            'check_out', p_check_out
          )
        );
        RETURN NULL;
      END IF;
    END LOOP;
    
    -- Get price from first room (all should be same or similar)
    SELECT price_per_night INTO v_price_per_night
    FROM public.hotel_rooms
    WHERE id = p_room_ids[1]
    AND hotel_id = p_hotel_id;
    
    IF v_price_per_night IS NULL THEN
      RAISE EXCEPTION 'Room not found or not available';
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid room management mode: %', v_hotel_mode;
  END IF;
  
  -- ========================================================================
  -- CREATE BOOKING (status = 'accepted' for instant booking)
  -- ========================================================================
  INSERT INTO public.hotel_bookings (
    hotel_id,
    guest_id,
    check_in,
    check_out,
    num_adults,
    num_children,
    num_rooms,
    status,
    booking_mode,
    room_type_id,
    price_per_night,
    total_price,
    currency
  ) VALUES (
    p_hotel_id,
    v_guest_id,
    p_check_in,
    p_check_out,
    p_num_adults,
    p_num_children,
    p_num_rooms,
    'accepted',  -- Instant booking is immediately accepted
    'instant',
    CASE WHEN v_hotel_mode = 'room_types' THEN p_room_type_id ELSE NULL END,
    v_price_per_night,
    v_price_per_night * (p_check_out - p_check_in),  -- subtotal only, no taxes yet
    v_price_per_night * (p_check_out - p_check_in)
  ) RETURNING id INTO v_booking_id;
  
  -- ========================================================================
  -- POPULATE BOOKING DETAILS
  -- ========================================================================
  
  -- Insert guest information
  INSERT INTO public.hotel_booking_guests (
    booking_id,
    first_name,
    last_name,
    email,
    is_primary
  ) VALUES (
    v_booking_id,
    COALESCE((auth.jwt() ->> 'user_metadata'::text)::jsonb ->> 'first_name', 'Guest'),
    COALESCE((auth.jwt() ->> 'user_metadata'::text)::jsonb ->> 'last_name', ''),
    auth.jwt() ->> 'email',
    TRUE
  );
  
  -- Insert room assignments (individual rooms mode)
  IF v_hotel_mode = 'individual_rooms' THEN
    FOR i IN 1..array_length(p_room_ids, 1) LOOP
      INSERT INTO public.hotel_booking_rooms (booking_id, hotel_room_id)
      VALUES (v_booking_id, p_room_ids[i]);
    END LOOP;
  END IF;
  
  -- Record status history
  INSERT INTO public.hotel_booking_status_history (
    booking_id,
    from_status,
    to_status,
    changed_by_user_id,
    changed_by_role,
    reason
  ) VALUES (
    v_booking_id,
    'pending',
    'accepted',
    v_guest_id,
    'system',
    'Instant booking created and accepted atomically'
  );
  
  -- Log successful operation
  v_audit_id := public.log_audit_operation(
    'instant_booking_created',
    p_hotel_id,
    v_booking_id,
    jsonb_build_object(
      'check_in', p_check_in,
      'check_out', p_check_out,
      'num_rooms', p_num_rooms,
      'price', v_price_per_night * (p_check_out - p_check_in)
    ),
    TRUE
  );
  
  -- Create notification for hotel owner
  INSERT INTO public.notifications (
    user_id,
    notification_type,
    hotel_booking_id,
    read
  ) VALUES (
    (SELECT owner_id FROM public.hotels WHERE id = p_hotel_id),
    'hotel_booking_accepted',
    v_booking_id,
    FALSE
  );
  
  RETURN v_booking_id;
  
EXCEPTION WHEN OTHERS THEN
  v_audit_id := public.log_audit_operation(
    'instant_booking_error',
    p_hotel_id,
    NULL,
    jsonb_build_object('error', SQLERRM),
    FALSE,
    SQLERRM
  );
  RAISE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- RPC FUNCTION: create_hotel_booking_request
-- Purpose: Create a pending booking request (request-to-book mode)
-- Does NOT reserve inventory; owner must accept for confirmation
--
-- Returns: booking_id
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_hotel_booking_request(
  p_hotel_id UUID,
  p_room_type_id UUID DEFAULT NULL,
  p_room_ids UUID[] DEFAULT NULL,
  p_check_in DATE,
  p_check_out DATE,
  p_num_adults INT,
  p_num_children INT DEFAULT 0,
  p_num_rooms INT,
  p_guest_message TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_booking_id UUID;
  v_guest_id UUID;
  v_hotel_verified BOOLEAN;
  v_price_per_night DECIMAL(10, 2);
  v_hotel_mode TEXT;
BEGIN
  v_guest_id := auth.uid();
  
  IF v_guest_id IS NULL THEN
    RAISE EXCEPTION 'Must be authenticated';
  END IF;
  
  IF p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Check-out must be after check-in';
  END IF;
  
  -- Verify hotel
  SELECT verification_status, room_management_mode INTO v_hotel_verified, v_hotel_mode
  FROM public.hotels
  WHERE id = p_hotel_id;
  
  IF v_hotel_verified != 'verified' THEN
    RAISE EXCEPTION 'Hotel must be verified';
  END IF;
  
  -- Get price from room type or individual room
  IF v_hotel_mode = 'room_types' THEN
    SELECT price_per_night INTO v_price_per_night
    FROM public.hotel_room_types
    WHERE id = p_room_type_id AND hotel_id = p_hotel_id;
  ELSE
    SELECT price_per_night INTO v_price_per_night
    FROM public.hotel_rooms
    WHERE id = p_room_ids[1] AND hotel_id = p_hotel_id;
  END IF;
  
  IF v_price_per_night IS NULL THEN
    RAISE EXCEPTION 'Room pricing not found';
  END IF;
  
  -- Create request (status = 'pending')
  INSERT INTO public.hotel_bookings (
    hotel_id,
    guest_id,
    check_in,
    check_out,
    num_adults,
    num_children,
    num_rooms,
    status,
    booking_mode,
    room_type_id,
    price_per_night,
    total_price,
    currency,
    metadata
  ) VALUES (
    p_hotel_id,
    v_guest_id,
    p_check_in,
    p_check_out,
    p_num_adults,
    p_num_children,
    p_num_rooms,
    'pending',
    'request_to_book',
    CASE WHEN v_hotel_mode = 'room_types' THEN p_room_type_id ELSE NULL END,
    v_price_per_night,
    v_price_per_night * (p_check_out - p_check_in),
    'MAD',
    jsonb_build_object('guest_message', p_guest_message)
  ) RETURNING id INTO v_booking_id;
  
  -- Insert room assignments if individual_rooms mode
  IF v_hotel_mode = 'individual_rooms' THEN
    FOR i IN 1..array_length(p_room_ids, 1) LOOP
      INSERT INTO public.hotel_booking_rooms (booking_id, hotel_room_id)
      VALUES (v_booking_id, p_room_ids[i]);
    END LOOP;
  END IF;
  
  -- Insert guest info
  INSERT INTO public.hotel_booking_guests (
    booking_id,
    first_name,
    last_name,
    email,
    is_primary
  ) VALUES (
    v_booking_id,
    COALESCE((auth.jwt() ->> 'user_metadata'::text)::jsonb ->> 'first_name', 'Guest'),
    COALESCE((auth.jwt() ->> 'user_metadata'::text)::jsonb ->> 'last_name', ''),
    auth.jwt() ->> 'email',
    TRUE
  );
  
  -- Log operation
  PERFORM public.log_audit_operation(
    'booking_request_created',
    p_hotel_id,
    v_booking_id
  );
  
  -- Notify hotel owner
  INSERT INTO public.notifications (
    user_id,
    notification_type,
    hotel_booking_id,
    read
  ) VALUES (
    (SELECT owner_id FROM public.hotels WHERE id = p_hotel_id),
    'hotel_booking_request',
    v_booking_id,
    FALSE
  );
  
  RETURN v_booking_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- RPC FUNCTION: accept_hotel_booking_request
-- Purpose: Accept pending request, with atomic re-validation for room availability
-- Only hotel owner can accept their bookings
-- ============================================================================
CREATE OR REPLACE FUNCTION public.accept_hotel_booking_request(p_booking_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_hotel_id UUID;
  v_room_type_id UUID;
  v_check_in DATE;
  v_check_out DATE;
  v_num_rooms INT;
  v_hotel_mode TEXT;
  v_min_available INT;
  v_current_status TEXT;
BEGIN
  -- Verify hotel owner can accept this booking
  IF NOT public.is_hotel_booking_owner(p_booking_id) THEN
    RAISE EXCEPTION 'Only hotel owner can accept requests for their hotel';
  END IF;
  
  -- Lock and fetch booking details
  SELECT hotel_id, room_type_id, check_in, check_out, status, num_rooms
  INTO v_hotel_id, v_room_type_id, v_check_in, v_check_out, v_current_status, v_num_rooms
  FROM public.hotel_bookings
  WHERE id = p_booking_id
  FOR UPDATE;
  
  -- Verify booking is still pending
  IF v_current_status != 'pending' THEN
    RAISE EXCEPTION 'Can only accept pending requests';
  END IF;
  
  -- Get hotel mode
  SELECT room_management_mode INTO v_hotel_mode
  FROM public.hotels
  WHERE id = v_hotel_id
  FOR UPDATE;
  
  -- ========================================================================
  -- RE-VALIDATE AVAILABILITY AT ACCEPTANCE
  -- ========================================================================
  
  IF v_hotel_mode = 'room_types' THEN
    -- Re-check inventory for room_types mode
    v_min_available := public.get_min_available_rooms_for_dates_and_type(
      v_room_type_id,
      v_check_in,
      v_check_out
    );
    
    IF v_min_available < v_num_rooms THEN
      -- Availability changed! Auto-reject the request
      UPDATE public.hotel_bookings
      SET status = 'rejected',
          rejected_at = NOW(),
          updated_at = NOW()
      WHERE id = p_booking_id;
      
      INSERT INTO public.hotel_booking_status_history (
        booking_id,
        from_status,
        to_status,
        changed_by_role,
        reason
      ) VALUES (
        p_booking_id,
        'pending',
        'rejected',
        'system',
        'Auto-rejected: Availability changed before acceptance'
      );
      
      PERFORM public.log_audit_operation(
        'booking_request_auto_rejected',
        v_hotel_id,
        p_booking_id,
        jsonb_build_object('reason', 'availability_changed')
      );
      
      -- Notify guest
      INSERT INTO public.notifications (
        user_id,
        notification_type,
        hotel_booking_id,
        read
      ) VALUES (
        (SELECT guest_id FROM public.hotel_bookings WHERE id = p_booking_id),
        'hotel_booking_rejected',
        p_booking_id,
        FALSE
      );
      
      RETURN FALSE;
    END IF;
  END IF;
  
  -- ========================================================================
  -- ACCEPT THE BOOKING
  -- ========================================================================
  
  UPDATE public.hotel_bookings
  SET status = 'accepted',
      accepted_at = NOW(),
      updated_at = NOW()
  WHERE id = p_booking_id;
  
  INSERT INTO public.hotel_booking_status_history (
    booking_id,
    from_status,
    to_status,
    changed_by_user_id,
    changed_by_role,
    reason
  ) VALUES (
    p_booking_id,
    'pending',
    'accepted',
    auth.uid(),
    'hotel_owner',
    'Hotel owner accepted the request'
  );
  
  -- Log operation
  PERFORM public.log_audit_operation(
    'booking_request_accepted',
    v_hotel_id,
    p_booking_id
  );
  
  -- Notify guest
  INSERT INTO public.notifications (
    user_id,
    notification_type,
    hotel_booking_id,
    read
  ) VALUES (
    (SELECT guest_id FROM public.hotel_bookings WHERE id = p_booking_id),
    'hotel_booking_accepted',
    p_booking_id,
    FALSE
  );
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- RPC FUNCTION: reject_hotel_booking_request
-- ============================================================================
CREATE OR REPLACE FUNCTION public.reject_hotel_booking_request(
  p_booking_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_hotel_id UUID;
  v_current_status TEXT;
BEGIN
  IF NOT public.is_hotel_booking_owner(p_booking_id) THEN
    RAISE EXCEPTION 'Only hotel owner can reject requests';
  END IF;
  
  SELECT hotel_id, status INTO v_hotel_id, v_current_status
  FROM public.hotel_bookings
  WHERE id = p_booking_id
  FOR UPDATE;
  
  IF v_current_status != 'pending' THEN
    RAISE EXCEPTION 'Can only reject pending requests';
  END IF;
  
  UPDATE public.hotel_bookings
  SET status = 'rejected',
      rejected_at = NOW(),
      updated_at = NOW()
  WHERE id = p_booking_id;
  
  INSERT INTO public.hotel_booking_status_history (
    booking_id,
    from_status,
    to_status,
    changed_by_user_id,
    changed_by_role,
    reason
  ) VALUES (
    p_booking_id,
    'pending',
    'rejected',
    auth.uid(),
    'hotel_owner',
    p_reason
  );
  
  PERFORM public.log_audit_operation(
    'booking_request_rejected',
    v_hotel_id,
    p_booking_id,
    jsonb_build_object('reason', p_reason)
  );
  
  -- Notify guest
  INSERT INTO public.notifications (
    user_id,
    notification_type,
    hotel_booking_id,
    read
  ) VALUES (
    (SELECT guest_id FROM public.hotel_bookings WHERE id = p_booking_id),
    'hotel_booking_rejected',
    p_booking_id,
    FALSE
  );
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- RPC FUNCTION: cancel_hotel_booking
-- Purpose: Cancel a booking (guest or owner initiated)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cancel_hotel_booking(p_booking_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS BOOLEAN AS $$
DECLARE
  v_hotel_id UUID;
  v_guest_id UUID;
  v_current_status TEXT;
  v_canceller_role TEXT;
BEGIN
  -- Verify access
  IF NOT public.verify_booking_access(p_booking_id) THEN
    RAISE EXCEPTION 'You do not have access to this booking';
  END IF;
  
  SELECT hotel_id, guest_id, status INTO v_hotel_id, v_guest_id, v_current_status
  FROM public.hotel_bookings
  WHERE id = p_booking_id
  FOR UPDATE;
  
  -- Can only cancel pending or accepted bookings
  IF v_current_status NOT IN ('pending', 'accepted') THEN
    RAISE EXCEPTION 'Cannot cancel bookings with status: %', v_current_status;
  END IF;
  
  -- Determine who is cancelling
  v_canceller_role := CASE
    WHEN auth.uid() = v_guest_id THEN 'guest'
    WHEN public.is_hotel_owner(v_hotel_id) THEN 'hotel_owner'
    ELSE 'unknown'
  END;
  
  UPDATE public.hotel_bookings
  SET status = 'cancelled',
      cancelled_at = NOW(),
      updated_at = NOW()
  WHERE id = p_booking_id;
  
  INSERT INTO public.hotel_booking_status_history (
    booking_id,
    from_status,
    to_status,
    changed_by_user_id,
    changed_by_role,
    reason
  ) VALUES (
    p_booking_id,
    v_current_status,
    'cancelled',
    auth.uid(),
    v_canceller_role,
    p_reason
  );
  
  PERFORM public.log_audit_operation(
    'booking_cancelled',
    v_hotel_id,
    p_booking_id,
    jsonb_build_object('reason', p_reason, 'cancelled_by', v_canceller_role)
  );
  
  -- Notify counterpart
  IF v_canceller_role = 'guest' THEN
    INSERT INTO public.notifications (
      user_id,
      notification_type,
      hotel_booking_id,
      read
    ) VALUES (
      (SELECT owner_id FROM public.hotels WHERE id = v_hotel_id),
      'hotel_booking_cancelled',
      p_booking_id,
      FALSE
    );
  ELSE
    INSERT INTO public.notifications (
      user_id,
      notification_type,
      hotel_booking_id,
      read
    ) VALUES (
      v_guest_id,
      'hotel_booking_cancelled',
      p_booking_id,
      FALSE
    );
  END IF;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- AUTOMATED JOB: Expire pending requests after 48 hours
-- Note: This is a trigger-based approach; could also be a pg_cron job
-- ============================================================================
CREATE OR REPLACE FUNCTION public.auto_expire_pending_hotel_requests()
RETURNS void AS $$
BEGIN
  -- Mark requests as expired if they've been pending for 48+ hours
  UPDATE public.hotel_bookings
  SET status = 'expired',
      expired_at = NOW(),
      updated_at = NOW()
  WHERE status = 'pending'
  AND booking_mode = 'request_to_book'
  AND created_at < NOW() - INTERVAL '48 hours';
  
  -- Create notifications for expired requests
  INSERT INTO public.notifications (
    user_id,
    notification_type,
    hotel_booking_id,
    read
  )
  SELECT
    guest_id,
    'hotel_booking_expired',
    id,
    FALSE
  FROM public.hotel_bookings
  WHERE status = 'expired'
  AND expired_at > NOW() - INTERVAL '1 minute'  -- Only newly expired
  AND NOT EXISTS (
    SELECT 1 FROM public.notifications 
    WHERE hotel_booking_id = hotel_bookings.id
    AND notification_type = 'hotel_booking_expired'
  );
  
  -- Log the cleanup operation
  PERFORM public.log_audit_operation(
    'auto_expire_pending_requests',
    NULL,
    NULL,
    jsonb_build_object('rows_expired', (SELECT COUNT(*) FROM public.hotel_bookings WHERE status = 'expired'))
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMIT;
