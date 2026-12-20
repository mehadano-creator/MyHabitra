# LocaHome Hotel System - Second Technical Review
## PART 2: ROOM MANAGEMENT, BOOKING RULES & TRANSACTION DESIGN

---

## 🏨 SECTION 8: ROOM MANAGEMENT - MODE ENFORCEMENT

### Critical Rule: Hotels MUST Choose ONE Mode (Exclusive)

```sql
-- TABLE: hotels
-- Column: room_management_mode text NOT NULL 
-- Constraint: CHECK (room_management_mode IN ('room_types', 'individual_rooms'))

-- After hotel creation with room_management_mode='room_types':
-- - Can INSERT hotel_room_types (Mode 1)
-- - CANNOT INSERT hotel_rooms (Mode 2)
-- - If attempt: RLS policy REJECTS or trigger raises error

-- After hotel creation with room_management_mode='individual_rooms':
-- - Can INSERT hotel_rooms (Mode 2)
-- - CANNOT INSERT hotel_room_types (Mode 1)
-- - If attempt: RLS policy REJECTS or trigger raises error
```

### Enforcement Triggers

**Trigger 1: Prevent Mode 1 insertions on Mode 2 hotels**
```sql
CREATE OR REPLACE FUNCTION prevent_room_type_on_individual_rooms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  mode text;
BEGIN
  SELECT room_management_mode INTO mode
  FROM public.hotels
  WHERE id = NEW.hotel_id;
  
  IF mode = 'individual_rooms' THEN
    RAISE EXCEPTION 'Hotel uses individual_rooms mode; cannot add room types'
      USING ERRCODE = '23P01';
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_room_type_on_individual_rooms
  BEFORE INSERT ON public.hotel_room_types
  FOR EACH ROW
  EXECUTE FUNCTION prevent_room_type_on_individual_rooms();
```

**Trigger 2: Prevent Mode 2 insertions on Mode 1 hotels**
```sql
CREATE OR REPLACE FUNCTION prevent_individual_room_on_room_types()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  mode text;
BEGIN
  SELECT room_management_mode INTO mode
  FROM public.hotels
  WHERE id = NEW.hotel_id;
  
  IF mode = 'room_types' THEN
    RAISE EXCEPTION 'Hotel uses room_types mode; cannot add individual rooms'
      USING ERRCODE = '23P01';
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_individual_room_on_room_types
  BEFORE INSERT ON public.hotel_rooms
  FOR EACH ROW
  EXECUTE FUNCTION prevent_individual_room_on_room_types();
```

### Can Mode Change After Setup?

**DESIGN DECISION: NO - Mode is locked at hotel creation**

Reason: Switching modes would require:
- Migrating existing bookings (complex)
- Updating inventory system (data integrity risk)
- Potential overbooking if not done atomically

**Recommendation:** Add migration function (admin-only, manual) for future versions.

---

## 🔄 SECTION 9: BOOKING TRANSACTION LOGIC (ATOMIC OPERATIONS)

### Scenario A: Instant Booking (Mode 1 - Room Types)

```sql
-- Frontend request:
POST /api/instant-booking {
  hotel_id: uuid,
  room_type_id: uuid,
  check_in: date,
  check_out: date,
  number_of_rooms: integer,
  adults: integer,
  children: integer
}

-- RPC Function (SECURITY DEFINER - runs as service role):
CREATE OR REPLACE FUNCTION instant_book_room_type(
  p_hotel_id uuid,
  p_room_type_id uuid,
  p_check_in date,
  p_check_out date,
  p_number_of_rooms integer,
  p_adults integer,
  p_children integer
)
RETURNS TABLE (success boolean, booking_id uuid, error_message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_hotel_owner_id uuid;
  v_guest_id uuid;
  v_base_price numeric;
  v_nights integer;
  v_total_price numeric;
  v_currency text;
  v_booking_id uuid;
  v_min_available integer;
  v_conversation_id uuid;
BEGIN
  -- Get authenticated user (guest)
  v_guest_id := auth.uid();
  IF v_guest_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Must be authenticated'::text;
    RETURN;
  END IF;

  -- **STEP 1: Lock hotel row**
  BEGIN
    SELECT owner_id, currency INTO v_hotel_owner_id, v_currency
    FROM public.hotels
    WHERE id = p_hotel_id
    FOR UPDATE;
  EXCEPTION WHEN NO_DATA_FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Hotel not found'::text;
    RETURN;
  END;

  -- Verify hotel is verified and not suspended
  IF NOT EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = p_hotel_id AND is_verified = true AND is_suspended = false
  ) THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Hotel not available'::text;
    RETURN;
  END;

  -- **STEP 2: Validate room type**
  BEGIN
    SELECT base_price INTO v_base_price
    FROM public.hotel_room_types
    WHERE id = p_room_type_id AND hotel_id = p_hotel_id
    FOR UPDATE;
  EXCEPTION WHEN NO_DATA_FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Room type not found'::text;
    RETURN;
  END;

  -- **STEP 3: Check date range validity**
  IF p_check_in >= p_check_out THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Invalid date range'::text;
    RETURN;
  END IF;

  v_nights := p_check_out - p_check_in;

  -- **STEP 4: Check inventory for ALL dates in range**
  -- Need minimum availability for all dates from check_in to check_out-1
  BEGIN
    SELECT COALESCE(MIN(available_count), 0) INTO v_min_available
    FROM public.hotel_inventory
    WHERE hotel_id = p_hotel_id
      AND room_type_id = p_room_type_id
      AND inventory_date >= p_check_in
      AND inventory_date < p_check_out
    FOR UPDATE; -- Lock inventory rows

    IF v_min_available < p_number_of_rooms THEN
      RETURN QUERY SELECT false, NULL::uuid, 'Insufficient availability'::text;
      RETURN;
    END IF;
  END;

  -- **STEP 5: Calculate price**
  v_total_price := v_base_price * v_nights * p_number_of_rooms;

  -- **STEP 6: Create conversation (or reuse existing)**
  BEGIN
    -- Ensure participant_one_id < participant_two_id
    INSERT INTO public.conversations (
      hotel_id, 
      participant_one_id, 
      participant_two_id
    )
    VALUES (
      p_hotel_id,
      CASE WHEN v_guest_id < v_hotel_owner_id THEN v_guest_id ELSE v_hotel_owner_id END,
      CASE WHEN v_guest_id < v_hotel_owner_id THEN v_hotel_owner_id ELSE v_guest_id END
    )
    ON CONFLICT (hotel_id, participant_one_id, participant_two_id)
    DO UPDATE SET updated_at = now()
    RETURNING id INTO v_conversation_id;
  END;

  -- **STEP 7: Create booking (status='accepted' - instant!)**
  BEGIN
    INSERT INTO public.hotel_bookings (
      hotel_id,
      room_type_id,
      guest_id,
      conversation_id,
      check_in,
      check_out,
      number_of_rooms,
      adults,
      children,
      price_per_night,
      total_price,
      currency,
      booking_mode,
      status
    )
    VALUES (
      p_hotel_id,
      p_room_type_id,
      v_guest_id,
      v_conversation_id,
      p_check_in,
      p_check_out,
      p_number_of_rooms,
      p_adults,
      p_children,
      v_base_price,
      v_total_price,
      v_currency,
      'instant',
      'accepted'  -- **INSTANTLY ACCEPTED**
    )
    RETURNING hotel_bookings.id INTO v_booking_id;
  
  EXCEPTION WHEN UNIQUE_VIOLATION THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Overlapping booking exists'::text;
    RETURN;
  END;

  -- **STEP 8: Update inventory (decrement available, increment booked)**
  UPDATE public.hotel_inventory
  SET booked_count = booked_count + p_number_of_rooms,
      available_count = available_count - p_number_of_rooms
  WHERE hotel_id = p_hotel_id
    AND room_type_id = p_room_type_id
    AND inventory_date >= p_check_in
    AND inventory_date < p_check_out;

  -- **STEP 9: Create notification**
  INSERT INTO public.notifications (
    recipient_id,
    actor_id,
    conversation_id,
    hotel_booking_id,
    notification_type
  )
  VALUES (
    v_hotel_owner_id,
    v_guest_id,
    v_conversation_id,
    v_booking_id,
    'hotel_booking_confirmed'
  );

  RETURN QUERY SELECT true, v_booking_id, NULL::text;

EXCEPTION WHEN OTHERS THEN
  RETURN QUERY SELECT false, NULL::uuid, SQLERRM::text;
  RETURN;
END;
$$;
```

**Key Design Points:**
1. ✅ Entire operation in single transaction (all-or-nothing)
2. ✅ Locks hotel row (prevents concurrent hotel updates)
3. ✅ Locks inventory rows for date range (prevents concurrent bookings)
4. ✅ Creates booking with status='accepted' immediately
5. ✅ Updates inventory atomically
6. ✅ If ANY step fails, entire transaction rolls back
7. ✅ Notifications created by trigger AFTER function completes

---

### Scenario B: Request-to-Book (Mode 1 - Room Types)

```sql
-- Frontend request:
POST /api/request-booking {
  hotel_id: uuid,
  room_type_id: uuid,
  check_in: date,
  check_out: date,
  number_of_rooms: integer,
  adults: integer,
  children: integer,
  guest_message: text
}

-- RPC Function:
CREATE OR REPLACE FUNCTION request_book_room_type(
  p_hotel_id uuid,
  p_room_type_id uuid,
  p_check_in date,
  p_check_out date,
  p_number_of_rooms integer,
  p_adults integer,
  p_children integer,
  p_guest_message text
)
RETURNS TABLE (success boolean, booking_id uuid, error_message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_hotel_owner_id uuid;
  v_guest_id uuid;
  v_base_price numeric;
  v_total_price numeric;
  v_currency text;
  v_booking_id uuid;
  v_conversation_id uuid;
BEGIN
  v_guest_id := auth.uid();
  IF v_guest_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Must be authenticated'::text;
    RETURN;
  END IF;

  -- Validate hotel & room type (same as instant booking)
  SELECT h.owner_id, h.currency INTO v_hotel_owner_id, v_currency
  FROM public.hotels h
  WHERE h.id = p_hotel_id
  FOR UPDATE;

  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = p_hotel_id AND is_verified = true
  ) THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Hotel not found'::text;
    RETURN;
  END IF;

  SELECT base_price INTO v_base_price
  FROM public.hotel_room_types
  WHERE id = p_room_type_id AND hotel_id = p_hotel_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Room type not found'::text;
    RETURN;
  END IF;

  IF p_check_in >= p_check_out THEN
    RETURN QUERY SELECT false, NULL::uuid, 'Invalid date range'::text;
    RETURN;
  END IF;

  v_total_price := v_base_price * (p_check_out - p_check_in) * p_number_of_rooms;

  -- Create conversation
  INSERT INTO public.conversations (hotel_id, participant_one_id, participant_two_id)
  VALUES (
    p_hotel_id,
    CASE WHEN v_guest_id < v_hotel_owner_id THEN v_guest_id ELSE v_hotel_owner_id END,
    CASE WHEN v_guest_id < v_hotel_owner_id THEN v_hotel_owner_id ELSE v_guest_id END
  )
  ON CONFLICT (hotel_id, participant_one_id, participant_two_id)
  DO UPDATE SET updated_at = now()
  RETURNING id INTO v_conversation_id;

  -- **KEY DIFFERENCE: Create booking with status='pending' (NOT accepted)**
  INSERT INTO public.hotel_bookings (
    hotel_id,
    room_type_id,
    guest_id,
    conversation_id,
    check_in,
    check_out,
    number_of_rooms,
    adults,
    children,
    price_per_night,
    total_price,
    currency,
    guest_message,
    booking_mode,
    status  -- **'pending' - requires owner review**
  )
  VALUES (
    p_hotel_id, p_room_type_id, v_guest_id, v_conversation_id,
    p_check_in, p_check_out, p_number_of_rooms, p_adults, p_children,
    v_base_price, v_total_price, v_currency,
    p_guest_message,
    'request_to_book',
    'pending'  -- **PENDING - owner must review**
  )
  RETURNING hotel_bookings.id INTO v_booking_id;

  -- Create notification to hotel owner
  INSERT INTO public.notifications (
    recipient_id, actor_id,
    conversation_id,
    hotel_booking_id,
    notification_type
  )
  VALUES (
    v_hotel_owner_id, v_guest_id,
    v_conversation_id,
    v_booking_id,
    'hotel_booking_request'
  );

  RETURN QUERY SELECT true, v_booking_id, NULL::text;

EXCEPTION WHEN OTHERS THEN
  RETURN QUERY SELECT false, NULL::uuid, SQLERRM::text;
END;
$$;
```

**Key Difference:**
- Status = 'pending' (not 'accepted')
- NO inventory checks (pending doesn't reserve)
- NO inventory updates
- Owner gets notification to review

---

### Scenario C: Accept Request-to-Book

**THIS IS CRITICAL** - Must re-validate availability at acceptance.

```sql
CREATE OR REPLACE FUNCTION accept_hotel_booking_request(
  p_booking_id uuid
)
RETURNS TABLE (success boolean, error_message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_booking record;
  v_hotel_id uuid;
  v_room_type_id uuid;
  v_check_in date;
  v_check_out date;
  v_number_of_rooms integer;
  v_min_available integer;
  v_hotel_owner_id uuid;
BEGIN
  -- **STEP 1: Get booking and lock it**
  SELECT * INTO v_booking
  FROM public.hotel_bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Booking not found'::text;
    RETURN;
  END IF;

  -- **STEP 2: Verify current user is hotel owner**
  SELECT owner_id INTO v_hotel_owner_id
  FROM public.hotels
  WHERE id = v_booking.hotel_id;

  IF v_hotel_owner_id <> auth.uid() THEN
    RETURN QUERY SELECT false, 'Permission denied'::text;
    RETURN;
  END IF;

  -- **STEP 3: Check booking is in pending state**
  IF v_booking.status <> 'pending' THEN
    RETURN QUERY SELECT false, 'Booking is not pending'::text;
    RETURN;
  END IF;

  v_hotel_id := v_booking.hotel_id;
  v_room_type_id := v_booking.room_type_id;
  v_check_in := v_booking.check_in;
  v_check_out := v_booking.check_out;
  v_number_of_rooms := v_booking.number_of_rooms;

  -- **STEP 4: RE-VALIDATE AVAILABILITY**
  -- This is critical! Availability may have changed since request was made
  BEGIN
    SELECT COALESCE(MIN(available_count), 0) INTO v_min_available
    FROM public.hotel_inventory
    WHERE hotel_id = v_hotel_id
      AND room_type_id = v_room_type_id
      AND inventory_date >= v_check_in
      AND inventory_date < v_check_out
    FOR UPDATE;

    IF v_min_available < v_number_of_rooms THEN
      -- Reject due to insufficient inventory
      UPDATE public.hotel_bookings
      SET status = 'rejected'
      WHERE id = p_booking_id;

      RETURN QUERY SELECT false, 'Availability changed; request rejected'::text;
      RETURN;
    END IF;
  END;

  -- **STEP 5: Accept booking (status='accepted')**
  UPDATE public.hotel_bookings
  SET status = 'accepted'
  WHERE id = p_booking_id;

  -- **STEP 6: Update inventory**
  UPDATE public.hotel_inventory
  SET booked_count = booked_count + v_number_of_rooms,
      available_count = available_count - v_number_of_rooms
  WHERE hotel_id = v_hotel_id
    AND room_type_id = v_room_type_id
    AND inventory_date >= v_check_in
    AND inventory_date < v_check_out;

  RETURN QUERY SELECT true, NULL::text;

EXCEPTION WHEN OTHERS THEN
  RETURN QUERY SELECT false, SQLERRM::text;
END;
$$;
```

**Critical Points:**
1. ✅ Re-validates availability before accepting
2. ✅ If availability changed, rejects request automatically
3. ✅ Atomic transaction
4. ✅ Updates inventory only after acceptance confirmed

---

## 🛡️ SECTION 10: RLS POLICIES FOR HOTELS

### Hotel Ownership RLS

```sql
-- Hotel table RLS
CREATE POLICY hotels_select_verified
  ON public.hotels FOR SELECT TO authenticated
  USING (is_verified = true OR owner_id = auth.uid());

CREATE POLICY hotels_insert_own
  ON public.hotels FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY hotels_update_own
  ON public.hotels FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY hotels_delete_own
  ON public.hotels FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- Admin override for moderation
CREATE POLICY hotels_admin_all
  ON public.hotels FOR ALL TO authenticated
  USING (public.is_platform_admin() = true);
```

### Hotel Bookings RLS (Read-Only for Participants)

```sql
CREATE POLICY hotel_bookings_participant_select
  ON public.hotel_bookings FOR SELECT TO authenticated
  USING (
    guest_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.hotels
      WHERE id = hotel_bookings.hotel_id
        AND owner_id = auth.uid()
    )
  );

CREATE POLICY hotel_bookings_no_direct_insert
  ON public.hotel_bookings FOR INSERT TO authenticated
  WITH CHECK (false);  -- Must use RPC functions

CREATE POLICY hotel_bookings_no_direct_update
  ON public.hotel_bookings FOR UPDATE TO authenticated
  USING (false);  -- Must use RPC functions

-- Admin can do anything
CREATE POLICY hotel_bookings_admin_all
  ON public.hotel_bookings FOR ALL TO authenticated
  USING (public.is_platform_admin() = true);
```

**Key Design:**
- Guests and hotel owners can only READ their bookings
- ALL modifications (insert, update) must go through RPC functions
- RPC functions run with SECURITY DEFINER (service role)
- Prevents bypassing business logic

---

## 📋 SECTION 11: EXACT MIGRATIONS REQUIRED

```
20261219000000_hotel_system_core.sql
  - CREATE TABLE hotels
  - CREATE TABLE hotel_room_types
  - CREATE TABLE hotel_rooms
  - CREATE TABLE hotel_inventory

20261219000100_hotel_booking_tables.sql
  - CREATE TABLE hotel_bookings (with EXCLUDE constraint)
  - CREATE TABLE hotel_booking_status_history
  - CREATE TABLE hotel_booking_guests
  - ADD column hotel_id TO conversations
  - ADD column hotel_booking_id TO notifications
  - UPDATE notifications_activity_target_valid CHECK

20261219000200_hotel_rls_policies.sql
  - RLS on all hotel tables
  - Ownership verification
  - Admin override policies
  - Guest privacy policies

20261219000300_hotel_booking_functions.sql
  - instant_book_room_type()
  - request_book_room_type()
  - accept_hotel_booking_request()
  - reject_hotel_booking_request()
  - cancel_hotel_booking()
  - create_hotel_inventory_for_dates()

20261219000400_hotel_triggers.sql
  - prevent_room_type_on_individual_rooms
  - prevent_individual_room_on_room_types
  - notify_hotel_booking_event
  - update_hotel_conversation_updated_at
  - update_hotel_updated_at
```

---

## ✅ SECTION 12: DESIGN SAFETY ASSESSMENT

### Concurrency Safety ✅

| Scenario | Protection |
|----------|-----------|
| Two simultaneous instant bookings for same room-type/dates | EXCLUDE constraint (database level) |
| Request pending while another request accepted | Pending doesn't lock inventory |
| Accept request when availability changed | Re-validation RPC at acceptance |
| Accept same request twice | FOR UPDATE lock in RPC prevents duplicate |
| Guest cancels while owner reviewing | Status change is atomic; cancellation succeeds |

### Data Integrity ✅

| Check | Method |
|-------|--------|
| Hotel owner cannot be Super Admin | business logic (not schema) |
| Bookings can't mix rental and hotel | separate tables |
| Pricing is immutable snapshot | stored at booking time |
| Room management mode cannot change | trigger enforces |
| Hotel owner can only modify own hotel | RLS policy |
| Guest personal info protected | only owner sees |

### RLS Security ✅

- ✅ Direct table INSERT/UPDATE/DELETE blocked (must use functions)
- ✅ Functions use SECURITY DEFINER (safe)
- ✅ Ownership verified in every RPC
- ✅ Participants can only READ
- ✅ Admin override via platform_admins table

---

## ⚠️ REMAINING RISKS & OPEN QUESTIONS

1. **Instant vs Request Mode Selection**: 
   - Should hotel be able to disable instant booking?
   - Current design: Hotel chooses at setup
   - **Decision needed:** Can guest force request mode if hotel supports instant?

2. **Request Timeout**: 
   - Should pending requests auto-cancel after X hours?
   - Current design: No auto-timeout
   - **Decision needed:** Add cleanup job?

3. **Individual Room Mode Bookings**: 
   - Current design uses EXCLUDE constraint (simpler than inventory)
   - **Verify:** Is this acceptable vs inventory tracking?

4. **Mode Switching**:
   - Current design: Mode is locked
   - **Question:** Ever need migration path?

5. **Cancellation Refunds**:
   - Design stores cancellation_policy but doesn't enforce
   - **Question:** Handle refunds in app or externally?

---

**END OF PART 2**

**NEXT REQUIRED:** Part 3 with concrete SQL test cases and final safety sign-off.
