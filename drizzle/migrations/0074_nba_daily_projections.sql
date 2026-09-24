CREATE TABLE public.nba_daily_projections (
  game_date date NOT NULL,
  player_id text NOT NULL,
  game_id text,
  team_code text,
  opp_code text,
  home boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  stats jsonb NOT NULL DEFAULT '{}',
  fpts numeric NOT NULL DEFAULT 0,
  floor numeric NOT NULL DEFAULT 0,
  ceiling numeric NOT NULL DEFAULT 0,
  factors jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_date, player_id)
);
CREATE INDEX nba_daily_projections_player ON public.nba_daily_projections (player_id, game_date);
GRANT SELECT ON public.nba_daily_projections TO anon, authenticated;
GRANT ALL ON public.nba_daily_projections TO service_role;
ALTER TABLE public.nba_daily_projections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads nba daily projections" ON public.nba_daily_projections FOR SELECT USING (true);

CREATE TABLE public.nba_projection_grades (
  game_date date PRIMARY KEY,
  players integer NOT NULL DEFAULT 0,
  mae numeric NOT NULL DEFAULT 0,
  bias numeric NOT NULL DEFAULT 0,
  baseline_mae numeric,
  by_pos jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nba_projection_grades TO anon, authenticated;
GRANT ALL ON public.nba_projection_grades TO service_role;
ALTER TABLE public.nba_projection_grades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads nba projection grades" ON public.nba_projection_grades FOR SELECT USING (true);

CREATE TABLE public.nba_projection_params (
  pos_group text PRIMARY KEY,
  calib numeric NOT NULL DEFAULT 1,
  samples integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.nba_projection_params TO anon, authenticated;
GRANT ALL ON public.nba_projection_params TO service_role;
ALTER TABLE public.nba_projection_params ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads nba projection params" ON public.nba_projection_params FOR SELECT USING (true);