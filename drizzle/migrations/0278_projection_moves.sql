-- Projection moves (Nov 2026): every player's projection for the coming week,
-- saved before the week's first kickoff ("before") and again after Sunday's
-- games ("after", Monday 12 AM ET; Monday night players at the Tuesday rollover).
-- Each league scores both copies with its own rules when a team opens the screen.
CREATE TABLE IF NOT EXISTS public.projection_move_snaps (
  season integer NOT NULL,
  week integer NOT NULL,
  stage text NOT NULL CHECK (stage IN ('before', 'after')),
  player_id uuid NOT NULL,
  position text NOT NULL DEFAULT '',
  team text NOT NULL DEFAULT '',
  opponent text NOT NULL DEFAULT '',
  injury text NOT NULL DEFAULT '',
  app_known boolean NOT NULL DEFAULT false,
  app_stats jsonb,
  feed_stats jsonb,
  contributions jsonb,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, stage, player_id)
);

CREATE TABLE IF NOT EXISTS public.projection_move_runs (
  season integer NOT NULL,
  week integer NOT NULL,
  before_at timestamptz,
  before_source text,
  after_at timestamptz,
  pending_teams text[] NOT NULL DEFAULT '{}',
  final_at timestamptz,
  notified_at timestamptz,
  PRIMARY KEY (season, week)
);

ALTER TABLE public.projection_move_snaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projection_move_runs ENABLE ROW LEVEL SECURITY;
-- Server only: screens read these through a signed-in server function.
CREATE POLICY "projection_move_snaps service" ON public.projection_move_snaps FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "projection_move_runs service" ON public.projection_move_runs FOR ALL TO service_role USING (true) WITH CHECK (true);
GRANT ALL ON public.projection_move_snaps TO service_role;
GRANT ALL ON public.projection_move_runs TO service_role;

-- Alert when the moves are ready: always in the app, push only when switched on.
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS projection_moves boolean NOT NULL DEFAULT false;
