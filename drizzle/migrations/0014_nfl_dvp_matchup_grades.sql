CREATE TABLE public.nfl_player_weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  external_id text NOT NULL,
  position text NOT NULL,
  team text NOT NULL DEFAULT '',
  opponent text NOT NULL DEFAULT '',
  points_ppr numeric NOT NULL DEFAULT 0,
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week, external_id)
);
CREATE INDEX nfl_player_weeks_dvp_idx ON public.nfl_player_weeks (season, opponent, position, week);

GRANT SELECT ON public.nfl_player_weeks TO authenticated;
GRANT ALL ON public.nfl_player_weeks TO service_role;
ALTER TABLE public.nfl_player_weeks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read NFL player weeks"
  ON public.nfl_player_weeks FOR SELECT TO authenticated USING (true);

CREATE TABLE public.nfl_dvp (
  season integer NOT NULL,
  defense_team text NOT NULL,
  position text NOT NULL,
  games integer NOT NULL DEFAULT 0,
  sample_weight numeric NOT NULL DEFAULT 0,
  mean_stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, defense_team, position)
);

GRANT SELECT ON public.nfl_dvp TO authenticated;
GRANT ALL ON public.nfl_dvp TO service_role;
ALTER TABLE public.nfl_dvp ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read defense vs position"
  ON public.nfl_dvp FOR SELECT TO authenticated USING (true);