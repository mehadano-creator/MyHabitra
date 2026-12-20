-- ============================================================================
-- COMPREHENSIVE SQL TEST SUITE FOR HOTEL SYSTEM
-- File: HOTEL_SYSTEM_TEST_SUITE.sql
-- ============================================================================
-- Purpose: Verify concurrency safety, security, and business logic
-- Run after all 5 migration files are applied
-- ============================================================================

-- ============================================================================
-- TEST SUITE 1: CONCURRENCY & INVENTORY SAFETY
-- ============================================================================

-- Test 1.1: Instant booking should fail if insufficient inventory (room_types)
-- Expected: Second booking returns NULL (booking failed)
BEGIN;
  -- Setup
  INSERT INTO public.users (id, email) VALUES 
    ('user-1'::uuid, 'owner1@test.com'),
    ('guest-1'::uuid, 'guest1@test.com'),
    ('guest-2'::uuid, 'guest2@test.com');
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode) VALUES
    ('hotel-1'::uuid, 'user-1'::uuid, 'Test Hotel', 'Marrakech', 'hotel', 'room_types')
    ON CONFLICT DO NOTHING;
  
  INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms) VALUES
    ('room-type-1'::uuid, 'hotel-1'::uuid, 'Standard', 2, 1, 500.00, 1)
    ON CONFLICT DO NOTHING;
  
  INSERT INTO public.hotel_inventory (room_type_id, date, available_count) 
  SELECT 'room-type-1'::uuid, CURRENT_DATE + i, 1
  FROM generate_series(0, 5) i
  ON CONFLICT DO NOTHING;
  
  -- Test: First booking should succeed
  SELECT 'TEST 1.1 START' as test;
  
  -- Guest 1 books (should succeed)
  SET LOCAL role = authenticated;
  SET LOCAL auth.uid = 'guest-1'::text;
  
  -- Try to book
  WITH booking1 AS (
    SELECT public.create_instant_hotel_booking(
      'hotel-1'::uuid,
      'room-type-1'::uuid,
      NULL,
      CURRENT_DATE,
      CURRENT_DATE + 2,
      1, 0, 1
    ) as booking_id
  )
  SELECT booking_id IS NOT NULL as "First booking should succeed" FROM booking1;
  
  -- Guest 2 tries to book same dates (should fail - inventory exhausted)
  SET LOCAL auth.uid = 'guest-2'::text;
  
  WITH booking2 AS (
    SELECT public.create_instant_hotel_booking(
      'hotel-1'::uuid,
      'room-type-1'::uuid,
      NULL,
      CURRENT_DATE,
      CURRENT_DATE + 2,
      1, 0, 1
    ) as booking_id
  )
  SELECT booking_id IS NULL as "Second booking should fail (no inventory)" FROM booking2;
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 2: ROOM MANAGEMENT MODE ENFORCEMENT
-- ============================================================================

-- Test 2.1: Cannot add room_types when mode = individual_rooms
-- Expected: INSERT fails
BEGIN;
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode) VALUES
    ('hotel-2'::uuid, 'user-2'::uuid, 'Individual Rooms Hotel', 'Fez', 'riad', 'individual_rooms')
    ON CONFLICT DO NOTHING;
  
  SELECT 'TEST 2.1 START' as test;
  
  -- Try to insert room_type (should fail)
  BEGIN
    INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms)
    VALUES ('bad-room-type'::uuid, 'hotel-2'::uuid, 'Suite', 4, 2, 1000.00, 2);
    SELECT FALSE as "Should have raised exception";
  EXCEPTION WHEN OTHERS THEN
    SELECT TRUE as "Correctly blocked room_type insert on individual_rooms mode";
  END;
  
ROLLBACK;

-- Test 2.2: Cannot add individual_rooms when mode = room_types
-- Expected: INSERT fails
BEGIN;
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode) VALUES
    ('hotel-3'::uuid, 'user-3'::uuid, 'Room Types Hotel', 'Agadir', 'hotel', 'room_types')
    ON CONFLICT DO NOTHING;
  
  SELECT 'TEST 2.2 START' as test;
  
  -- Try to insert individual room (should fail)
  BEGIN
    INSERT INTO public.hotel_rooms (id, hotel_id, room_number, capacity, beds, price_per_night)
    VALUES ('bad-room'::uuid, 'hotel-3'::uuid, '101', 2, 1, 500.00);
    SELECT FALSE as "Should have raised exception";
  EXCEPTION WHEN OTHERS THEN
    SELECT TRUE as "Correctly blocked individual_room insert on room_types mode";
  END;
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 3: BOOKING STATE TRANSITIONS & LIFECYCLE
-- ============================================================================

-- Test 3.1: Valid state transitions
-- Expected: pending → accepted, rejected, expired; accepted → checked_in, cancelled
BEGIN;
  SELECT 'TEST 3.1 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-4'::uuid, 'user-4'::uuid, 'Lifecycle Test Hotel', 'Rabat', 'hotel', 'room_types', 'verified')
    ON CONFLICT DO NOTHING;
  
  INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms) VALUES
    ('room-type-4'::uuid, 'hotel-4'::uuid, 'Standard', 2, 1, 500.00, 1)
    ON CONFLICT DO NOTHING;
  
  INSERT INTO public.hotel_inventory (room_type_id, date, available_count)
  SELECT 'room-type-4'::uuid, CURRENT_DATE + i, 1
  FROM generate_series(0, 5) i
  ON CONFLICT DO NOTHING;
  
  -- Create pending booking
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, room_type_id, price_per_night, total_price, currency)
  VALUES ('booking-1'::uuid, 'hotel-4'::uuid, 'guest-3'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-4'::uuid, 500.00, 1000.00, 'MAD')
  ON CONFLICT DO NOTHING;
  
  -- Transition to rejected
  UPDATE public.hotel_bookings SET status = 'rejected', rejected_at = NOW() WHERE id = 'booking-1'::uuid;
  
  SELECT status = 'rejected' as "Booking transitioned to rejected" FROM public.hotel_bookings WHERE id = 'booking-1'::uuid;
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 4: SECURITY & AUTHORIZATION
-- ============================================================================

-- Test 4.1: Hotel owner can only access their own hotels
-- Expected: RLS policy blocks access
BEGIN;
  SELECT 'TEST 4.1 START' as test;
  
  INSERT INTO public.users (id, email) VALUES
    ('owner-a'::uuid, 'owner-a@test.com'),
    ('owner-b'::uuid, 'owner-b@test.com');
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode) VALUES
    ('hotel-a'::uuid, 'owner-a'::uuid, 'Hotel A', 'Marrakech', 'hotel', 'room_types'),
    ('hotel-b'::uuid, 'owner-b'::uuid, 'Hotel B', 'Fez', 'hotel', 'room_types');
  
  -- Owner A tries to view Hotel B (should be blocked by RLS)
  SET LOCAL role = authenticated;
  SET LOCAL auth.uid = 'owner-a'::text;
  
  SELECT COUNT(*) as "Owner A can see only verified or their own hotels"
  FROM public.hotels 
  WHERE id = 'hotel-b'::uuid;
  -- Expected: 0 (Hotel B not verified, so not visible)
  
ROLLBACK;

-- Test 4.2: Only Super Admin can change verification status
-- Expected: Hotel owner update blocked
BEGIN;
  SELECT 'TEST 4.2 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-5'::uuid, 'owner-c'::uuid, 'Unverified Hotel', 'Tangier', 'hotel', 'room_types', 'pending')
    ON CONFLICT DO NOTHING;
  
  SET LOCAL role = authenticated;
  SET LOCAL auth.uid = 'owner-c'::text;
  
  -- Try to change own hotel verification status (should be blocked by trigger)
  BEGIN
    UPDATE public.hotels SET verification_status = 'verified' WHERE id = 'hotel-5'::uuid;
    SELECT FALSE as "Should have been blocked";
  EXCEPTION WHEN OTHERS THEN
    SELECT TRUE as "Correctly prevented hotel owner from changing verification";
  END;
  
ROLLBACK;

-- Test 4.3: Guest can only view their own bookings
-- Expected: RLS policy enforces guest-only access
BEGIN;
  SELECT 'TEST 4.3 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-6'::uuid, 'owner-d'::uuid, 'Test Hotel 6', 'Casablanca', 'hotel', 'room_types', 'verified');
  
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, price_per_night, total_price, currency)
  VALUES ('booking-guest-1'::uuid, 'hotel-6'::uuid, 'guest-secret'::uuid, CURRENT_DATE, CURRENT_DATE + 1, 1, 'accepted', 'instant', 500.00, 500.00, 'MAD');
  
  -- Guest X tries to view Guest Secret's booking (should be blocked)
  SET LOCAL auth.uid = 'guest-other'::text;
  
  SELECT COUNT(*) as "Other guest cannot see this booking"
  FROM public.hotel_bookings 
  WHERE id = 'booking-guest-1'::uuid;
  -- Expected: 0
  
  -- Guest Secret can see their own booking
  SET LOCAL auth.uid = 'guest-secret'::text;
  
  SELECT COUNT(*) as "Guest can see their own booking"
  FROM public.hotel_bookings 
  WHERE id = 'booking-guest-1'::uuid;
  -- Expected: 1
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 5: CONCURRENCY - OVERLAPPING BOOKINGS (Individual Rooms)
-- ============================================================================

-- Test 5.1: EXCLUDE constraint prevents overlapping ACCEPTED bookings
-- Expected: Second booking insert fails at EXCLUDE constraint
BEGIN;
  SELECT 'TEST 5.1 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-7'::uuid, 'owner-e'::uuid, 'Individual Rooms Hotel', 'Marrakech', 'riad', 'individual_rooms', 'verified');
  
  INSERT INTO public.hotel_rooms (id, hotel_id, room_number, capacity, beds, price_per_night) VALUES
    ('room-101'::uuid, 'hotel-7'::uuid, '101', 2, 1, 500.00);
  
  -- Create first booking (accepted)
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, price_per_night, total_price, currency)
  VALUES ('booking-indiv-1'::uuid, 'hotel-7'::uuid, 'guest-indiv-1'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'accepted', 'instant', 500.00, 1000.00, 'MAD');
  
  INSERT INTO public.hotel_booking_rooms (booking_id, hotel_room_id)
  VALUES ('booking-indiv-1'::uuid, 'room-101'::uuid);
  
  -- Try to create overlapping accepted booking for same room (should fail)
  BEGIN
    INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, price_per_night, total_price, currency)
    VALUES ('booking-indiv-2'::uuid, 'hotel-7'::uuid, 'guest-indiv-2'::uuid, CURRENT_DATE + 1, CURRENT_DATE + 3, 1, 'accepted', 'instant', 500.00, 1000.00, 'MAD');
    
    INSERT INTO public.hotel_booking_rooms (booking_id, hotel_room_id)
    VALUES ('booking-indiv-2'::uuid, 'room-101'::uuid);
    
    SELECT FALSE as "Should have been blocked by EXCLUDE constraint";
  EXCEPTION WHEN OTHERS THEN
    SELECT TRUE as "EXCLUDE constraint correctly prevented overlapping bookings";
  END;
  
ROLLBACK;

-- Test 5.2: Pending requests do NOT block availability
-- Expected: Multiple pending requests can exist for same dates
BEGIN;
  SELECT 'TEST 5.2 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-8'::uuid, 'owner-f'::uuid, 'Request Test Hotel', 'Fez', 'hotel', 'room_types', 'verified');
  
  INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms) VALUES
    ('room-type-8'::uuid, 'hotel-8'::uuid, 'Standard', 2, 1, 500.00, 1);
  
  INSERT INTO public.hotel_inventory (room_type_id, date, available_count)
  SELECT 'room-type-8'::uuid, CURRENT_DATE + i, 1
  FROM generate_series(0, 5) i;
  
  -- Create multiple PENDING requests for same dates (should all succeed)
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, room_type_id, price_per_night, total_price, currency)
  VALUES 
    ('req-1'::uuid, 'hotel-8'::uuid, 'guest-req-1'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-8'::uuid, 500.00, 1000.00, 'MAD'),
    ('req-2'::uuid, 'hotel-8'::uuid, 'guest-req-2'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-8'::uuid, 500.00, 1000.00, 'MAD'),
    ('req-3'::uuid, 'hotel-8'::uuid, 'guest-req-3'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-8'::uuid, 500.00, 1000.00, 'MAD');
  
  SELECT COUNT(*) = 3 as "Three pending requests created for same dates"
  FROM public.hotel_bookings 
  WHERE hotel_id = 'hotel-8'::uuid AND status = 'pending';
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 6: REQUEST ACCEPTANCE WITH RE-VALIDATION
-- ============================================================================

-- Test 6.1: Accept request should re-validate inventory
-- Expected: If inventory changed, acceptance fails and request is auto-rejected
BEGIN;
  SELECT 'TEST 6.1 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-9'::uuid, 'owner-g'::uuid, 'Revalidation Test Hotel', 'Agadir', 'hotel', 'room_types', 'verified');
  
  INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms) VALUES
    ('room-type-9'::uuid, 'hotel-9'::uuid, 'Standard', 2, 1, 500.00, 1);
  
  INSERT INTO public.hotel_inventory (room_type_id, date, available_count)
  SELECT 'room-type-9'::uuid, CURRENT_DATE + i, 1
  FROM generate_series(0, 5) i;
  
  -- Create two requests
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, room_type_id, price_per_night, total_price, currency)
  VALUES 
    ('req-accept-1'::uuid, 'hotel-9'::uuid, 'guest-req-accept-1'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-9'::uuid, 500.00, 1000.00, 'MAD'),
    ('req-accept-2'::uuid, 'hotel-9'::uuid, 'guest-req-accept-2'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 'room-type-9'::uuid, 500.00, 1000.00, 'MAD');
  
  -- Owner accepts first request
  SET LOCAL auth.uid = 'owner-g'::text;
  
  SELECT public.accept_hotel_booking_request('req-accept-1'::uuid) as "First request accepted";
  
  -- Try to accept second request (should fail - inventory exhausted)
  SELECT public.accept_hotel_booking_request('req-accept-2'::uuid) as "Second request acceptance attempt returns FALSE";
  
  -- Verify second request was auto-rejected
  SELECT status = 'rejected' as "Second request auto-rejected after re-validation failure"
  FROM public.hotel_bookings WHERE id = 'req-accept-2'::uuid;
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 7: 48-HOUR REQUEST EXPIRATION
-- ============================================================================

-- Test 7.1: Pending requests expire after 48 hours
-- Expected: execute_pending_request_expiration() marks old requests as expired
BEGIN;
  SELECT 'TEST 7.1 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, verification_status) VALUES
    ('hotel-10'::uuid, 'owner-h'::uuid, 'Expiration Test Hotel', 'Rabat', 'hotel', 'room_types', 'verified');
  
  -- Insert booking that is manually set to 49 hours old
  INSERT INTO public.hotel_bookings (id, hotel_id, guest_id, check_in, check_out, num_adults, status, booking_mode, price_per_night, total_price, currency, created_at)
  VALUES ('req-old'::uuid, 'hotel-10'::uuid, 'guest-old'::uuid, CURRENT_DATE, CURRENT_DATE + 2, 1, 'pending', 'request_to_book', 500.00, 1000.00, 'MAD', NOW() - INTERVAL '49 hours');
  
  -- Run expiration job
  SELECT * FROM public.execute_pending_request_expiration();
  
  -- Verify status changed to expired
  SELECT status = 'expired' as "Old request was marked as expired"
  FROM public.hotel_bookings WHERE id = 'req-old'::uuid;
  
ROLLBACK;

-- ============================================================================
-- TEST SUITE 8: PRICING & CURRENCY (MAD ONLY)
-- ============================================================================

-- Test 8.1: All prices use MAD currency
-- Expected: Currency column is always 'MAD'
BEGIN;
  SELECT 'TEST 8.1 START' as test;
  
  INSERT INTO public.hotels (id, owner_id, name, city, category, room_management_mode, currency) VALUES
    ('hotel-11'::uuid, 'owner-i'::uuid, 'MAD Test Hotel', 'Marrakech', 'hotel', 'room_types', 'MAD');
  
  INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms, currency) VALUES
    ('room-type-11'::uuid, 'hotel-11'::uuid, 'Standard', 2, 1, 1500.00, 2, 'MAD');
  
  -- Try to insert room type with non-MAD currency (should fail)
  BEGIN
    INSERT INTO public.hotel_room_types (id, hotel_id, name, capacity, beds, price_per_night, total_rooms, currency)
    VALUES ('bad-currency'::uuid, 'hotel-11'::uuid, 'Suite', 4, 2, 100.00, 1, 'USD');
    SELECT FALSE as "Should have failed";
  EXCEPTION WHEN OTHERS THEN
    SELECT TRUE as "Correctly blocked non-MAD currency";
  END;
  
ROLLBACK;

-- ============================================================================
-- SUMMARY
-- ============================================================================

SELECT 'ALL TESTS DEFINED - Ready for execution' as final_status;
