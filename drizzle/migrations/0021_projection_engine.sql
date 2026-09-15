-- Pass 4: our own projection engine.

CREATE TABLE public.player_usage_weekly (
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  position text NOT NULL DEFAULT '',
  team text NOT NULL DEFAULT '',
  opponent text NOT NULL DEFAULT '',
  played boolean NOT NULL DEFAULT false,
  snaps numeric NOT NULL DEFAULT 0,
  team_snaps numeric NOT NULL DEFAULT 0,
  snap_share numeric NOT NULL DEFAULT 0,
  targets numeric NOT NULL DEFAULT 0,
  carries numeric NOT NULL DEFAULT 0,
  pass_attempts numeric NOT NULL DEFAULT 0,
  rz_targets numeric NOT NULL DEFAULT 0,
  rz_carries numeric NOT NULL DEFAULT 0,
  air_yards numeric NOT NULL DEFAULT 0,
  points_ppr numeric NOT NULL DEFAULT 0,
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, season, week)
);
CREATE INDEX player_usage_weekly_season_week_idx ON public.player_usage_weekly (season, week);
CREATE INDEX player_usage_weekly_team_idx ON public.player_usage_weekly (season, team);
GRANT SELECT ON public.player_usage_weekly TO authenticated;
GRANT ALL ON public.player_usage_weekly TO service_role;
ALTER TABLE public.player_usage_weekly ENABLE ROW LEVEL SECURITY;
CREATE POLICY "usage readable by members" ON public.player_usage_weekly FOR SELECT TO authenticated USING (true);

CREATE TABLE public.game_odds (
  season integer NOT NULL,
  week integer NOT NULL,
  home_team text NOT NULL,
  away_team text NOT NULL DEFAULT '',
  kickoff timestamptz,
  total numeric,
  spread_home numeric,
  implied_home numeric,
  implied_away numeric,
  source text NOT NULL DEFAULT 'odds_api',
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, home_team)
);
GRANT SELECT ON public.game_odds TO authenticated;
GRANT ALL ON public.game_odds TO service_role;
ALTER TABLE public.game_odds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "odds readable by members" ON public.game_odds FOR SELECT TO authenticated USING (true);

CREATE TABLE public.game_weather (
  season integer NOT NULL,
  week integer NOT NULL,
  home_team text NOT NULL,
  kickoff timestamptz,
  temp_f numeric,
  wind_mph numeric,
  precip_pct numeric,
  is_dome boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'open-meteo',
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, home_team)
);
GRANT SELECT ON public.game_weather TO authenticated;
GRANT ALL ON public.game_weather TO service_role;
ALTER TABLE public.game_weather ENABLE ROW LEVEL SECURITY;
CREATE POLICY "weather readable by members" ON public.game_weather FOR SELECT TO authenticated USING (true);

CREATE TABLE public.player_projections_app (
  player_id uuid NOT NULL REFERENCES public.nfl_players(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  position text NOT NULL DEFAULT '',
  team text NOT NULL DEFAULT '',
  opponent text NOT NULL DEFAULT '',
  stats_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  points_ppr numeric NOT NULL DEFAULT 0,
  confidence text NOT NULL DEFAULT 'low',
  model_version text NOT NULL DEFAULT 'proj-v1',
  contributions jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, season, week)
);
CREATE INDEX player_projections_app_season_week_idx ON public.player_projections_app (season, week);
GRANT SELECT ON public.player_projections_app TO authenticated;
GRANT ALL ON public.player_projections_app TO service_role;
ALTER TABLE public.player_projections_app ENABLE ROW LEVEL SECURITY;
CREATE POLICY "app projections readable by members" ON public.player_projections_app FOR SELECT TO authenticated USING (true);

CREATE TABLE public.projection_model_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.projection_model_config TO authenticated;
GRANT ALL ON public.projection_model_config TO service_role;
ALTER TABLE public.projection_model_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "model config readable by members" ON public.projection_model_config FOR SELECT TO authenticated USING (true);

ALTER TABLE public.league_settings ADD COLUMN IF NOT EXISTS projection_source text NOT NULL DEFAULT 'app';
