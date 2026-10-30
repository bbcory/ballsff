CREATE TABLE public.league_history_rosters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  espn_team_id integer NOT NULL,
  player_espn_id text NOT NULL,
  player_name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  slot text NOT NULL DEFAULT 'BE',
  points numeric NOT NULL DEFAULT 0,
  UNIQUE (league_id, season, week, espn_team_id, player_espn_id)
);
CREATE INDEX ON public.league_history_rosters (league_id, season, week);
CREATE TABLE public.league_history_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  overall_pick integer NOT NULL,
  round integer NOT NULL,
  espn_team_id integer NOT NULL,
  player_espn_id text NOT NULL,
  player_name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  keeper boolean NOT NULL DEFAULT false,
  UNIQUE (league_id, season, overall_pick)
);
CREATE TABLE public.league_history_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  team_a integer NOT NULL,
  team_b integer NOT NULL,
  a_gets jsonb NOT NULL DEFAULT '[]'::jsonb,
  b_gets jsonb NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX ON public.league_history_trades (league_id, season);
GRANT SELECT ON public.league_history_rosters, public.league_history_drafts, public.league_history_trades TO authenticated;
GRANT ALL ON public.league_history_rosters, public.league_history_drafts, public.league_history_trades TO service_role;
ALTER TABLE public.league_history_rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_history_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_history_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read" ON public.league_history_rosters FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "members read" ON public.league_history_drafts FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "members read" ON public.league_history_trades FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));