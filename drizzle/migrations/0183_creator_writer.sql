-- Creator Studio take writer: each creator's tone, own phrases, never-use words
-- and recently used takes (so the built-in writer never repeats across devices).
CREATE TABLE IF NOT EXISTS public.creator_writer (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tone text NOT NULL DEFAULT 'analyst' CHECK (tone IN ('analyst', 'hype', 'blunt', 'funny')),
  phrases text[] NOT NULL DEFAULT '{}',
  banned text[] NOT NULL DEFAULT '{}',
  takes text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.creator_writer ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS creator_writer_own ON public.creator_writer;
CREATE POLICY creator_writer_own ON public.creator_writer FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.can_access_creator_studio())
  WITH CHECK (user_id = auth.uid() AND public.can_access_creator_studio());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_writer TO authenticated;
GRANT ALL ON public.creator_writer TO service_role;
NOTIFY pgrst, 'reload schema';
