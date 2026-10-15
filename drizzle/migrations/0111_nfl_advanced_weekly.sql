CREATE TABLE public.nfl_advanced_weekly (
  player_id uuid NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  team text,
  opponent text,
  attempts numeric DEFAULT 0,
  carries numeric DEFAULT 0,
  targets numeric DEFAULT 0,
  receptions numeric DEFAULT 0,
  rush_tds numeric DEFAULT 0,
  rec_tds numeric DEFAULT 0,
  target_share numeric,
  air_yards_share numeric,
  wopr numeric,
  pass_epa numeric,
  rush_epa numeric,
  rec_epa numeric,
  cpoe numeric,
  explosive numeric DEFAULT 0,
  fantasy_ppr numeric,
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, season, week)
);
GRANT SELECT ON public.nfl_advanced_weekly TO authenticated;
GRANT ALL ON public.nfl_advanced_weekly TO service_role;
ALTER TABLE public.nfl_advanced_weekly ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read advanced stats" ON public.nfl_advanced_weekly FOR SELECT TO authenticated USING (true);
CREATE INDEX nfl_advanced_weekly_season_idx ON public.nfl_advanced_weekly (season, week);