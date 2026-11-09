-- Chat extras (edit, pin, polls) and Stubs photos.

-- 1. Edits and pins. Both go through server functions (owner edits within 15 minutes;
--    commissioners pin), so no new client write policies are needed.
ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz,
  ADD COLUMN IF NOT EXISTS pinned_by uuid;
ALTER TABLE public.dm_messages ADD COLUMN IF NOT EXISTS edited_at timestamptz;
CREATE INDEX IF NOT EXISTS chat_messages_pinned ON public.chat_messages (league_id, pinned_at) WHERE pinned_at IS NOT NULL;

-- 2. Poll votes on league chat polls (one vote per person per poll, changeable).
CREATE TABLE IF NOT EXISTS public.chat_poll_votes (
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  option_index integer NOT NULL CHECK (option_index BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);
ALTER TABLE public.chat_poll_votes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read poll votes" ON public.chat_poll_votes;
CREATE POLICY "Members read poll votes" ON public.chat_poll_votes FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chat_messages m WHERE m.id = message_id AND public.is_league_member(m.league_id, auth.uid())));
DROP POLICY IF EXISTS "Members vote" ON public.chat_poll_votes;
CREATE POLICY "Members vote" ON public.chat_poll_votes FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.chat_messages m WHERE m.id = message_id AND public.is_league_member(m.league_id, auth.uid())));
DROP POLICY IF EXISTS "Change your vote" ON public.chat_poll_votes;
CREATE POLICY "Change your vote" ON public.chat_poll_votes FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Take back your vote" ON public.chat_poll_votes;
CREATE POLICY "Take back your vote" ON public.chat_poll_votes FOR DELETE TO authenticated USING (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_poll_votes TO authenticated;
GRANT ALL ON public.chat_poll_votes TO service_role;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_poll_votes;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;

-- 3. Stubs photos: one photo per stub, private to its owner (signed links).
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS photo_path text;
INSERT INTO storage.buckets (id, name, public) VALUES ('stub-photos', 'stub-photos', false) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "Own stub photos read" ON storage.objects;
CREATE POLICY "Own stub photos read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'stub-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Own stub photos upload" ON storage.objects;
CREATE POLICY "Own stub photos upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'stub-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Own stub photos delete" ON storage.objects;
CREATE POLICY "Own stub photos delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'stub-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
