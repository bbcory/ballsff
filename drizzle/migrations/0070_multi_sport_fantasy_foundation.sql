ALTER TABLE public.leagues ADD COLUMN IF NOT EXISTS sport TEXT NOT NULL DEFAULT 'nfl';
ALTER TABLE public.leagues ADD COLUMN IF NOT EXISTS scoring_format TEXT NOT NULL DEFAULT 'points';
ALTER TABLE public.leagues DROP CONSTRAINT IF EXISTS leagues_sport_chk;
ALTER TABLE public.leagues ADD CONSTRAINT leagues_sport_chk CHECK (sport IN ('nfl','nba','mlb','ncaaf','nhl'));
ALTER TABLE public.leagues DROP CONSTRAINT IF EXISTS leagues_scoring_format_chk;
ALTER TABLE public.leagues ADD CONSTRAINT leagues_scoring_format_chk CHECK (scoring_format IN ('points','categories'));
ALTER TABLE public.league_settings ADD COLUMN IF NOT EXISTS categories_json JSONB;

CREATE TABLE IF NOT EXISTS public.fantasy_players (
  sport TEXT NOT NULL,
  id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  team_code TEXT,
  team_id TEXT,
  positions TEXT[] NOT NULL DEFAULT '{}',
  jersey TEXT,
  headshot_url TEXT,
  injury_status TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, id)
);
CREATE INDEX IF NOT EXISTS fantasy_players_team_idx ON public.fantasy_players(sport, team_code);
GRANT SELECT ON public.fantasy_players TO anon, authenticated;
GRANT ALL ON public.fantasy_players TO service_role;
ALTER TABLE public.fantasy_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads fantasy players" ON public.fantasy_players FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.fantasy_player_games (
  sport TEXT NOT NULL,
  player_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  game_date DATE NOT NULL,
  team_code TEXT,
  opp_code TEXT,
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  final BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, player_id, game_id)
);
CREATE INDEX IF NOT EXISTS fantasy_player_games_date_idx ON public.fantasy_player_games(sport, game_date);
GRANT SELECT ON public.fantasy_player_games TO anon, authenticated;
GRANT ALL ON public.fantasy_player_games TO service_role;
ALTER TABLE public.fantasy_player_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads fantasy games" ON public.fantasy_player_games FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.fantasy_rosters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  acquired_via TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, player_id)
);
CREATE INDEX IF NOT EXISTS fantasy_rosters_team_idx ON public.fantasy_rosters(team_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fantasy_rosters TO authenticated;
GRANT ALL ON public.fantasy_rosters TO service_role;
ALTER TABLE public.fantasy_rosters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read fantasy rosters" ON public.fantasy_rosters FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "commish writes fantasy rosters" ON public.fantasy_rosters FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.daily_lineups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  lineup_date DATE NOT NULL,
  slot TEXT NOT NULL,
  slot_index INTEGER NOT NULL DEFAULT 0,
  player_id TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (team_id, lineup_date, player_id),
  UNIQUE (team_id, lineup_date, slot, slot_index)
);
CREATE INDEX IF NOT EXISTS daily_lineups_league_date_idx ON public.daily_lineups(league_id, lineup_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_lineups TO authenticated;
GRANT ALL ON public.daily_lineups TO service_role;
ALTER TABLE public.daily_lineups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read daily lineups" ON public.daily_lineups FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "owners write daily lineups" ON public.daily_lineups FOR ALL TO authenticated
  USING (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()))
  WITH CHECK (public.is_league_commish(league_id, auth.uid()) OR EXISTS (SELECT 1 FROM public.teams_v2 t WHERE t.id = team_id AND t.owner_user_id = auth.uid()));