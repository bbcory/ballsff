CREATE TABLE IF NOT EXISTS public.sport_standings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  season integer NOT NULL,
  group_name text NOT NULL DEFAULT '',
  parent_group text NOT NULL DEFAULT '',
  team_code text NOT NULL,
  team_name text NOT NULL DEFAULT '',
  team_logo text NOT NULL DEFAULT '',
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  ties integer NOT NULL DEFAULT 0,
  ot_losses integer NOT NULL DEFAULT 0,
  win_pct numeric NOT NULL DEFAULT 0,
  games_back text NOT NULL DEFAULT '',
  streak text NOT NULL DEFAULT '',
  points_for numeric NOT NULL DEFAULT 0,
  points_against numeric NOT NULL DEFAULT 0,
  differential text NOT NULL DEFAULT '',
  conference_record text NOT NULL DEFAULT '',
  home_record text NOT NULL DEFAULT '',
  away_record text NOT NULL DEFAULT '',
  rank integer,
  position integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, season, group_name, team_code)
);

GRANT SELECT ON public.sport_standings TO anon;
GRANT SELECT ON public.sport_standings TO authenticated;
GRANT ALL ON public.sport_standings TO service_role;

ALTER TABLE public.sport_standings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Standings are public" ON public.sport_standings;
CREATE POLICY "Standings are public" ON public.sport_standings FOR SELECT USING (true);

CREATE INDEX IF NOT EXISTS sport_standings_sport_idx ON public.sport_standings (sport, season, group_name, position);

CREATE TABLE IF NOT EXISTS public.user_sport_prefs (
  user_id uuid PRIMARY KEY,
  sport_order text[] NOT NULL DEFAULT '{}',
  favorite_teams jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_sport_prefs TO authenticated;
GRANT ALL ON public.user_sport_prefs TO service_role;

ALTER TABLE public.user_sport_prefs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own sport prefs" ON public.user_sport_prefs;
CREATE POLICY "Own sport prefs" ON public.user_sport_prefs FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS sport_games_sport_date_idx ON public.sport_games (sport, game_date);
CREATE INDEX IF NOT EXISTS sport_games_sport_status_idx ON public.sport_games (sport, status);

ALTER TABLE public.sport_games REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.sport_games;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;