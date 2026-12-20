-- Create the base properties table that all other migrations depend on
CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE SET NULL,
  
  -- Basic property information
  title text NOT NULL,
  description text,
  type text NOT NULL,  -- 'Rent' (no buying/selling)
  property_type text,  -- 'Apartment', 'House', 'Villa', 'Studio', 'Land', 'Commercial', 'Other'
  
  -- Location
  city text,
  country text DEFAULT 'Morocco',  -- Morocco or France
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  location_verified boolean DEFAULT false,
  
  -- Property details
  area numeric(10, 2),  -- Square meters
  bedrooms integer,
  bathrooms integer,
  
  -- Images/media (single image URL and array of image URLs)
  image text,  -- Legacy: single image URL
  images text[] NOT NULL DEFAULT ARRAY[]::text[],  -- Array of image URLs
  
  -- Pricing (rental only - no buying/selling)
  price numeric(12, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'MAD',  -- MAD or EUR
  rental_period text,  -- daily, weekly, monthly, yearly
  
  -- Availability for rentals
  availability_status text DEFAULT 'pending',  -- pending, available, unavailable
  availability_start date,
  availability_end date,
  check_in_time time without time zone,
  check_out_time time without time zone,
  
  -- Moderation and verification
  moderation_status text NOT NULL DEFAULT 'published',  -- published, hidden, removed
  is_verified boolean NOT NULL DEFAULT false,
  
  -- Status management
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  -- Constraints - RENTAL ONLY
  CONSTRAINT properties_type_allowed CHECK (type IN ('Rent')),  -- Only rental, no buying/selling
  CONSTRAINT properties_country_allowed CHECK (country IN ('Morocco', 'France')),
  CONSTRAINT properties_currency_allowed CHECK (currency IN ('MAD', 'EUR')),
  CONSTRAINT properties_property_type_allowed CHECK (
    property_type IS NULL
    OR property_type IN ('Apartment', 'House', 'Villa', 'Studio', 'Land', 'Commercial', 'Other')
  ),
  CONSTRAINT properties_availability_status_allowed CHECK (
    availability_status IN ('pending', 'available', 'unavailable')
  ),
  CONSTRAINT properties_rental_period_allowed CHECK (
    rental_period IS NULL
    OR rental_period IN ('daily', 'weekly', 'monthly', 'yearly')
  ),
  CONSTRAINT properties_moderation_status_allowed CHECK (
    moderation_status IN ('published', 'hidden', 'removed')
  )
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS properties_owner_id_idx ON public.properties (owner_id);
CREATE INDEX IF NOT EXISTS properties_type_idx ON public.properties (type);
CREATE INDEX IF NOT EXISTS properties_country_idx ON public.properties (country);
CREATE INDEX IF NOT EXISTS properties_availability_status_idx ON public.properties (availability_status);
CREATE INDEX IF NOT EXISTS properties_created_at_idx ON public.properties (created_at DESC);
CREATE INDEX IF NOT EXISTS properties_moderation_status_idx ON public.properties (moderation_status);

-- Enable RLS
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

-- Set up default permissions
REVOKE ALL ON TABLE public.properties FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.properties TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.properties TO authenticated;

-- Drop existing policies if they exist to avoid conflicts
DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'properties'
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON public.properties',
      existing_policy.policyname
    );
  END LOOP;
END;
$$;

-- Public can view all properties
CREATE POLICY properties_select_public
  ON public.properties
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Owners can insert their own properties
CREATE POLICY properties_insert_own
  ON public.properties
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

-- Owners can update their own properties
CREATE POLICY properties_update_own
  ON public.properties
  AS PERMISSIVE
  FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Owners can delete their own properties
CREATE POLICY properties_delete_own
  ON public.properties
  AS PERMISSIVE
  FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- Auto-update timestamp function
CREATE OR REPLACE FUNCTION public.update_properties_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Trigger to auto-update the updated_at column
DROP TRIGGER IF EXISTS update_properties_updated_at ON public.properties;
CREATE TRIGGER update_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.update_properties_updated_at();
