-- These *_guard policies duplicate the original policies byte-for-byte.
-- Keeping one policy per operation preserves the exact access rules while
-- avoiding redundant permissive-policy evaluation.
DROP POLICY IF EXISTS myhabitra_conversations_contact_owner_insert_guard ON public.conversations;
DROP POLICY IF EXISTS myhabitra_conversations_participant_select_guard ON public.conversations;
DROP POLICY IF EXISTS myhabitra_messages_participant_insert_guard ON public.messages;
DROP POLICY IF EXISTS myhabitra_messages_participant_select_guard ON public.messages;
DROP POLICY IF EXISTS myhabitra_messages_recipient_mark_read_guard ON public.messages;
DROP POLICY IF EXISTS myhabitra_notifications_recipient_select_guard ON public.notifications;
DROP POLICY IF EXISTS myhabitra_notifications_recipient_mark_read_guard ON public.notifications;
DROP POLICY IF EXISTS rental_bookings_participant_select_guard ON public.rental_bookings;
