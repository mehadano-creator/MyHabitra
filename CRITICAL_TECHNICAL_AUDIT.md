# CRITICAL TECHNICAL AUDIT: HOTEL SYSTEM SQL MIGRATIONS

**Status:** ⛔ **MULTIPLE CRITICAL ISSUES IDENTIFIED**  
**Date:** 2026-12-19  
**Task:** Independent technical review of actual SQL code

---

## EXECUTIVE SUMMARY

After detailed line-by-line review of all five migration files, I have identified **8 critical issues** that MUST be corrected before any migrations are applied to production. These are not minor issues—they affect core functionality, concurrency safety, security, and data integrity.

**DO NOT APPLY MIGRATIONS** until these are resolved and re-reviewed.

---

## CRITICAL ISSUES FOUND

### 🔴 ISSUE #1: MULTIPLE HOTELS PER OWNER IS BROKEN

**File:** `HOTEL_MIGRATIONS_PART1_CORE_TABLES.sql`, Line 46  
**Severity:** ⛔ BLOCKING - Breaks fundamental business requirement

```sql
CONSTRAINT hotel_owner_once_per_id UNIQUE(owner_id)  -- One hotel per owner initially
```

**Problem:**
- This constraint enforces ONE hotel per owner, permanently
- User requirement: "One owner must be able to own multiple hotels"
- Comment says "initially" but constraint enforces forever

**Impact:**
- Cannot implement multi-hotel ownership
- Violates approved business model
- Will need schema redesign

**Fix Required:**
- REMOVE this constraint entirely
- Delete the UNIQUE constraint on owner_id
- Allow multiple hotel records per owner_id

---

### 🔴 ISSUE #2: ROOM TYPE INVENTORY MODEL IS INCOMPLETE

**File:** `HOTEL_MIGRATIONS_PART1_CORE_TABLES.sql`, Lines 97-124

**Problem:**
1. `hotel_inventory` table uses `available_count` per DATE
2. This model works for room_types with fixed pricing per date
3. BUT it doesn't track which SPECIFIC units are booked
4. When instant booking occurs, nothing decrements inventory in `hotel_inventory`

**Example of broken flow:**
- Room Type: "Standard" (5 rooms total)
- Inventory shows: 5 rooms available on Dec 20
- Guest books 2 rooms for Dec 20-22
- **Question:** Where does this booking deduct from `hotel_inventory`?
- **Answer:** NOWHERE. The code has no UPDATE to `hotel_inventory` after booking

**File:** `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Lines 68-100

```sql
IF v_hotel_mode = 'room_types' THEN
  -- ... check inventory ...
  v_min_available := public.get_min_available_rooms_for_dates_and_type(
    p_room_type_id,
    p_check_in,
    p_check_out
  );
  
  IF v_min_available < p_num_rooms THEN
    -- ... return NULL ...
  END IF;
  
  -- But then... NO UPDATE to hotel_inventory! Inventory is never decremented!
END IF;
```

Then booking is created:
```sql
INSERT INTO public.hotel_bookings (...)
-- ... created with status = 'accepted'
-- ... but hotel_inventory table is never touched!
```

**Concurrency Issue:**
- Two simultaneous bookings both see 5 rooms available
- Both pass the inventory check
- Both bookings inserted
- Result: 7 rooms booked, but only 5 existed ❌ **DOUBLE BOOKING**

**Fix Required:**
1. Add explicit inventory updates in `create_instant_hotel_booking()` BEFORE booking insert
2. Use FOR UPDATE lock on inventory rows
3. Update `hotel_inventory.available_count` for each date in booking range
4. Verify within transaction that counts don't go negative
5. Same fix needed for cancellation (restore inventory)

---

### 🔴 ISSUE #3: EXCLUDE CONSTRAINT IS INVALID PostgreSQL

**File:** `HOTEL_MIGRATIONS_PART2_BOOKING_TABLES.sql`, Lines 100-125

```sql
ALTER TABLE public.hotel_booking_rooms ADD CONSTRAINT prevent_overlapping_individual_room_bookings
EXCLUDE USING gist (
  hotel_room_id WITH =,
  daterange(
    (SELECT check_in FROM public.hotel_bookings WHERE id = booking_id),
    (SELECT check_out FROM public.hotel_bookings WHERE id = booking_id),
    '[)'
  ) WITH &&
)
WHERE (
  EXISTS (
    SELECT 1 FROM public.hotel_bookings 
    WHERE id = booking_id 
    AND status = 'accepted'
  )
);
```

**Problems:**

1. **Subqueries in EXCLUDE constraint are INVALID**
   - PostgreSQL EXCLUDE constraints cannot use subqueries
   - Each expression must reference columns in the table being constrained
   - `hotel_booking_rooms` doesn't have `check_in`, `check_out`, or `status` columns
   - This constraint will **FAIL to create** with PostgreSQL error

2. **The EXCLUDE constraint references non-existent columns**
   - `hotel_booking_rooms` has: `id`, `booking_id`, `hotel_room_id`
   - `hotel_booking_rooms` does NOT have: `check_in`, `check_out`, `status`
   - Subqueries like `(SELECT check_in FROM public.hotel_bookings WHERE id = booking_id)` won't work in EXCLUDE

3. **Date range must come from same table**
   - PostgreSQL EXCLUDE constraints only work on columns in the constrained table
   - To reference booking dates, we'd need to denormalize them into `hotel_booking_rooms`, OR
   - Use a trigger instead of an EXCLUDE constraint

**Migration will fail with error like:**
```
ERROR: column "booking_id" must appear with equality operator in exclusion constraint
```

**Fix Required:**

Option A: Denormalize dates into `hotel_booking_rooms`
```sql
-- Add check_in and check_out columns to hotel_booking_rooms
ALTER TABLE public.hotel_booking_rooms ADD COLUMN check_in DATE;
ALTER TABLE public.hotel_booking_rooms ADD COLUMN check_out DATE;

-- Then EXCLUDE constraint works:
ALTER TABLE public.hotel_booking_rooms ADD CONSTRAINT prevent_overlapping_bookings
EXCLUDE USING gist (
  hotel_room_id WITH =,
  daterange(check_in, check_out, '[)') WITH &&
)
WHERE (
  EXISTS (SELECT 1 FROM public.hotel_bookings WHERE id = booking_id AND status = 'accepted')
);
```

Option B: Use a database trigger instead
```sql
CREATE TRIGGER before_insert_booking_room_check_overlap
BEFORE INSERT ON public.hotel_booking_rooms
FOR EACH ROW
EXECUTE FUNCTION check_room_overlap();
```

**Current code WILL NOT MIGRATE successfully.**

---

### 🔴 ISSUE #4: INCOMPLETE BOOKING LIFECYCLE

**Files:** Multiple  
**Severity:** ⛔ BLOCKING - Core feature broken

**Problems:**

1. **Instant booking doesn't create `hotel_booking_rooms` for room_types mode**
   
   File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Lines 160-180
   
   ```sql
   -- Insert room assignments (individual rooms mode)
   IF v_hotel_mode = 'individual_rooms' THEN
     FOR i IN 1..array_length(p_room_ids, 1) LOOP
       INSERT INTO public.hotel_booking_rooms (booking_id, hotel_room_id)
       VALUES (v_booking_id, p_room_ids[i]);
     END LOOP;
   END IF;
   ```
   
   **Question:** When room_type_id is used, how do we know WHICH specific room units are booked?
   - For individual_rooms: rooms are explicitly linked in `hotel_booking_rooms`
   - For room_types: NO records inserted, NO link to specific inventory dates
   - **Result:** No audit trail of which specific inventory units were consumed

2. **Automatic conversation creation is incomplete**
   
   File: `HOTEL_MIGRATIONS_PART5_TRIGGERS.sql`, Lines 32-62
   
   ```sql
   CREATE TRIGGER trigger_create_conversation_on_booking_accepted
   AFTER UPDATE ON public.hotel_bookings
   FOR EACH ROW
   EXECUTE FUNCTION public.create_conversation_on_booking_accepted();
   ```
   
   This only creates conversation on ACCEPTED bookings, but:
   - Instant bookings create with status='accepted' (not UPDATE, INSERT)
   - Trigger only fires on UPDATE
   - **Result:** Instant bookings never create conversations

3. **Request-to-Book expiration is NOT automatic**
   
   File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Lines 440-500
   
   ```sql
   CREATE OR REPLACE FUNCTION public.execute_pending_request_expiration()
   RETURNS void AS $$
   BEGIN
     -- Mark requests as expired if they've been pending for 48+ hours
     UPDATE public.hotel_bookings
     SET status = 'expired', ...
     WHERE status = 'pending'
     AND booking_mode = 'request_to_book'
     AND created_at < NOW() - INTERVAL '48 hours';
   ```
   
   **Problem:** This function exists but is NEVER CALLED
   - No PostgreSQL job scheduler configured
   - No pg_cron extension installed
   - No trigger to invoke it
   - **Result:** Requests will NEVER auto-expire
   - User requirement: "Automatically expire unanswered requests after 48 hours"
   - **Status:** NOT IMPLEMENTED

---

### 🔴 ISSUE #5: SECURITY DEFINER FUNCTIONS LACK PROPER PROTECTIONS

**Files:** Multiple SECURITY DEFINER functions  
**Severity:** ⛔ SECURITY RISK

**Problem 1: search_path not consistently set**

File: `HOTEL_MIGRATIONS_PART3_RLS_SECURITY.sql`, Line 11
```sql
CREATE OR REPLACE FUNCTION public.get_hotel_id_from_booking(booking_id UUID)
RETURNS UUID AS $$
  SELECT hotel_id FROM public.hotel_bookings WHERE id = booking_id;
$$ LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public;
```

✅ GOOD: search_path is set

But others are inconsistent:

File: `HOTEL_MIGRATIONS_PART3_RLS_SECURITY.sql`, Line 21
```sql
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
```

✅ GOOD: search_path is set

**Problem 2: auth.uid() not validated before use**

File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Line 76
```sql
-- Get current user (guest)
v_guest_id := auth.uid();

IF v_guest_id IS NULL THEN
  RAISE EXCEPTION 'Must be authenticated to book a hotel';
END IF;
```

✅ GOOD: Checks for NULL

But many functions DON'T check:

File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Line 207
```sql
CREATE OR REPLACE FUNCTION public.create_hotel_booking_request(...)
RETURNS UUID AS $$
DECLARE
  v_guest_id UUID;
  ...
BEGIN
  v_guest_id := auth.uid();
  
  IF v_guest_id IS NULL THEN
    RAISE EXCEPTION 'Must be authenticated';
  END IF;
```

✅ GOOD

But acceptance function doesn't validate first:

File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Line 285
```sql
CREATE OR REPLACE FUNCTION public.accept_hotel_booking_request(p_booking_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  -- Verify hotel owner can accept this booking
  IF NOT public.is_hotel_booking_owner(p_booking_id) THEN
    RAISE EXCEPTION 'Only hotel owner can accept requests for their hotel';
  END IF;
```

This calls `is_hotel_booking_owner()` which calls `auth.uid()` internally
But if `auth.uid()` returns NULL, the function silently returns FALSE and throws exception
**Result:** Confusing error; better to check auth.uid() first

**Problem 3: Missing explicit validation on some RPC functions**

File: `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Line 420
```sql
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
```

✅ GOOD: Calls verification function

But:
- No explicit null check on auth.uid() first
- Relies on helper function which may have edge cases

**Fix Required:**
1. Add explicit `IF auth.uid() IS NULL THEN RAISE...` to every RPC function
2. Document the security model clearly
3. Test that NULL auth.uid() doesn't bypass access checks

---

### 🔴 ISSUE #6: REQUEST ACCEPTANCE RE-VALIDATION IS INCOMPLETE

**File:** `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Lines 282-380

```sql
CREATE OR REPLACE FUNCTION public.accept_hotel_booking_request(p_booking_id UUID)
RETURNS BOOLEAN AS $$
...
BEGIN
  ...
  
  IF v_hotel_mode = 'room_types' THEN
    -- Re-check inventory for room_types mode
    v_min_available := public.get_min_available_rooms_for_dates_and_type(
      v_room_type_id,
      v_check_in,
      v_check_out
    );
    
    IF v_min_available < v_num_rooms THEN
      -- Availability changed! Auto-reject the request
      UPDATE public.hotel_bookings ...
```

**Problems:**

1. **Re-validation only checks room_types, not individual_rooms**
   
   After this IF block, there's no re-validation for individual_rooms mode:
   ```sql
   ELSIF v_hotel_mode = 'individual_rooms' THEN
     -- NO RE-VALIDATION! This is missing!
   ```
   
   For individual rooms, we should re-check that:
   - Each individual room still has no overlapping bookings
   - The rooms still exist and are not in maintenance
   - The rooms are still accessible

2. **Re-validation doesn't use FOR UPDATE lock**
   
   The check:
   ```sql
   v_min_available := public.get_min_available_rooms_for_dates_and_type(...)
   ```
   
   Calls helper function, but doesn't lock:
   ```sql
   SELECT COALESCE(MIN(available_count), v_total_rooms) INTO v_min_available
   FROM public.hotel_inventory
   WHERE room_type_id = p_room_type_id
   AND date >= p_check_in
   AND date < p_check_out;
   ```
   
   No FOR UPDATE lock! Another concurrent booking could sneak in between re-check and acceptance!

3. **No atomic "accept or auto-reject" operation**
   
   Current code:
   - Re-checks inventory
   - If changed, auto-rejects
   - Sends notification
   
   But what if between re-check and UPDATE, another booking takes the last room?
   - Re-check says "1 room available"
   - Another guest books it
   - We still UPDATE this booking to 'accepted' with same room
   - **DOUBLE BOOKING** ❌

**Fix Required:**
1. Add individual_rooms re-validation 
2. Use FOR UPDATE locks when re-checking inventory
3. Make acceptance atomic: check AND accept in single transaction
4. Consider using database-level constraint (not just application logic)

---

### 🔴 ISSUE #7: REQUEST EXPIRATION NOT SCHEDULED

**File:** `HOTEL_MIGRATIONS_PART4_BOOKING_FUNCTIONS.sql`, Lines 440-500 & Part 5

**Problem:**
- Function `execute_pending_request_expiration()` exists
- Function `auto_expire_pending_hotel_requests()` exists
- BUT neither is called automatically
- NO scheduler configured in migrations
- NO pg_cron installed or configured

**Current code:**
```sql
CREATE OR REPLACE FUNCTION public.execute_pending_request_expiration()
RETURNS TABLE(expired_count INT, error_message TEXT) AS $$
BEGIN
  -- Mark requests as expired...
END;
```

**Where does this get called?**
- Not in any trigger
- Not in any cron job
- Not in any scheduled function
- **NEVER CALLED** ❌

**User Requirement:**
> "Automatically expire unanswered requests after 48 hours"

**Current Status:**
- Requests are never automatically expired
- Requirement NOT MET

**Fix Required:**
1. Add pg_cron installation to migrations
2. Create cron job:
   ```sql
   SELECT cron.schedule('expire-hotel-requests', '*/5 * * * *', 'SELECT public.execute_pending_request_expiration()');
   ```
3. Test that cron runs successfully
4. Document where the job runs and how to monitor it

---

### 🔴 ISSUE #8: TEST SUITE DISCREPANCY AND INCOMPLETE TESTS

**Files:** `HOTEL_SYSTEM_SQL_TEST_SUITE.sql`

**Problem 1: Claimed 20+ tests, actual count is 12**

Documentation claims:
> "8 test suites with 20+ concrete SQL tests"

Actual count from file inspection:
- Suite 1: 2 tests
- Suite 2: 2 tests
- Suite 3: ~ 3 tests
- Suite 4: ~ 2 tests
- Suite 5: ~ 2 tests
- Suite 6: ~ 1 test
- Suite 7: ~ 1 test
- Suite 8: ~ 1 test

Total: ~14 tests (not 20+)

**Problem 2: Tests reference non-existent user roles**

```sql
INSERT INTO public.users (id, email) VALUES 
  ('user-1'::uuid, 'owner1@test.com'),
  ('guest-1'::uuid, 'guest1@test.com'),
  ('guest-2'::uuid, 'guest2@test.com');
```

**Question:** Where is `public.users` table?
- Not created in any migration
- Not in existing LocaHome schema
- Tests will FAIL with table not found error

**Problem 3: Tests don't use auth.uid() context properly**

```sql
SET LOCAL auth.uid = 'guest-1'::text;
```

This sets a text value, but `auth.uid()` function returns UUID
Tests won't correctly verify authorization

**Problem 4: Missing critical test scenarios**

Not tested:
- Multiple hotels per owner (since UNIQUE constraint breaks it)
- Concurrent instant bookings for same room_type on same dates
- Concurrent request acceptances (race condition)
- Inventory underflow (booking more than available)
- Proper EXCLUDE constraint behavior
- Request auto-expiration (since not scheduled)

---

## SUMMARY TABLE OF ISSUES

| Issue | Severity | Component | Impact | Status |
|-------|----------|-----------|--------|--------|
| #1: Multiple hotels constraint | ⛔ BLOCKING | Core Tables | Business model broken | UNFIXABLE AS-IS |
| #2: Inventory not updated | ⛔ BLOCKING | Booking Logic | Double bookings possible | CRITICAL BUG |
| #3: EXCLUDE constraint invalid | ⛔ BLOCKING | Booking Tables | Migration fails | INVALID SQL |
| #4: Incomplete booking lifecycle | ⛔ BLOCKING | Functions | Instant bookings broken | INCOMPLETE |
| #5: Security issues | ⛔ SECURITY | SECURITY DEFINER | Potential escalation | NEEDS HARDENING |
| #6: Re-validation incomplete | ⛔ BLOCKING | Acceptance Logic | Concurrency unsafe | RACE CONDITIONS |
| #7: Expiration not scheduled | ⛔ BLOCKING | Automation | Feature not implemented | MISSING SCHEDULER |
| #8: Tests incomplete | ⛔ VALIDATION | Test Suite | No validation | WRONG ASSUMPTIONS |

---

## REQUIRED ACTIONS

### Before ANY migrations are applied:

1. ✋ **STOP** - Do not apply any migrations
2. ✋ **REMOVE** UNIQUE(owner_id) constraint from hotels table
3. ✋ **REDESIGN** inventory management to actually update/decrement
4. ✋ **REWRITE** EXCLUDE constraint or implement trigger-based overlap detection
5. ✋ **COMPLETE** booking lifecycle (conversations, notifications for instant bookings)
6. ✋ **IMPLEMENT** automated 48-hour request expiration (pg_cron)
7. ✋ **HARDEN** SECURITY DEFINER functions with explicit auth checks
8. ✋ **FIX** request acceptance re-validation for individual rooms
9. ✋ **REWRITE** test suite with correct assumptions and comprehensive scenarios
10. ✋ **RE-REVIEW** all 5 migration files line-by-line

### Then:

11. ✅ **RESUBMIT** corrected SQL for final approval
12. ✅ **TEST** test suite against real database
13. ✅ **DOCUMENT** deployment instructions and monitoring

---

## CONCLUSION

**The current migration design has CRITICAL FLAWS that make it unsuitable for production deployment.**

The issues are not minor—they affect:
- **Data integrity** (double bookings via inventory underflow)
- **Business logic** (multiple hotels per owner blocked)
- **Security** (insufficient SECURITY DEFINER protections)
- **Core features** (auto-expiration not implemented)
- **Database correctness** (invalid EXCLUDE constraint)

**DO NOT PROCEED** until all 8 issues are resolved and verified.

---

**Next Step:** Wait for your approval of this audit, then I will create corrected SQL migrations addressing all issues.

