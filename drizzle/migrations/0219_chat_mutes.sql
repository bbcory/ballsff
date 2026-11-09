-- Mute a chat: no push alerts from that room for you until muted_until (null = until you unmute).
-- room_key matches chat_reads: 'league:<league id>' or 'dm:<thread id>'. Owner-only rows; the
-- push sender reads them with the service role.
CREATE TABLE IF NOT EXISTS public.chat_mutes (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  room_key text NOT NULL CHECK (room_key ~ '^(league|dm):[0-9a-f-]{36}$'),
  muted_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, room_key)
);
ALTER TABLE public.chat_mutes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own mutes" ON public.chat_mutes;
CREATE POLICY "Read own mutes" ON public.chat_mutes FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Add own mutes" ON public.chat_mutes;
CREATE POLICY "Add own mutes" ON public.chat_mutes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Change own mutes" ON public.chat_mutes;
CREATE POLICY "Change own mutes" ON public.chat_mutes FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Remove own mutes" ON public.chat_mutes;
CREATE POLICY "Remove own mutes" ON public.chat_mutes FOR DELETE TO authenticated USING (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_mutes TO authenticated;
GRANT ALL ON public.chat_mutes TO service_role;
CREATE INDEX IF NOT EXISTS chat_mutes_room ON public.chat_mutes (room_key);
