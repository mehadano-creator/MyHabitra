-- ============================================================================
-- MIGRATION 1: HOTEL SYSTEM CORE TABLES
-- File: 20261219000000_hotel_system_core.sql
-- ============================================================================
-- Purpose: Create hotels table, room management tables, and enforce mode selection
-- LocaHome Requirements: Morocco-only, MAD currency, secure ownership
-- ============================================================================

BEGIN;

-- ============================================================================
-- TABLE: hotels
-- Purpose: Hotel profiles with owner, verification, and mode selection
-- ============================================================================
CREATE TABLE public.hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Hotel identification
  name TEXT NOT NULL,
  description TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL,  -- Morocco only
  phone TEXT,
  email TEXT,
  website TEXT,
  
  -- Room management mode (locked after first booking)
  room_management_mode TEXT NOT NULL CHECK (room_management_mode IN ('room_types', 'individual_rooms')),
  mode_locked BOOLEAN NOT NULL DEFAULT FALSE,  -- Set to TRUE after first booking
  
  -- Hotel verification (Super Admin only)
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
  verified_by_admin_id UUID REFERENCES public.platform_admins(user_id),
  verified_at TIMESTAMP,
  
  -- Hotel category (from LocaHome approved list)
  category TEXT NOT NULL CHECK (category IN ('hotel', 'riad', 'guesthouse', 'resort', 'boutique_hotel', 'serviced_apartment')),
  
  -- Contact person
  contact_name TEXT,
  
  -- Pricing currency (MAD only for LocaHome)
  currency TEXT NOT NULL DEFAULT 'MAD' CHECK (currency = 'MAD'),
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::JSONB,
  
  CONSTRAINT hotel_owner_once_per_id UNIQUE(owner_id)  -- One hotel per owner initially
);

CREATE INDEX idx_hotels_owner_id ON public.hotels(owner_id);
CREATE INDEX idx_hotels_city ON public.hotels(city);
CREATE INDEX idx_hotels_verification_status ON public.hotels(verification_status);
CREATE INDEX idx_hotels_category ON public.hotels(category);

-- ============================================================================
-- TABLE: hotel_room_types
-- Purpose: Define room types when hotel uses 'room_types' mode
-- ============================================================================
CREATE TABLE public.hotel_room_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  
  -- Room type identification
  name TEXT NOT NULL,  -- e.g., 'Standard', 'Deluxe', 'Suite'
  description TEXT,
  capacity INT NOT NULL CHECK (capacity > 0),  -- Guests per room type
  beds INT NOT NULL CHECK (beds > 0),
  
  -- Pricing (MAD only)
  price_per_night DECIMAL(10, 2) NOT NULL CHECK (price_per_night >= 0),
  currency TEXT NOT NULL DEFAULT 'MAD' CHECK (currency = 'MAD'),
  
  -- Inventory for this room type
  total_rooms INT NOT NULL CHECK (total_rooms > 0),  -- How many rooms of this type
  
  -- Amenities and photos
  amenities TEXT[] DEFAULT '{}'::TEXT[],  -- JSON array of amenity strings
  photos TEXT[] DEFAULT '{}'::TEXT[],     -- URLs to room photos
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_room_type_name_per_hotel UNIQUE(hotel_id, name),
  CONSTRAINT hotel_room_types_positive_price CHECK (price_per_night > 0)
);

CREATE INDEX idx_hotel_room_types_hotel_id ON public.hotel_room_types(hotel_id);

-- ============================================================================
-- TABLE: hotel_rooms (Individual Rooms)
-- Purpose: Define individual rooms when hotel uses 'individual_rooms' mode
-- ============================================================================
CREATE TABLE public.hotel_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  
  -- Room identification
  room_number TEXT NOT NULL,  -- e.g., '101', 'A-12', 'Suite-East'
  description TEXT,
  capacity INT NOT NULL CHECK (capacity > 0),  -- Guests in this specific room
  beds INT NOT NULL CHECK (beds > 0),
  
  -- Pricing (MAD only)
  price_per_night DECIMAL(10, 2) NOT NULL CHECK (price_per_night >= 0),
  currency TEXT NOT NULL DEFAULT 'MAD' CHECK (currency = 'MAD'),
  
  -- Room status
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'blocked', 'offline')),
  
  -- Amenities and photos
  amenities TEXT[] DEFAULT '{}'::TEXT[],
  photos TEXT[] DEFAULT '{}'::TEXT[],
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_room_number_per_hotel UNIQUE(hotel_id, room_number)
);

CREATE INDEX idx_hotel_rooms_hotel_id ON public.hotel_rooms(hotel_id);
CREATE INDEX idx_hotel_rooms_status ON public.hotel_rooms(status);

-- ============================================================================
-- TABLE: hotel_inventory (Room Types Mode Only)
-- Purpose: Track available inventory for room types by date
-- Only used when hotel.room_management_mode = 'room_types'
-- ============================================================================
CREATE TABLE public.hotel_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_type_id UUID NOT NULL REFERENCES public.hotel_room_types(id) ON DELETE CASCADE,
  
  -- Date and availability
  date DATE NOT NULL,
  available_count INT NOT NULL CHECK (available_count >= 0),
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  CONSTRAINT unique_inventory_per_room_type_date UNIQUE(room_type_id, date)
);

CREATE INDEX idx_hotel_inventory_hotel_id ON public.hotel_inventory(hotel_id);
CREATE INDEX idx_hotel_inventory_room_type_id ON public.hotel_inventory(room_type_id);
CREATE INDEX idx_hotel_inventory_date ON public.hotel_inventory(date);

-- ============================================================================
-- TRIGGERS: Enforce Room Management Mode
-- ============================================================================

-- Trigger 1: Prevent hotel_room_types insert when mode = 'individual_rooms'
CREATE OR REPLACE FUNCTION public.prevent_room_type_on_individual_rooms()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = NEW.hotel_id 
    AND room_management_mode = 'individual_rooms'
  ) THEN
    RAISE EXCEPTION 'Cannot add room types when hotel uses individual_rooms mode';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_room_type_on_individual_rooms
BEFORE INSERT ON public.hotel_room_types
FOR EACH ROW
EXECUTE FUNCTION public.prevent_room_type_on_individual_rooms();

-- Trigger 2: Prevent hotel_rooms insert when mode = 'room_types'
CREATE OR REPLACE FUNCTION public.prevent_individual_room_on_room_types()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = NEW.hotel_id 
    AND room_management_mode = 'room_types'
  ) THEN
    RAISE EXCEPTION 'Cannot add individual rooms when hotel uses room_types mode';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_prevent_individual_room_on_room_types
BEFORE INSERT ON public.hotel_rooms
FOR EACH ROW
EXECUTE FUNCTION public.prevent_individual_room_on_room_types();

-- Trigger 3: Lock mode after first booking is created (enforced in booking function)
-- This is enforced in migration 4 (booking functions)

-- ============================================================================
-- FUNCTION: get_hotel_by_owner
-- Purpose: Helper to verify hotel ownership (used in RLS policies)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_hotel_by_owner(hotel_id UUID)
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
-- FUNCTION: is_hotel_verified
-- Purpose: Check if hotel is verified by Super Admin
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_hotel_verified(hotel_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND verification_status = 'verified'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- RLS: Enable for hotel tables
-- ============================================================================
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_inventory ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES: hotels table
-- ============================================================================

-- Policy: SELECT - Anyone can view verified hotels
CREATE POLICY hotels_select_verified
ON public.hotels FOR SELECT
USING (verification_status = 'verified');

-- Policy: SELECT - Hotel owner sees their own hotels
CREATE POLICY hotels_select_own
ON public.hotels FOR SELECT
USING (owner_id = auth.uid());

-- Policy: SELECT - Super Admin sees all hotels
CREATE POLICY hotels_select_admin
ON public.hotels FOR SELECT
USING (public.is_platform_admin());

-- Policy: INSERT - Only authenticated users can create hotels
CREATE POLICY hotels_insert
ON public.hotels FOR INSERT
WITH CHECK (owner_id = auth.uid());

-- Policy: UPDATE - Only owner or Super Admin can update
CREATE POLICY hotels_update
ON public.hotels FOR UPDATE
USING (
  owner_id = auth.uid() 
  OR public.is_platform_admin()
)
WITH CHECK (
  owner_id = auth.uid() 
  OR public.is_platform_admin()
);

-- Policy: DELETE - Only Super Admin can delete
CREATE POLICY hotels_delete
ON public.hotels FOR DELETE
USING (public.is_platform_admin());

-- ============================================================================
-- RLS POLICIES: hotel_room_types table (inherits from hotels)
-- ============================================================================

-- Policy: SELECT - Anyone can view room types for verified hotels
CREATE POLICY hotel_room_types_select_verified
ON public.hotel_room_types FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND verification_status = 'verified'
  )
);

-- Policy: SELECT - Hotel owner sees their room types
CREATE POLICY hotel_room_types_select_own
ON public.hotel_room_types FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
);

-- Policy: SELECT - Super Admin sees all
CREATE POLICY hotel_room_types_select_admin
ON public.hotel_room_types FOR SELECT
USING (public.is_platform_admin());

-- Policy: INSERT/UPDATE/DELETE - Only owner or Super Admin
CREATE POLICY hotel_room_types_modify
ON public.hotel_room_types FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND (owner_id = auth.uid() OR FALSE)  -- Will add admin check in UPDATE
  )
  OR public.is_platform_admin()
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND (owner_id = auth.uid() OR FALSE)
  )
  OR public.is_platform_admin()
);

-- ============================================================================
-- RLS POLICIES: hotel_rooms table (inherits from hotels)
-- ============================================================================

-- Policy: SELECT - Anyone can view rooms for verified hotels
CREATE POLICY hotel_rooms_select_verified
ON public.hotel_rooms FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND verification_status = 'verified'
  )
);

-- Policy: SELECT - Hotel owner sees their rooms
CREATE POLICY hotel_rooms_select_own
ON public.hotel_rooms FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
);

-- Policy: SELECT - Super Admin sees all
CREATE POLICY hotel_rooms_select_admin
ON public.hotel_rooms FOR SELECT
USING (public.is_platform_admin());

-- Policy: INSERT/UPDATE/DELETE - Only owner or Super Admin
CREATE POLICY hotel_rooms_modify
ON public.hotel_rooms FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
  OR public.is_platform_admin()
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
  OR public.is_platform_admin()
);

-- ============================================================================
-- RLS POLICIES: hotel_inventory table
-- ============================================================================

-- Policy: SELECT - Anyone can view inventory for verified hotels
CREATE POLICY hotel_inventory_select_verified
ON public.hotel_inventory FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND verification_status = 'verified'
  )
);

-- Policy: SELECT - Hotel owner sees their inventory
CREATE POLICY hotel_inventory_select_own
ON public.hotel_inventory FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.hotels 
    WHERE id = hotel_id 
    AND owner_id = auth.uid()
  )
);

-- Policy: SELECT - Super Admin sees all
CREATE POLICY hotel_inventory_select_admin
ON public.hotel_inventory FOR SELECT
USING (public.is_platform_admin());

-- Policy: INSERT/UPDATE/DELETE - Only through RPC functions (no direct DML)
-- hotel_inventory must be managed through atomic functions only
CREATE POLICY hotel_inventory_no_direct_dml
ON public.hotel_inventory FOR ALL
USING (FALSE)
WITH CHECK (FALSE);

COMMIT;
