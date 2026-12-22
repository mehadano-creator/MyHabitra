-- ============================================================================
-- MIGRATION 2: HOTEL BOOKING TABLES & EXTEND MESSAGING
-- File: 20261219000100_hotel_booking_tables.sql
-- ============================================================================
-- Purpose: Create hotel booking structures, extend conversations/notifications
-- LocaHome Requirements: Separate from rental bookings, MAD currency only
-- ============================================================================

BEGIN;

-- ============================================================================
-- TABLE: hotel_bookings
-- Purpose: Hotel reservations (atomic, with concurrent safeguards)
-- ============================================================================
CREATE TABLE public.hotel_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  guest_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Booking dates (check_in inclusive, check_out exclusive per LocaHome standard)
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  
  -- Guest details
  num_adults INT NOT NULL CHECK (num_adults > 0),
  num_children INT NOT NULL DEFAULT 0 CHECK (num_children >= 0),
  num_rooms INT NOT NULL CHECK (num_rooms > 0),
  
  -- Booking status lifecycle
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending',           -- Waiting for acceptance (request-to-book mode only)
    'accepted',          -- Confirmed (instant or accepted request)
    'rejected',          -- Owner declined request
    'expired',           -- 48-hour request timeout
    'cancelled',         -- Guest or owner cancelled
    'checked_in',        -- Guest checked in
    'checked_out'        -- Booking complete
  )),
  
  -- Booking mode
  booking_mode TEXT NOT NULL CHECK (booking_mode IN ('instant', 'request_to_book')),
  
  -- Room selection (depending on hotel mode)
  -- For room_types mode: room_type_id is set
  -- For individual_rooms mode: individual room_ids are stored in hotel_booking_rooms table
  room_type_id UUID REFERENCES public.hotel_room_types(id) ON DELETE SET NULL,
  
  -- Pricing snapshot (frozen at booking time, MAD only)
  price_per_night DECIMAL(10, 2) NOT NULL CHECK (price_per_night >= 0),
  num_nights INT NOT NULL GENERATED ALWAYS AS (check_out - check_in) STORED CHECK (num_nights > 0),
  subtotal DECIMAL(12, 2) NOT NULL GENERATED ALWAYS AS (
    price_per_night * (check_out - check_in)
  ) STORED,
  taxes_and_fees DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (taxes_and_fees >= 0),
  total_price DECIMAL(12, 2) NOT NULL CHECK (total_price >= subtotal),
  currency TEXT NOT NULL DEFAULT 'MAD' CHECK (currency = 'MAD'),
  
  -- Cancellation policy snapshot
  cancellation_policy TEXT DEFAULT 'flexible',  -- flexible, moderate, strict
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  rejected_at TIMESTAMP WITH TIME ZONE,
  expired_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::JSONB,
  
  CONSTRAINT valid_dates CHECK (check_out > check_in),
  CONSTRAINT total_price_valid CHECK (total_price >= taxes_and_fees)
);

CREATE INDEX idx_hotel_bookings_hotel_id ON public.hotel_bookings(hotel_id);
CREATE INDEX idx_hotel_bookings_guest_id ON public.hotel_bookings(guest_id);
CREATE INDEX idx_hotel_bookings_status ON public.hotel_bookings(status);
CREATE INDEX idx_hotel_bookings_dates ON public.hotel_bookings(check_in, check_out);
CREATE INDEX idx_hotel_bookings_hotel_dates ON public.hotel_bookings(hotel_id, check_in, check_out);

-- ============================================================================
-- CONCURRENCY: EXCLUDE Constraint for Individual Rooms
-- Purpose: Prevent overlapping confirmed reservations for same individual room
-- Uses half-open date range '[)' (check_in inclusive, check_out exclusive)
-- ============================================================================
CREATE TABLE public.hotel_booking_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.hotel_bookings(id) ON DELETE CASCADE,
  hotel_room_id UUID NOT NULL REFERENCES public.hotel_rooms(id) ON DELETE CASCADE,
  
  CONSTRAINT booking_room_once_per_booking UNIQUE(booking_id, hotel_room_id)
);

CREATE INDEX idx_hotel_booking_rooms_booking_id ON public.hotel_booking_rooms(booking_id);
CREATE INDEX idx_hotel_booking_rooms_room_id ON public.hotel_booking_rooms(hotel_room_id);

-- EXCLUDE Constraint on the joined view to prevent overlapping bookings
-- This triggers only for status = 'accepted' (confirmed reservations)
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

-- ============================================================================
-- TABLE: hotel_booking_guests
-- Purpose: Guest information for each booking
-- ============================================================================
CREATE TABLE public.hotel_booking_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.hotel_bookings(id) ON DELETE CASCADE,
  
  -- Guest information
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  country TEXT,
  
  -- Identity for special requests
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,  -- Primary contact
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hotel_booking_guests_booking_id ON public.hotel_booking_guests(booking_id);

-- ============================================================================
-- TABLE: hotel_booking_status_history
-- Purpose: Audit trail of booking status transitions
-- ============================================================================
CREATE TABLE public.hotel_booking_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.hotel_bookings(id) ON DELETE CASCADE,
  
  -- Status transition
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  
  -- Who made the change and why
  changed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_role TEXT,  -- 'guest', 'hotel_owner', 'platform_admin'
  reason TEXT,           -- Optional reason (e.g., 'Availability changed', 'Guest requested')
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hotel_booking_status_history_booking_id ON public.hotel_booking_status_history(booking_id);

-- ============================================================================
-- EXTEND: conversations table (Add hotel support)
-- ============================================================================
-- The conversations table already has property_id (nullable)
-- We add hotel_id to support hotel conversations
-- Constraint ensures a conversation references EITHER property OR hotel, not both

ALTER TABLE public.conversations ADD COLUMN hotel_id UUID REFERENCES public.hotels(id) ON DELETE CASCADE;

-- Create new unique constraint: exactly one of property_id or hotel_id is set
ALTER TABLE public.conversations ADD CONSTRAINT conversations_property_or_hotel_check
CHECK (
  (property_id IS NOT NULL AND hotel_id IS NULL)
  OR (property_id IS NULL AND hotel_id IS NOT NULL)
);

CREATE INDEX idx_conversations_hotel_id ON public.conversations(hotel_id);

-- ============================================================================
-- EXTEND: notifications table (Add hotel booking support)
-- ============================================================================
-- notifications table already has notification_type discriminator
-- We add hotel_booking_id for booking-related notifications

ALTER TABLE public.notifications ADD COLUMN hotel_booking_id UUID REFERENCES public.hotel_bookings(id) ON DELETE CASCADE;

-- Update the CHECK constraint to include hotel booking types
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_notification_type_check;

ALTER TABLE public.notifications ADD CONSTRAINT notifications_notification_type_check
CHECK (
  (notification_type = 'message' AND conversation_id IS NOT NULL AND message_id IS NOT NULL AND booking_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'booking_request' AND booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'booking_accepted' AND booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'booking_rejected' AND booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'booking_cancelled' AND booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'booking_completed' AND booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND hotel_booking_id IS NULL)
  OR (notification_type = 'hotel_booking_request' AND hotel_booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND booking_id IS NULL)
  OR (notification_type = 'hotel_booking_accepted' AND hotel_booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND booking_id IS NULL)
  OR (notification_type = 'hotel_booking_rejected' AND hotel_booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND booking_id IS NULL)
  OR (notification_type = 'hotel_booking_expired' AND hotel_booking_id IS NOT NULL AND message_id IS NULL AND conversation_id IS NULL AND booking_id IS NULL)
);

CREATE INDEX idx_notifications_hotel_booking_id ON public.notifications(hotel_booking_id);

-- ============================================================================
-- RLS: Enable for new hotel booking tables
-- ============================================================================
ALTER TABLE public.hotel_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_booking_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_booking_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_booking_status_history ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES: hotel_bookings table
-- ============================================================================

-- Policy: SELECT - Guest can see their own bookings
CREATE POLICY hotel_bookings_select_guest
ON public.hotel_bookings FOR SELECT
USING (guest_id = auth.uid());

-- Policy: SELECT - Hotel owner can see bookings for their hotels
CREATE POLICY hotel_bookings_select_owner
ON public.hotel_bookings FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
);

-- Policy: SELECT - Super Admin sees all
CREATE POLICY hotel_bookings_select_admin
ON public.hotel_bookings FOR SELECT
USING (public.is_platform_admin());

-- Policy: SELECT - Public can see accepted bookings of verified hotels (for reviews, etc.)
CREATE POLICY hotel_bookings_select_public
ON public.hotel_bookings FOR SELECT
USING (
  status = 'accepted'
  AND EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND verification_status = 'verified'
  )
);

-- Policy: INSERT - Only guests can create bookings (via RPC function only)
CREATE POLICY hotel_bookings_insert_via_function
ON public.hotel_bookings FOR INSERT
WITH CHECK (guest_id = auth.uid());

-- Policy: UPDATE - Only through RPC functions (never direct UPDATE)
CREATE POLICY hotel_bookings_no_direct_update
ON public.hotel_bookings FOR UPDATE
USING (FALSE)
WITH CHECK (FALSE);

-- Policy: DELETE - Only Super Admin
CREATE POLICY hotel_bookings_delete
ON public.hotel_bookings FOR DELETE
USING (public.is_platform_admin());

-- ============================================================================
-- RLS POLICIES: hotel_booking_rooms table
-- ============================================================================

-- Policy: SELECT - Guest, owner, admin
CREATE POLICY hotel_booking_rooms_select
ON public.hotel_booking_rooms FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotel_bookings hb
    WHERE hb.id = booking_id
    AND (hb.guest_id = auth.uid() 
         OR EXISTS (
           SELECT 1 FROM public.hotels 
           WHERE id = hb.hotel_id 
           AND owner_id = auth.uid()
         )
         OR public.is_platform_admin())
  )
);

-- Policy: INSERT/UPDATE/DELETE - Only through RPC functions
CREATE POLICY hotel_booking_rooms_no_direct_dml
ON public.hotel_booking_rooms FOR ALL
USING (FALSE)
WITH CHECK (FALSE);

-- ============================================================================
-- RLS POLICIES: hotel_booking_guests table
-- ============================================================================

-- Policy: SELECT - Guest (own), owner (their hotel), admin
CREATE POLICY hotel_booking_guests_select
ON public.hotel_booking_guests FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotel_bookings hb
    WHERE hb.id = booking_id
    AND (hb.guest_id = auth.uid() 
         OR EXISTS (
           SELECT 1 FROM public.hotels 
           WHERE id = hb.hotel_id 
           AND owner_id = auth.uid()
         )
         OR public.is_platform_admin())
  )
);

-- Policy: INSERT/UPDATE/DELETE - Only through RPC functions
CREATE POLICY hotel_booking_guests_no_direct_dml
ON public.hotel_booking_guests FOR ALL
USING (FALSE)
WITH CHECK (FALSE);

-- ============================================================================
-- RLS POLICIES: hotel_booking_status_history table
-- ============================================================================

-- Policy: SELECT - Guest (own), owner (their hotel), admin
CREATE POLICY hotel_booking_status_history_select
ON public.hotel_booking_status_history FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotel_bookings hb
    WHERE hb.id = booking_id
    AND (hb.guest_id = auth.uid() 
         OR EXISTS (
           SELECT 1 FROM public.hotels 
           WHERE id = hb.hotel_id 
           AND owner_id = auth.uid()
         )
         OR public.is_platform_admin())
  )
);

-- Policy: INSERT/UPDATE/DELETE - Only through RPC functions
CREATE POLICY hotel_booking_status_history_no_direct_dml
ON public.hotel_booking_status_history FOR ALL
USING (FALSE)
WITH CHECK (FALSE);

-- ============================================================================
-- RLS POLICIES: Extended conversations table
-- ============================================================================

-- Add hotel_id awareness to existing conversation RLS
-- (Existing policies remain; add hotel owner access)

CREATE POLICY conversations_select_hotel_owner
ON public.conversations FOR SELECT
USING (
  hotel_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
);

CREATE POLICY conversations_update_hotel_owner
ON public.conversations FOR UPDATE
USING (
  (hotel_id IS NOT NULL
   AND EXISTS (
     SELECT 1 FROM public.hotels 
     WHERE id = hotel_id 
     AND owner_id = auth.uid()
   ))
  OR participant_one_id = auth.uid()
  OR participant_two_id = auth.uid()
)
WITH CHECK (
  (hotel_id IS NOT NULL
   AND EXISTS (
     SELECT 1 FROM public.hotels 
     WHERE id = hotel_id 
     AND owner_id = auth.uid()
   ))
  OR participant_one_id = auth.uid()
  OR participant_two_id = auth.uid()
);

COMMIT;
