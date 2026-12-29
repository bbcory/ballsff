-- Careers live on each phone. This is the site admin's window on them:
--   career_builds: a small copy of each build. No story text, no chats.
--   career_admin_actions: what the admin changed, waiting to be picked up by the owner's app, and the log of it.
-- Both are written by the server only, after its own checks; a signed-in person can read their own rows and
-- nothing else. Adds two tables and touches nothing that was there. Safe to run again.
CREATE TABLE IF NOT EXISTS public.career_builds (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL CHECK (sport IN ('nfl', 'nba')),
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 2),
  career_id text NOT NULL,
  build jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sport, slot)
);
--> statement-breakpoint
ALTER TABLE public.career_builds ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "People read their own builds" ON public.career_builds;
--> statement-breakpoint
CREATE POLICY "People read their own builds" ON public.career_builds FOR SELECT TO authenticated USING (auth.uid() = user_id);
--> statement-breakpoint
REVOKE ALL ON public.career_builds FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.career_builds TO authenticated;
--> statement-breakpoint
GRANT ALL ON public.career_builds TO service_role;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public.career_admin_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL CHECK (sport IN ('nfl', 'nba')),
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 2),
  career_id text NOT NULL,
  -- What was asked, in words, and as operations.
  summary text NOT NULL,
  ops jsonb NOT NULL,
  -- Filled when the owner's app has put the change in: what puts it back, and the values before and after.
  undo_ops jsonb,
  before jsonb,
  after jsonb,
  admin_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  applied_at timestamptz,
  undoes uuid REFERENCES public.career_admin_actions(id) ON DELETE SET NULL,
  undone_at timestamptz
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS career_admin_actions_person_idx ON public.career_admin_actions (user_id, sport, slot, created_at DESC);
--> statement-breakpoint
-- One opposite for one change, whoever asks first.
CREATE UNIQUE INDEX IF NOT EXISTS career_admin_actions_one_undo ON public.career_admin_actions (undoes);
--> statement-breakpoint
ALTER TABLE public.career_admin_actions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS "People read changes to their careers" ON public.career_admin_actions;
--> statement-breakpoint
CREATE POLICY "People read changes to their careers" ON public.career_admin_actions FOR SELECT TO authenticated USING (auth.uid() = user_id);
--> statement-breakpoint
REVOKE ALL ON public.career_admin_actions FROM anon, authenticated;
--> statement-breakpoint
GRANT SELECT ON public.career_admin_actions TO authenticated;
--> statement-breakpoint
GRANT ALL ON public.career_admin_actions TO service_role;
