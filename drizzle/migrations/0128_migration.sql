CREATE TABLE public.pff_weekly (
  league text NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  pff_id bigint NOT NULL,
  espn_id text,
  player_name text,
  position text,
  team text,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league, season, week, pff_id)
);
CREATE INDEX pff_weekly_espn_idx ON public.pff_weekly (league, season, espn_id);
CREATE TABLE public.pff_team_weekly (
  league text NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  team text NOT NULL,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league, season, week, team)
);
CREATE TABLE public.pff_season_cache (
  league text NOT NULL,
  season int NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league, season)
);
GRANT ALL ON public.pff_weekly, public.pff_team_weekly, public.pff_season_cache TO service_role;
GRANT SELECT ON public.pff_weekly, public.pff_team_weekly, public.pff_season_cache TO authenticated;
ALTER TABLE public.pff_weekly ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pff_team_weekly ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pff_season_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in read" ON public.pff_weekly FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in read" ON public.pff_team_weekly FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in read" ON public.pff_season_cache FOR SELECT TO authenticated USING (true);