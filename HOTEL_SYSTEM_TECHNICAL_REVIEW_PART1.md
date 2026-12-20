# LocaHome Hotel System - Second Technical Review
## PART 1: VERIFIED FINDINGS & SCHEMA ANALYSIS

**Date:** December 19, 2026  
**Review Type:** Deep Technical Verification Against Actual Source Code  
**Status:** DETAILED ANALYSIS IN PROGRESS

---

## 🔍 SECTION 1: VERIFIED EXISTING SCHEMA (From Actual Migrations)

### Properties Table (Base - 20261210000000)

```sql
CREATE TABLE public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  
  -- Basic info
  title text NOT NULL,
  description text,
  type text NOT NULL,  -- **CONSTRAINT: type = 'Rent' ONLY** 
  property_type text,  -- Apartment, House, Villa, Studio, Land, Commercial, Other
  
  -- Location
  city text,
  country text DEFAULT 'Morocco',  -- **Morocco or France ONLY**
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  location_verified boolean DEFAULT false,
  
  -- Physical
  area numeric(10, 2),  -- Square meters
  bedrooms integer,
  bathrooms integer,
  
  -- Images
  image text,  -- Legacy single image
  images text[] NOT NULL DEFAULT ARRAY[]::text[],  -- Array of URLs
  
  -- Pricing & Rental Terms
  price numeric(12, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'MAD',  -- **MAD or EUR ONLY**
  rental_period text,  -- daily, weekly, monthly, yearly
  
  -- Availability
  availability_status text DEFAULT 'pending',  -- pending, available, unavailable
  availability_start date,
  availability_end date,
  check_in_time time without time zone,
  check_out_time time without time zone,
  
  -- Moderation
  moderation_status text NOT NULL DEFAULT 'published',  -- published, hidden, removed
  is_verified boolean NOT NULL DEFAULT false,
  
  -- Timestamps
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- **CONSTRAINTS:**
  CONSTRAINT properties_type_allowed CHECK (type IN ('Rent')),  -- RENTAL ONLY
  CONSTRAINT properties_country_allowed CHECK (country IN ('Morocco', 'France')),
  CONSTRAINT properties_currency_allowed CHECK (currency IN ('MAD', 'EUR')),
  CONSTRAINT properties_rental_period_allowed CHECK (
    rental_period IS NULL OR rental_period IN ('daily', 'weekly', 'monthly', 'yearly')
  ),
  CONSTRAINT properties_moderation_status_allowed CHECK (
    moderation_status IN ('published', 'hidden', 'removed')
  )
);
```

**KEY FINDING:** Properties table is **rental-only** with hard constraint `type = 'Rent'`. Hotels CANNOT use this table.

---

### Profiles Table (20261216140000)

```sql
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text,
  phone text,
  country text NOT NULL DEFAULT 'Morocco',  -- Morocco or France
  city text,
  avatar_url text,
  roles text[] NOT NULL DEFAULT '{}'::text[],  -- Array of roles
  verified_at timestamptz,  -- Added later by trust migration
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- **CONSTRAINTS:**
  CONSTRAINT profiles_country_allowed CHECK (country IN ('Morocco', 'France')),
  CONSTRAINT profiles_roles_allowed CHECK (
    roles <@ ARRAY[
      'owner',
      'tenant',
      'buyer',
      'agent',
      'agency',
      'investor',
      'service_provider'
    ]::text[]
    AND array_position(roles, NULL) IS NULL
  )
);
```

**KEY FINDING:** No hotel-specific roles. Hotels will need new role: `'hotel_owner'`. This can be added to profiles.roles array without schema changes.

**⚠️ IMPORTANT:** Hotel owners CANNOT be Super Admins. This is enforced separately via platform_admins table.

---

### Conversations Table (20261216152000)

```sql
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid REFERENCES public.properties (id) ON DELETE SET NULL,  -- **NULLABLE - for rentals**
  participant_one_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  participant_two_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- **CONSTRAINTS:**
  CONSTRAINT conversations_participants_ordered CHECK (participant_one_id < participant_two_id),
  CONSTRAINT conversations_property_participants_unique UNIQUE (property_id, participant_one_id, participant_two_id)
);
```

**KEY FINDING:** property_id is **nullable** (ON DELETE SET NULL). This design allows extension.

**⚠️ CRITICAL ISSUE:** Current UNIQUE constraint `(property_id, participant_one_id, participant_two_id)` does NOT prevent multiple conversations with the same participants if property_id is NULL.

**DESIGN DECISION:** For hotels, add `hotel_id uuid` column instead of modifying property_id.

```sql
ALTER TABLE public.conversations ADD COLUMN hotel_id uuid REFERENCES hotels(id) ON DELETE SET NULL;
```

Then modify the unique constraint to handle both contexts.

---

### Messages Table (20261216152000)

```sql
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
```

**NO CHANGES NEEDED** - Works for both rental and hotel conversations via conversation_id.

---

### Rental Bookings Table (20261216165200)

**THIS IS THE CRITICAL TABLE** - Shows exactly how to build hotel_bookings.

```sql
CREATE TABLE public.rental_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties (id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
  
  check_in date NOT NULL,
  check_out date NOT NULL,
  
  rental_period text NOT NULL CHECK (rental_period IN ('daily', 'weekly', 'monthly', 'yearly')),
  unit_price numeric NOT NULL CHECK (unit_price > 0),
  total_price numeric NOT NULL CHECK (total_price > 0),
  currency text NOT NULL CHECK (currency IN ('MAD', 'EUR')),
  
  request_message text CHECK (request_message IS NULL OR char_length(request_message) <= 2000),
  
  status text NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
  
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  CONSTRAINT rental_bookings_dates_valid CHECK (check_in < check_out)
);

-- **CRITICAL CONSTRAINT FOR CONCURRENCY:**
ALTER TABLE public.rental_bookings
  ADD CONSTRAINT rental_bookings_accepted_no_overlap
  EXCLUDE USING gist (
    property_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&  -- '[)' means inclusive start, exclusive end
  )
  WHERE (status = 'accepted');
```

**KEY FINDINGS:**

1. ✅ Dates use `[)` range syntax: **check_in INCLUSIVE, check_out EXCLUSIVE**
2. ✅ EXCLUDE constraint prevents overlapping bookings at database level (atomic)
3. ✅ Applies ONLY to accepted bookings (pending don't reserve inventory)
4. ✅ Requires btree_gist extension

**⚠️ CRITICAL FOR HOTELS:** Pending requests DO NOT affect availability. Only ACCEPTED bookings are excluded.

---

### Notifications Table (20261216153000 + extended by 20261216165200)

**ORIGINAL:**
```sql
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
  message_id uuid NOT NULL UNIQUE REFERENCES public.messages (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CONSTRAINT notifications_distinct_participants CHECK (recipient_id <> actor_id)
);
```

**EXTENDED (by 20261216165200 for rental_bookings):**
```sql
-- Made conversation_id and message_id NULLABLE
ALTER TABLE public.notifications
  ALTER COLUMN conversation_id DROP NOT NULL,
  ALTER COLUMN message_id DROP NOT NULL,
  ADD COLUMN booking_id uuid REFERENCES public.rental_bookings (id) ON DELETE CASCADE,
  ADD COLUMN notification_type text NOT NULL DEFAULT 'message';

-- Now has constraint validating exactly one context:
CONSTRAINT notifications_activity_target_valid CHECK (
  (notification_type = 'message' AND conversation_id IS NOT NULL AND message_id IS NOT NULL AND booking_id IS NULL)
  OR 
  (notification_type IN ('booking_request', 'booking_accepted', 'booking_rejected', 'booking_cancelled', 'booking_completed')
   AND booking_id IS NOT NULL AND message_id IS NULL)
);
```

**KEY FINDING:** Notifications can reference EITHER messages OR bookings (mutually exclusive). This pattern works perfectly for hotels.

---

### Platform Admin & Verification (20261217120000)

```sql
CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_suspensions (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  suspended_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 1000),
  suspended_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_user_suspended()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_suspensions WHERE user_id = auth.uid()
  );
$function$;
```

**KEY FINDINGS:**

1. ✅ platform_admins verified via secure RLS functions
2. ✅ is_platform_admin() returns boolean - can be used in hotel RLS policies
3. ✅ Hotel owners CANNOT be in platform_admins table (enforced by logic, not schema)
4. ✅ Suspension system works for all users

---

## 🔐 SECTION 2: VERIFIED RLS POLICIES

### Existing Patterns

**Pattern 1: Ownership Check (Properties)**
```sql
CREATE POLICY properties_update_own
  ON public.properties
  AS PERMISSIVE FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());
```

**Pattern 2: Participant Check (Conversations)**
```sql
CREATE POLICY myhabitra_conversations_participant_select
  ON public.conversations FOR SELECT TO authenticated
  USING (participant_one_id = auth.uid() OR participant_two_id = auth.uid());
```

**Pattern 3: Participant Check with Guard (Restrictive)**
```sql
CREATE POLICY myhabitra_conversations_participant_select_guard
  ON public.conversations AS RESTRICTIVE FOR SELECT TO authenticated
  USING (participant_one_id = auth.uid() OR participant_two_id = auth.uid());
```

**Pattern 4: Admin Override (Moderation)**
```sql
CREATE POLICY protect_property_moderation() 
  -- Non-admins cannot change moderation_status
  IF NOT public.is_platform_admin() THEN raise exception;
```

**KEY FINDING:** Supabase uses **both PERMISSIVE and RESTRICTIVE** policies.
- PERMISSIVE: "allow if ANY match"
- RESTRICTIVE: "allow only if ALL match"

---

### Rental Bookings RLS

```sql
REVOKE ALL ON TABLE public.rental_bookings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rental_bookings TO authenticated;

CREATE POLICY rental_bookings_participant_select
  ON public.rental_bookings FOR SELECT TO authenticated
  USING (
    tenant_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.properties
      WHERE id = rental_bookings.property_id
        AND owner_id = auth.uid()
    )
  );

-- Plus RESTRICTIVE guard with identical logic
CREATE POLICY rental_bookings_participant_select_guard
  ON public.rental_bookings AS RESTRICTIVE FOR SELECT TO authenticated
  USING ( ... same logic ... );
```

**KEY FINDING:** Only participants (tenant or owner) can see bookings. No INSERT/UPDATE/DELETE via RLS - must use database functions.

---

## 📊 SECTION 3: BOOKING LIFECYCLE - VERIFIED EXACT IMPLEMENTATION

### Rental Booking Triggers (20261216165200)

The migrations show the **exact trigger design** for booking notifications:

```sql
CREATE OR REPLACE FUNCTION public.notify_rental_booking_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  property_owner_id uuid;
  event_type text;
  recipient_user_id uuid;
  actor_user_id uuid;
BEGIN
  SELECT property_row.owner_id INTO property_owner_id
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id;

  -- **INSERT = booking_request (tenant → owner)**
  IF TG_OP = 'INSERT' THEN
    event_type := 'booking_request';
    recipient_user_id := property_owner_id;  -- Owner gets notification
    actor_user_id := NEW.tenant_id;  -- Tenant made request
  
  -- **UPDATE with status change**
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    event_type := CASE NEW.status
      WHEN 'accepted' THEN 'booking_accepted'
      WHEN 'rejected' THEN 'booking_rejected'
      WHEN 'cancelled' THEN 'booking_cancelled'
      WHEN 'completed' THEN 'booking_completed'
      ELSE NULL
    END;
    recipient_user_id := NEW.tenant_id;  -- Tenant gets notification
    actor_user_id := property_owner_id;  -- Owner made decision
  ELSE
    RETURN NEW;  -- No status change, no notification
  END IF;

  IF event_type IS NOT NULL AND recipient_user_id <> actor_user_id THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id,
      conversation_id, message_id,
      booking_id, notification_type
    )
    VALUES (
      recipient_user_id, actor_user_id,
      NEW.conversation_id, NULL,
      NEW.id, event_type
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notify_rental_booking_events ON public.rental_bookings;
CREATE TRIGGER notify_rental_booking_events
  AFTER INSERT OR UPDATE OF status ON public.rental_bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_rental_booking_event();
```

**KEY FINDINGS:**

1. ✅ Notifications are created by TRIGGER (server-side only)
2. ✅ Check `NEW.status IS DISTINCT FROM OLD.status` (handles all transitions)
3. ✅ Different recipient based on operation: tenant vs owner
4. ✅ Only creates notification if actor ≠ recipient
5. ⚠️ **No validation of status transitions** - trigger doesn't prevent invalid transitions (e.g., accepted→pending)

---

### Occupancy Blocking Trigger

```sql
CREATE OR REPLACE FUNCTION public.prevent_occupancy_booking_overlap()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  property_owner_id uuid;
BEGIN
  -- Lock property row
  SELECT property_row.owner_id INTO property_owner_id
  FROM public.properties AS property_row
  WHERE property_row.id = NEW.property_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The rental property no longer exists' USING ERRCODE = '23503';
  END IF;

  -- Check occupancy periods don't overlap accepted bookings
  IF EXISTS (
    SELECT 1 FROM public.rental_bookings AS booking
    WHERE booking.property_id = NEW.property_id
      AND booking.status = 'accepted'
      AND booking.check_in <= NEW.end_date
      AND booking.check_out > NEW.start_date
  ) THEN
    RAISE EXCEPTION 'This occupancy period overlaps an accepted booking'
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS property_occupancy_reject_booking_overlap ON public.property_occupancy_periods;
CREATE TRIGGER property_occupancy_reject_booking_overlap
  BEFORE INSERT OR UPDATE OF property_id, start_date, end_date ON public.property_occupancy_periods
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_occupancy_booking_overlap();
```

**KEY FINDINGS:**

1. ✅ Uses `FOR UPDATE` lock on property row (atomic)
2. ✅ Prevents occupancy periods from blocking accepted bookings
3. ⚠️ This is for **owner-initiated blocking**, not booking conflicts
4. ✅ Uses same date logic: `check_in <= end_date AND check_out > start_date`

---

## 🛑 SECTION 4: CRITICAL FINDINGS & CORRECTIONS TO AUDIT

### Finding 1: Instant Booking CANNOT Happen in Current Rental System

**Current rental system is REQUEST-ONLY.**

The only booking mechanism is:
1. Tenant submits booking request (INSERT rental_booking with status='pending')
2. Owner reviews and sets status to 'accepted' or 'rejected'
3. Only when status='accepted' does EXCLUDE constraint activate

**There is NO instant booking flow** - all bookings require owner review.

**⚠️ For Hotels:** Need to design instant booking as separate database function that:
1. Checks inventory atomically
2. Creates booking with status='accepted' in single transaction
3. Triggers EXCLUDE constraint immediately
4. If fails, returns error (unavailable)

---

### Finding 2: Pending Bookings Don't Reserve Inventory

The EXCLUDE constraint applies **ONLY to status='accepted'** bookings.

**Implications:**
- Multiple pending requests can exist for same dates (safe - owner can reject)
- Pending requests don't prevent other pending requests
- Only when owner accepts does it block other bookings
- **This is intentional - owner needs flexibility to review all requests**

**For Hotels:** Same pattern can work, BUT request-to-book mode needs care:
- Request 1: pending for Dec 1-5 (doesn't block)
- Request 2: pending for Dec 1-5 (doesn't block - both exist)
- Request 1: accepted (now blocks Dec 1-5)
- Request 2: rejected (can be rejected because dates are now taken)
- **Re-validation at acceptance is REQUIRED**

---

### Finding 3: Notifications Table Constraint is VERY STRICT

```sql
CONSTRAINT notifications_activity_target_valid CHECK (
  (notification_type = 'message' AND conversation_id IS NOT NULL AND message_id IS NOT NULL AND booking_id IS NULL)
  OR 
  (notification_type IN (...booking types...) AND booking_id IS NOT NULL AND message_id IS NULL)
);
```

This means:
- **Cannot** create notification with both message_id and booking_id
- **Cannot** create notification with no context
- **Must** choose exactly one: message OR booking

**For Hotels:**  Can extend this:
```sql
CONSTRAINT notifications_activity_target_valid CHECK (
  (notification_type = 'message' AND conversation_id IS NOT NULL AND message_id IS NOT NULL 
   AND booking_id IS NULL AND hotel_booking_id IS NULL)
  OR 
  (notification_type IN (...rental booking types...) AND booking_id IS NOT NULL AND message_id IS NULL
   AND hotel_booking_id IS NULL)
  OR
  (notification_type IN (...hotel booking types...) AND hotel_booking_id IS NOT NULL AND message_id IS NULL
   AND booking_id IS NULL)
);
```

---

### Finding 4: Properties Table Cannot Be Used for Hotels

The properties table has **hard CHECK constraint**:
```sql
CONSTRAINT properties_type_allowed CHECK (type IN ('Rent'))
```

This is **not modifiable at runtime**. Hotels MUST use separate table.

---

### Finding 5: Currency is Per-Property, Not Per-Booking

Looking at rental_bookings:
- Saves unit_price, total_price, currency AS SNAPSHOT at booking time
- If property price changes, booking keeps old price
- This is **CORRECT - immutable booking record**

**For Hotels:** Same pattern. Hotel sets price_per_night at hotel/room level, but booking saves price snapshot.

---

### Finding 6: Conversation Unique Constraint is Problematic

```sql
CONSTRAINT conversations_property_participants_unique 
  UNIQUE (property_id, participant_one_id, participant_two_id)
```

With nullable property_id, multiple conversations with SAME two people can exist if property_id is NULL.

**For Hotels:** Need different approach:
```sql
-- Make sure only ONE conversation per pair PER PROPERTY (or hotel)
ALTER TABLE conversations ADD CONSTRAINT conversations_property_participants_unique 
  UNIQUE (property_id, participant_one_id, participant_two_id) 
  WHERE property_id IS NOT NULL;

ALTER TABLE conversations ADD CONSTRAINT conversations_hotel_participants_unique 
  UNIQUE (hotel_id, participant_one_id, participant_two_id) 
  WHERE hotel_id IS NOT NULL;
```

---

## 📋 SECTION 5: TRANSACTION CONCURRENCY ANALYSIS

### How Rental Instant Booking (if it existed) Would Work

Based on the EXCLUDE constraint pattern:

```
1. Frontend requests booking (not implemented - but would be):
   POST /api/instant-booking { property_id, check_in, check_out, tenant_id }

2. Backend function (must be RPC, not direct INSERT):
   BEGIN TRANSACTION
     - Lock property row (FOR UPDATE)
     - Check availability_status = 'available'
     - INSERT INTO rental_bookings (status='accepted') 
       -- This triggers EXCLUDE constraint check
       -- If overlaps with other accepted booking → constraint violation → rollback
     - If INSERT succeeds → commit → booking confirmed
     - If constraint fails → rollback → error to frontend
   END TRANSACTION

3. EXCLUDE constraint does atomic check at database level
   - daterange(check_in, check_out, '[)') WITH && checks for overlaps
   - '[)' means [check_in, check_out) - inclusive start, exclusive end
```

**This design PREVENTS race conditions** because:
- Database serializes constraint check
- Two concurrent inserts cannot both succeed for overlapping dates
- One will get constraint violation and rollback
- Winner gets the booking, loser gets error

---

### Room Inventory Concurrency for Hotels

This is MORE COMPLEX because inventory is SEPARATE from bookings.

**Current Rental Approach (working):**
- No inventory table
- Just check for overlaps with existing accepted bookings
- EXCLUDE constraint handles conflicts

**Hotel Approach Needed:**
Two options:

**Option A: Like Rentals (Room-Type Quantity)**
```sql
-- Rooms: quantity 3 Standard rooms
-- Query: SELECT available FROM hotel_inventory 
-- WHERE hotel_id=X AND inventory_date BETWEEN check_in AND check_out-1
-- AND available > 0

-- **PROBLEM:** Multiple dates = multiple rows = must check ALL
-- **SOLUTION:** Use aggregate in RPC

CREATE OR REPLACE FUNCTION book_hotel_room_type(...)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  BEGIN
    -- Lock all inventory rows for this room type during stay
    -- (using SKIP LOCKED, then SELECT ... FOR UPDATE)
    
    -- Check if enough rooms available for entire stay
    -- (all check_in through check_out-1 dates)
    
    IF NOT enough_available THEN
      RAISE EXCEPTION 'Insufficient inventory';
    END IF;
    
    -- Atomically:
    -- 1. Create booking with status='accepted'
    -- 2. Update inventory (decrement available, increment booked)
    
    INSERT INTO hotel_bookings (status='accepted', ...) VALUES (...);
    UPDATE hotel_inventory SET booked_count = booked_count + 1 
      WHERE ...;
    
    RETURN booking_id;
  EXCEPTION WHEN UNIQUE_VIOLATION THEN
    RAISE EXCEPTION 'Room type unavailable for these dates';
  END;
END;
$$;
```

**Option B: Like Individual Rooms (Specific Room)**
```sql
-- Use EXCLUDE constraint (like rentals):
ALTER TABLE hotel_bookings
  ADD CONSTRAINT hotel_bookings_room_no_overlap
  EXCLUDE USING gist (
    hotel_id WITH =,
    room_id WITH =,
    daterange(check_in, check_out, '[)') WITH &&
  )
  WHERE (status = 'accepted');

-- Simpler: Just INSERT and let constraint handle it
INSERT INTO hotel_bookings (status='accepted', ...) 
VALUES (...);
-- If overlaps existing accepted booking for same room → constraint violation
```

---

## 🔧 SECTION 6: EXACT BOOKING LIFECYCLE DEFINITION

### Valid Status Transitions

Based on rental_bookings implementation:

```
pending  --[owner accepts]--> accepted  --[stays complete]--> completed
  |                                |
  |--[owner rejects]----> rejected  |
  |                                |
  |--[tenant cancels]----> cancelled
  |
  +--[timeout]--> cancelled (needs separate cleanup)

accepted --[tenant/owner cancels]--> cancelled
       |
       +--[natural expiry]--> completed

rejected  (terminal state)
cancelled (terminal state)
completed (terminal state)
```

**Rules:**
1. pending → accepted: Only by owner
2. pending → rejected: Only by owner
3. pending → cancelled: Tenant can cancel anytime
4. accepted → completed: Automatic (after check-out) OR manual (admin)
5. accepted → cancelled: Can happen (needs re-validation at cancellation)
6. rejected → (no transitions)
7. cancelled → (no transitions)
8. completed → (no transitions)

**⚠️ Current System:** No validation of transitions in trigger. Must add.

---

## 📝 SECTION 7: REQUIRED NEW TABLES FOR HOTELS

Based on corrected analysis:

### Table 1: hotels
```sql
CREATE TABLE public.hotels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  
  -- Basic info
  name text NOT NULL,
  description text,
  hotel_type text NOT NULL,  -- hotel, riad, guesthouse, resort, boutique, etc.
  
  -- Location
  country text NOT NULL,  -- Morocco or France
  city text NOT NULL,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  
  -- Contact
  email text,
  phone text,
  website text,
  
  -- Images
  image text,  -- Primary image
  images text[] DEFAULT ARRAY[]::text[],  -- Gallery
  
  -- Operations
  currency text NOT NULL,  -- MAD or EUR
  booking_mode text NOT NULL,  -- instant | request_to_book | both
  room_management_mode text NOT NULL,  -- room_types | individual_rooms (choose ONE)
  check_in_time time without time zone,
  check_out_time time without time zone,
  
  -- Terms
  min_stay_nights integer,
  cancellation_policy text,  -- flexible | moderate | strict | custom
  
  -- Status
  is_verified boolean DEFAULT false,
  is_suspended boolean DEFAULT false,
  moderation_status text DEFAULT 'pending',  -- pending | approved | rejected | suspended
  
  -- Business
  business_registration text,
  tax_id text,
  payout_method text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT hotels_country_allowed CHECK (country IN ('Morocco', 'France')),
  CONSTRAINT hotels_currency_allowed CHECK (currency IN ('MAD', 'EUR')),
  CONSTRAINT hotels_booking_mode_allowed CHECK (booking_mode IN ('instant', 'request_to_book', 'both')),
  CONSTRAINT hotels_room_management_mode_allowed CHECK (room_management_mode IN ('room_types', 'individual_rooms')),
  CONSTRAINT hotels_moderation_status_allowed CHECK (moderation_status IN ('pending', 'approved', 'rejected', 'suspended')),
  CONSTRAINT hotels_cancellation_policy_allowed CHECK (cancellation_policy IN ('flexible', 'moderate', 'strict', 'custom'))
);

CREATE INDEX hotels_owner_id_idx ON public.hotels (owner_id);
CREATE INDEX hotels_country_city_idx ON public.hotels (country, city);
CREATE INDEX hotels_moderation_status_idx ON public.hotels (moderation_status);
```

**To be continued in PART 2...**
