CREATE TABLE public.sports_achievement_definitions (
  id text PRIMARY KEY,
  sport text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  trigger_type text NOT NULL,
  importance smallint NOT NULL DEFAULT 1,
  enabled boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sports_achievement_definitions TO anon, authenticated;
GRANT ALL ON public.sports_achievement_definitions TO service_role;
ALTER TABLE public.sports_achievement_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Achievement definitions are publicly readable"
ON public.sports_achievement_definitions FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.sport_moments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL UNIQUE,
  rule_id text NOT NULL REFERENCES public.sports_achievement_definitions(id) ON UPDATE CASCADE,
  sport text NOT NULL,
  external_game_id text NOT NULL,
  game_date date NOT NULL,
  season integer,
  athlete_id text,
  athlete_name text,
  team_code text,
  opponent_code text,
  title text NOT NULL,
  summary text NOT NULL,
  detail text NOT NULL DEFAULT '',
  stat_label text NOT NULL DEFAULT '',
  stat_value numeric,
  importance smallint NOT NULL DEFAULT 1,
  trigger_sequence bigint,
  period integer,
  period_label text NOT NULL DEFAULT '',
  clock text NOT NULL DEFAULT '',
  home_score integer,
  away_score integer,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  contributing_games jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'active',
  detected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sport_moments TO anon, authenticated;
GRANT ALL ON public.sport_moments TO service_role;
ALTER TABLE public.sport_moments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Live sports moments are publicly readable"
ON public.sport_moments FOR SELECT TO anon, authenticated USING (status = 'active');
CREATE INDEX sport_moments_game_idx ON public.sport_moments (sport, external_game_id, detected_at DESC);
CREATE INDEX sport_moments_player_idx ON public.sport_moments (sport, athlete_id, detected_at DESC) WHERE athlete_id IS NOT NULL;
CREATE INDEX sport_moments_home_idx ON public.sport_moments (sport, game_date DESC, importance DESC, detected_at DESC) WHERE status = 'active';

CREATE TABLE public.player_moment_state (
  sport text NOT NULL,
  athlete_id text NOT NULL,
  season integer NOT NULL,
  rule_id text NOT NULL REFERENCES public.sports_achievement_definitions(id) ON UPDATE CASCADE,
  athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  current_streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  season_total numeric NOT NULL DEFAULT 0,
  last_game_id text,
  last_game_date date,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, athlete_id, season, rule_id)
);
GRANT SELECT ON public.player_moment_state TO anon, authenticated;
GRANT ALL ON public.player_moment_state TO service_role;
ALTER TABLE public.player_moment_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Player moment state is publicly readable"
ON public.player_moment_state FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX player_moment_state_active_idx ON public.player_moment_state (sport, athlete_id, updated_at DESC);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.sport_moments;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;