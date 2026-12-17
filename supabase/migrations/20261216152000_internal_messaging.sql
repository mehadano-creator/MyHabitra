DO $$
DECLARE
  property_id_type text;
BEGIN
  IF to_regclass('public.properties') IS NULL THEN
    RAISE EXCEPTION
      'Apply the properties schema and owner policies before messaging';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.properties'::regclass
      AND attname = 'owner_id'
      AND attnum > 0
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION
      'Apply 20261216151100_properties_owner_policies.sql before messaging';
  END IF;

  SELECT format_type(atttypid, atttypmod)
  INTO property_id_type
  FROM pg_attribute
  WHERE attrelid = 'public.properties'::regclass
    AND attname = 'id'
    AND attnum > 0
    AND NOT attisdropped;

  IF property_id_type IS NULL THEN
    RAISE EXCEPTION 'public.properties.id is required for messaging';
  END IF;

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.conversations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id %s REFERENCES public.properties (id) ON DELETE SET NULL,
      participant_one_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
      participant_two_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT conversations_participants_ordered
        CHECK (participant_one_id < participant_two_id),
      CONSTRAINT conversations_property_participants_unique
        UNIQUE (property_id, participant_one_id, participant_two_id)
    )',
    property_id_type
  );
END;
$$;

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL
    REFERENCES public.conversations (id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  body text NOT NULL
    CHECK (char_length(btrim(body)) BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);

CREATE INDEX IF NOT EXISTS conversations_participant_one_idx
  ON public.conversations (participant_one_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS conversations_participant_two_idx
  ON public.conversations (participant_two_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
  ON public.messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS messages_unread_by_conversation_idx
  ON public.messages (conversation_id, sender_id)
  WHERE read_at IS NULL;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.conversations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.conversations TO authenticated;
GRANT INSERT (property_id, participant_one_id, participant_two_id)
  ON TABLE public.conversations TO authenticated;
GRANT SELECT ON TABLE public.messages TO authenticated;
GRANT INSERT (conversation_id, sender_id, body)
  ON TABLE public.messages TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.messages TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversations'
      AND policyname = 'myhabitra_conversations_participant_select'
  ) THEN
    CREATE POLICY myhabitra_conversations_participant_select
      ON public.conversations
      FOR SELECT
      TO authenticated
      USING (
        participant_one_id = auth.uid()
        OR participant_two_id = auth.uid()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversations'
      AND policyname = 'myhabitra_conversations_contact_owner_insert'
  ) THEN
    CREATE POLICY myhabitra_conversations_contact_owner_insert
      ON public.conversations
      FOR INSERT
      TO authenticated
      WITH CHECK (
        participant_one_id < participant_two_id
        AND auth.uid() IN (participant_one_id, participant_two_id)
        AND EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = conversations.property_id
            AND property_row.owner_id = CASE
              WHEN participant_one_id = auth.uid() THEN participant_two_id
              ELSE participant_one_id
            END
            AND property_row.owner_id <> auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_participant_select'
  ) THEN
    CREATE POLICY myhabitra_messages_participant_select
      ON public.messages
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_participant_insert'
  ) THEN
    CREATE POLICY myhabitra_messages_participant_insert
      ON public.messages
      FOR INSERT
      TO authenticated
      WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_recipient_mark_read'
  ) THEN
    CREATE POLICY myhabitra_messages_recipient_mark_read
      ON public.messages
      FOR UPDATE
      TO authenticated
      USING (
        sender_id <> auth.uid()
        AND read_at IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      )
      WITH CHECK (
        sender_id <> auth.uid()
        AND read_at IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversations'
      AND policyname = 'myhabitra_conversations_participant_select_guard'
  ) THEN
    CREATE POLICY myhabitra_conversations_participant_select_guard
      ON public.conversations
      AS RESTRICTIVE
      FOR SELECT
      TO authenticated
      USING (
        participant_one_id = auth.uid()
        OR participant_two_id = auth.uid()
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversations'
      AND policyname = 'myhabitra_conversations_contact_owner_insert_guard'
  ) THEN
    CREATE POLICY myhabitra_conversations_contact_owner_insert_guard
      ON public.conversations
      AS RESTRICTIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (
        participant_one_id < participant_two_id
        AND auth.uid() IN (participant_one_id, participant_two_id)
        AND EXISTS (
          SELECT 1
          FROM public.properties AS property_row
          WHERE property_row.id = conversations.property_id
            AND property_row.owner_id = CASE
              WHEN participant_one_id = auth.uid() THEN participant_two_id
              ELSE participant_one_id
            END
            AND property_row.owner_id <> auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_participant_select_guard'
  ) THEN
    CREATE POLICY myhabitra_messages_participant_select_guard
      ON public.messages
      AS RESTRICTIVE
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_participant_insert_guard'
  ) THEN
    CREATE POLICY myhabitra_messages_participant_insert_guard
      ON public.messages
      AS RESTRICTIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'messages'
      AND policyname = 'myhabitra_messages_recipient_mark_read_guard'
  ) THEN
    CREATE POLICY myhabitra_messages_recipient_mark_read_guard
      ON public.messages
      AS RESTRICTIVE
      FOR UPDATE
      TO authenticated
      USING (
        sender_id <> auth.uid()
        AND read_at IS NULL
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      )
      WITH CHECK (
        sender_id <> auth.uid()
        AND read_at IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM public.conversations AS conversation
          WHERE conversation.id = messages.conversation_id
            AND auth.uid() IN (
              conversation.participant_one_id,
              conversation.participant_two_id
            )
        )
      );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_conversation_after_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.conversations
  SET updated_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_conversation_after_message
  ON public.messages;
CREATE TRIGGER update_conversation_after_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_conversation_after_message();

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
          AND tablename = 'conversations'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'messages'
      ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
      END IF;
    EXCEPTION
      WHEN insufficient_privilege THEN
        RAISE NOTICE 'Could not enable Realtime publication; client polling remains available';
    END;
  ELSE
    RAISE NOTICE 'supabase_realtime publication is unavailable; client polling remains available';
  END IF;
END;
$$;
