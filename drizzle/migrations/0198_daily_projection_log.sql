/* Projection accuracy for basketball, hockey, baseball and college football.
   Each day's projection is saved before the player's game starts (first save
   wins), then graded against the box score. base = the plain season-average
   baseline, so the page can show whether the model beats it. Server-only:
   read through server functions, never directly by clients. Idempotent. */

CREATE TABLE IF NOT EXISTS public.daily_projection_log (
  sport text NOT NULL,
  game_date date NOT NULL,
  player_id text NOT NULL,
  pos_group text NOT NULL DEFAULT '',
  proj numeric NOT NULL,
  base numeric,
  actual numeric,
  played boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  PRIMARY KEY (sport, game_date, player_id)
);
CREATE INDEX IF NOT EXISTS daily_projection_log_ungraded_idx ON public.daily_projection_log (sport, game_date) WHERE played IS NULL;
ALTER TABLE public.daily_projection_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_projection_log FROM anon, authenticated;
GRANT ALL ON public.daily_projection_log TO service_role;
