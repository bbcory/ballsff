ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS season_avg JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS games_played INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.hoops_leagues (
  league_id UUID PRIMARY KEY REFERENCES public.leagues(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'predraft',
  draft_order UUID[] NOT NULL DEFAULT '{}',
  rounds INTEGER NOT NULL DEFAULT 13,
  current_pick INTEGER NOT NULL DEFAULT 0,
  seconds_per_pick INTEGER NOT NULL DEFAULT 90,
  pick_expires_at TIMESTAMPTZ,
  season_start DATE,
  weeks INTEGER NOT NULL DEFAULT 20,
  playoff_teams INTEGER NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.hoops_leagues TO authenticated;
GRANT ALL ON public.hoops_leagues TO service_role;
ALTER TABLE public.hoops_leagues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read hoops leagues" ON public.hoops_leagues FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.hoops_picks (
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  overall INTEGER NOT NULL,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL,
  auto BOOLEAN NOT NULL DEFAULT false,
  made_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, overall),
  UNIQUE (league_id, player_id)
);
GRANT SELECT ON public.hoops_picks TO authenticated;
GRANT ALL ON public.hoops_picks TO service_role;
ALTER TABLE public.hoops_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read hoops picks" ON public.hoops_picks FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.hoops_matchups (
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  week INTEGER NOT NULL,
  team_a UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  team_b UUID REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  PRIMARY KEY (league_id, week, team_a)
);
GRANT SELECT ON public.hoops_matchups TO authenticated;
GRANT ALL ON public.hoops_matchups TO service_role;
ALTER TABLE public.hoops_matchups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read hoops matchups" ON public.hoops_matchups FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.hoops_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  from_team UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  to_team UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  send TEXT[] NOT NULL DEFAULT '{}',
  receive TEXT[] NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
GRANT SELECT ON public.hoops_trades TO authenticated;
GRANT ALL ON public.hoops_trades TO service_role;
ALTER TABLE public.hoops_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read hoops trades" ON public.hoops_trades FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));

CREATE TABLE IF NOT EXISTS public.hoops_game_times (
  game_id TEXT PRIMARY KEY,
  game_date DATE NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  home_code TEXT NOT NULL,
  away_code TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pre'
);
CREATE INDEX IF NOT EXISTS hoops_game_times_date_idx ON public.hoops_game_times(game_date);
GRANT SELECT ON public.hoops_game_times TO anon, authenticated;
GRANT ALL ON public.hoops_game_times TO service_role;
ALTER TABLE public.hoops_game_times ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads hoops game times" ON public.hoops_game_times FOR SELECT TO anon, authenticated USING (true);