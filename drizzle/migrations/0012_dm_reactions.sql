CREATE TABLE IF NOT EXISTS public.dm_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.dm_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT '',
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);
GRANT SELECT, INSERT, DELETE ON public.dm_reactions TO authenticated;
GRANT ALL ON public.dm_reactions TO service_role;
ALTER TABLE public.dm_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read dm reactions" ON public.dm_reactions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.dm_messages m
                  WHERE m.id = message_id AND public.is_dm_participant(m.thread_id, auth.uid())));
CREATE POLICY "React in own dms" ON public.dm_reactions
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.dm_messages m
                  WHERE m.id = message_id AND public.is_dm_participant(m.thread_id, auth.uid())));
CREATE POLICY "Remove own dm reaction" ON public.dm_reactions
  FOR DELETE TO authenticated USING (auth.uid() = user_id);