DO $$
BEGIN
  IF to_regclass('public.conversations') IS NULL
    OR to_regclass('public.messages') IS NULL THEN
    RAISE EXCEPTION
      'Apply 20261216152000_internal_messaging.sql before message notifications';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL
    REFERENCES public.conversations (id) ON DELETE CASCADE,
  message_id uuid NOT NULL UNIQUE
    REFERENCES public.messages (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  CONSTRAINT notifications_distinct_participants
    CHECK (recipient_id <> actor_id)
);

CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx
  ON public.notifications (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_recipient_idx
  ON public.notifications (recipient_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.notifications TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_recipient_select'
  ) THEN
    CREATE POLICY myhabitra_notifications_recipient_select
      ON public.notifications
      FOR SELECT
      TO authenticated
      USING (recipient_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_recipient_mark_read'
  ) THEN
    CREATE POLICY myhabitra_notifications_recipient_mark_read
      ON public.notifications
      FOR UPDATE
      TO authenticated
      USING (recipient_id = auth.uid() AND read_at IS NULL)
      WITH CHECK (recipient_id = auth.uid() AND read_at IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_recipient_select_guard'
  ) THEN
    CREATE POLICY myhabitra_notifications_recipient_select_guard
      ON public.notifications
      AS RESTRICTIVE
      FOR SELECT
      TO authenticated
      USING (recipient_id = auth.uid());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_recipient_mark_read_guard'
  ) THEN
    CREATE POLICY myhabitra_notifications_recipient_mark_read_guard
      ON public.notifications
      AS RESTRICTIVE
      FOR UPDATE
      TO authenticated
      USING (recipient_id = auth.uid() AND read_at IS NULL)
      WITH CHECK (recipient_id = auth.uid() AND read_at IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_no_client_insert'
  ) THEN
    CREATE POLICY myhabitra_notifications_no_client_insert
      ON public.notifications
      AS RESTRICTIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (false);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'notifications'
      AND policyname = 'myhabitra_notifications_no_client_delete'
  ) THEN
    CREATE POLICY myhabitra_notifications_no_client_delete
      ON public.notifications
      AS RESTRICTIVE
      FOR DELETE
      TO authenticated
      USING (false);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_recipient_of_new_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (
    recipient_id,
    actor_id,
    conversation_id,
    message_id
  )
  SELECT
    CASE
      WHEN conversation.participant_one_id = NEW.sender_id
        THEN conversation.participant_two_id
      ELSE conversation.participant_one_id
    END,
    NEW.sender_id,
    conversation.id,
    NEW.id
  FROM public.conversations AS conversation
  WHERE conversation.id = NEW.conversation_id
    AND NEW.sender_id IN (
      conversation.participant_one_id,
      conversation.participant_two_id
    )
    AND conversation.participant_one_id <> conversation.participant_two_id
  ON CONFLICT (message_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_recipient_of_new_message()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS messages_create_recipient_notification
  ON public.messages;
CREATE TRIGGER messages_create_recipient_notification
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_recipient_of_new_message();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'notifications'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
      END IF;
    EXCEPTION
      WHEN insufficient_privilege THEN
        RAISE NOTICE
          'Could not enable notification Realtime; client polling remains available';
    END;
  ELSE
    RAISE NOTICE
      'supabase_realtime publication is unavailable; client polling remains available';
  END IF;
END;
$$;
