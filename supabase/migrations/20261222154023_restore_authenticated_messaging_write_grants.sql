-- Restore only the client writes used by the messaging UI.
-- Existing RLS policies continue to restrict every row to its participants/recipient.
GRANT SELECT, INSERT ON TABLE public.conversations TO authenticated;
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.messages TO authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;
