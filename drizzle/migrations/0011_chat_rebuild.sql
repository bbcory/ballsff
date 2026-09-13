-- 1. Extra columns on league chat
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS reply_to_id uuid REFERENCES public.chat_messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mentions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attachment jsonb;

-- Existing messages all belong to Big Balls.
UPDATE public.chat_messages
   SET league_id = (SELECT id FROM public.leagues WHERE name = 'Big Balls' LIMIT 1)
 WHERE league_id IS NULL;

CREATE INDEX IF NOT EXISTS chat_messages_league_created_idx
  ON public.chat_messages (league_id, created_at DESC);

-- Only members of that league may read its room.
DROP POLICY IF EXISTS "Members read chat" ON public.chat_messages;
CREATE POLICY "Members read chat" ON public.chat_messages
  FOR SELECT TO authenticated
  USING (league_id IS NULL OR public.is_league_member(league_id, auth.uid()));

-- 2. Reactions
CREATE TABLE IF NOT EXISTS public.chat_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT '',
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);
GRANT SELECT, INSERT, DELETE ON public.chat_reactions TO authenticated;
GRANT ALL ON public.chat_reactions TO service_role;
ALTER TABLE public.chat_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read reactions" ON public.chat_reactions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "React as self" ON public.chat_reactions
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Remove own reaction" ON public.chat_reactions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 3. Direct messages
CREATE TABLE IF NOT EXISTS public.dm_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_low uuid NOT NULL,
  user_high uuid NOT NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_low, user_high)
);
GRANT SELECT, INSERT, UPDATE ON public.dm_threads TO authenticated;
GRANT ALL ON public.dm_threads TO service_role;
ALTER TABLE public.dm_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own threads" ON public.dm_threads
  FOR SELECT TO authenticated USING (auth.uid() IN (user_low, user_high));
CREATE POLICY "Start own thread" ON public.dm_threads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IN (user_low, user_high));
CREATE POLICY "Touch own thread" ON public.dm_threads
  FOR UPDATE TO authenticated USING (auth.uid() IN (user_low, user_high));

CREATE OR REPLACE FUNCTION public.is_dm_participant(_thread_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dm_threads t
     WHERE t.id = _thread_id AND _user_id IN (t.user_low, t.user_high)
  )
$$;

CREATE TABLE IF NOT EXISTS public.dm_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.dm_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  image_path text,
  attachment jsonb,
  reply_to_id uuid REFERENCES public.dm_messages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dm_messages_thread_created_idx
  ON public.dm_messages (thread_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.dm_messages TO authenticated;
GRANT ALL ON public.dm_messages TO service_role;
ALTER TABLE public.dm_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own dms" ON public.dm_messages
  FOR SELECT TO authenticated USING (public.is_dm_participant(thread_id, auth.uid()));
CREATE POLICY "Send own dms" ON public.dm_messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_dm_participant(thread_id, auth.uid()));
CREATE POLICY "Delete own dms" ON public.dm_messages
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 4. Per-room read markers so unread counts survive a reinstall
CREATE TABLE IF NOT EXISTS public.chat_reads (
  user_id uuid NOT NULL,
  room_key text NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, room_key)
);
GRANT SELECT, INSERT, UPDATE ON public.chat_reads TO authenticated;
GRANT ALL ON public.chat_reads TO service_role;
ALTER TABLE public.chat_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own read markers" ON public.chat_reads
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Set own read markers" ON public.chat_reads
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Update own read markers" ON public.chat_reads
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);