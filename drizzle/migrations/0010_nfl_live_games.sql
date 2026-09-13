CREATE TABLE public.nfl_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  external_id text NOT NULL,
  home_team text NOT NULL,
  away_team text NOT NULL,
  kickoff timestamptz,
  status text NOT NULL DEFAULT 'pre',
  period integer NOT NULL DEFAULT 0,
  clock text NOT NULL DEFAULT '',
  seconds_remaining integer NOT NULL DEFAULT 3600,
  possession text NOT NULL DEFAULT '',
  home_score integer NOT NULL DEFAULT 0,
  away_score integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week, external_id)
);

CREATE INDEX nfl_games_season_week_idx ON public.nfl_games (season, week);

GRANT SELECT ON public.nfl_games TO authenticated;
GRANT ALL ON public.nfl_games TO service_role;

ALTER TABLE public.nfl_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can read NFL games"
  ON public.nfl_games FOR SELECT TO authenticated USING (true);