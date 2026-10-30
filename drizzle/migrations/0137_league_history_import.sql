CREATE TABLE public.league_espn_credentials (
  league_id uuid PRIMARY KEY REFERENCES public.leagues(id) ON DELETE CASCADE,
  swid text NOT NULL,
  espn_s2 text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.league_espn_credentials TO service_role;
ALTER TABLE public.league_espn_credentials ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.league_history_franchises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  espn_team_id integer NOT NULL,
  owner_ids text[] NOT NULL DEFAULT '{}',
  team_name text NOT NULL DEFAULT '',
  owner_name text NOT NULL DEFAULT '',
  team_id uuid REFERENCES public.teams_v2(id) ON DELETE SET NULL,
  former_label text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, espn_team_id)
);
GRANT SELECT ON public.league_history_franchises TO authenticated;
GRANT ALL ON public.league_history_franchises TO service_role;
ALTER TABLE public.league_history_franchises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read history franchises" ON public.league_history_franchises FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.league_history_matchups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  home_espn_id integer NOT NULL,
  away_espn_id integer NOT NULL,
  home_pts numeric NOT NULL,
  away_pts numeric NOT NULL,
  is_playoff boolean NOT NULL DEFAULT false,
  UNIQUE (league_id, season, week, home_espn_id)
);
CREATE INDEX league_history_matchups_league_idx ON public.league_history_matchups(league_id, season);
GRANT SELECT ON public.league_history_matchups TO authenticated;
GRANT ALL ON public.league_history_matchups TO service_role;
ALTER TABLE public.league_history_matchups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read history matchups" ON public.league_history_matchups FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));