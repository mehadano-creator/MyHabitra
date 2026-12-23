CREATE INDEX IF NOT EXISTS hotel_waitlist_requests_room_type_id_idx ON public.hotel_waitlist_requests (room_type_id);
CREATE INDEX IF NOT EXISTS support_tickets_replied_by_idx ON public.support_tickets (replied_by);
