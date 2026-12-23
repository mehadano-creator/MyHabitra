CREATE OR REPLACE FUNCTION public.mark_hotel_waitlist_availability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid;
  v_room_management_mode text;
  v_request record;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
     AND OLD.status IN ('pending', 'accepted', 'checked_in')
     AND NEW.status IN ('cancelled', 'rejected', 'expired') THEN

    SELECT h.owner_id, h.room_management_mode
      INTO v_owner_id, v_room_management_mode
    FROM public.hotels h
    WHERE h.id = NEW.hotel_id;

    FOR v_request IN
      SELECT w.*
      FROM public.hotel_waitlist_requests w
      WHERE w.hotel_id = NEW.hotel_id
        AND w.status = 'waiting'
        AND w.check_in < NEW.check_out
        AND w.check_out > NEW.check_in
        AND (
          (
            v_room_management_mode = 'room_types'
            AND EXISTS (
              SELECT 1
              FROM public.hotel_room_types rt
              WHERE rt.id = w.room_type_id
                AND rt.hotel_id = w.hotel_id
                AND rt.capacity * w.num_rooms >= w.num_adults + w.num_children
                AND rt.total_rooms - (
                  SELECT coalesce(sum(b.num_rooms), 0)::integer
                  FROM public.hotel_bookings b
                  WHERE b.room_type_id = rt.id
                    AND b.check_in < w.check_out
                    AND b.check_out > w.check_in
                    AND (
                      b.status IN ('accepted', 'checked_in')
                      OR (b.status = 'pending' AND b.created_at > now() - interval '48 hours')
                    )
                ) >= w.num_rooms
            )
          )
          OR
          (
            v_room_management_mode = 'individual_rooms'
            AND EXISTS (
              SELECT 1
              FROM (
                SELECT count(*)::integer AS room_count,
                       coalesce(sum(chosen.capacity), 0)::integer AS total_capacity
                FROM (
                  SELECT r.capacity
                  FROM public.hotel_rooms r
                  WHERE r.hotel_id = w.hotel_id
                    AND r.status = 'available'
                    AND NOT EXISTS (
                      SELECT 1
                      FROM public.hotel_booking_rooms br
                      JOIN public.hotel_bookings b ON b.id = br.booking_id
                      WHERE br.hotel_room_id = r.id
                        AND br.is_active
                        AND b.check_in < w.check_out
                        AND b.check_out > w.check_in
                        AND (
                          b.status IN ('accepted', 'checked_in')
                          OR (b.status = 'pending' AND b.created_at > now() - interval '48 hours')
                        )
                    )
                  ORDER BY r.capacity DESC
                  LIMIT w.num_rooms
                ) chosen
              ) available_rooms
              WHERE available_rooms.room_count >= w.num_rooms
                AND available_rooms.total_capacity >= w.num_adults + w.num_children
            )
          )
        )
      FOR UPDATE
    LOOP
      UPDATE public.hotel_waitlist_requests
      SET status = 'availability_open', updated_at = now()
      WHERE id = v_request.id
        AND status = 'waiting';

      INSERT INTO public.notifications(
        recipient_id, actor_id, notification_type, hotel_waitlist_request_id
      )
      VALUES (
        v_request.guest_id, v_owner_id, 'hotel_waitlist_available', v_request.id
      )
      ON CONFLICT (hotel_waitlist_request_id, notification_type)
      WHERE hotel_waitlist_request_id IS NOT NULL
      DO NOTHING;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_hotel_waitlist_availability()
  FROM PUBLIC, anon, authenticated;
