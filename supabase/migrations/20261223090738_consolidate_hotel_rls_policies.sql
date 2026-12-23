-- Consolidate hotel read policies and keep write permissions separate from SELECT.
-- This preserves the intended access model while avoiding overlapping permissive policies.

DROP POLICY IF EXISTS hotel_inventory_no_direct_dml ON public.hotel_inventory;
DROP POLICY IF EXISTS hotel_inventory_select_admin ON public.hotel_inventory;
DROP POLICY IF EXISTS hotel_inventory_select_own ON public.hotel_inventory;
DROP POLICY IF EXISTS hotel_inventory_select_verified ON public.hotel_inventory;
CREATE POLICY hotel_inventory_select_visible
ON public.hotel_inventory
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.hotels AS hotel
    WHERE hotel.id = hotel_inventory.hotel_id
      AND (
        hotel.verification_status = 'verified'
        OR hotel.owner_id = (SELECT auth.uid())
        OR (SELECT public.is_platform_admin())
      )
  )
);

DROP POLICY IF EXISTS hotel_room_types_modify ON public.hotel_room_types;
DROP POLICY IF EXISTS hotel_room_types_select_admin ON public.hotel_room_types;
DROP POLICY IF EXISTS hotel_room_types_select_own ON public.hotel_room_types;
DROP POLICY IF EXISTS hotel_room_types_select_verified ON public.hotel_room_types;
CREATE POLICY hotel_room_types_select_visible
ON public.hotel_room_types
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.hotels AS hotel
    WHERE hotel.id = hotel_room_types.hotel_id
      AND (
        hotel.verification_status = 'verified'
        OR hotel.owner_id = (SELECT auth.uid())
        OR (SELECT public.is_platform_admin())
      )
  )
);
CREATE POLICY hotel_room_types_insert_owner_admin
ON public.hotel_room_types
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_room_types.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);
CREATE POLICY hotel_room_types_update_owner_admin
ON public.hotel_room_types
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_room_types.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_room_types.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);
CREATE POLICY hotel_room_types_delete_owner_admin
ON public.hotel_room_types
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_room_types.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);

DROP POLICY IF EXISTS hotel_rooms_modify ON public.hotel_rooms;
DROP POLICY IF EXISTS hotel_rooms_select_admin ON public.hotel_rooms;
DROP POLICY IF EXISTS hotel_rooms_select_own ON public.hotel_rooms;
DROP POLICY IF EXISTS hotel_rooms_select_verified ON public.hotel_rooms;
CREATE POLICY hotel_rooms_select_visible
ON public.hotel_rooms
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.hotels AS hotel
    WHERE hotel.id = hotel_rooms.hotel_id
      AND (
        hotel.verification_status = 'verified'
        OR hotel.owner_id = (SELECT auth.uid())
        OR (SELECT public.is_platform_admin())
      )
  )
);
CREATE POLICY hotel_rooms_insert_owner_admin
ON public.hotel_rooms
FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_rooms.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);
CREATE POLICY hotel_rooms_update_owner_admin
ON public.hotel_rooms
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_rooms.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_rooms.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);
CREATE POLICY hotel_rooms_delete_owner_admin
ON public.hotel_rooms
FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.hotels AS hotel
    WHERE hotel.id = hotel_rooms.hotel_id
      AND (hotel.owner_id = (SELECT auth.uid()) OR (SELECT public.is_platform_admin()))
  )
);

DROP POLICY IF EXISTS hotels_select_admin ON public.hotels;
DROP POLICY IF EXISTS hotels_select_own ON public.hotels;
DROP POLICY IF EXISTS hotels_select_verified ON public.hotels;
CREATE POLICY hotels_select_visible
ON public.hotels
FOR SELECT TO anon, authenticated
USING (
  verification_status = 'verified'
  OR owner_id = (SELECT auth.uid())
  OR (SELECT public.is_platform_admin())
);
