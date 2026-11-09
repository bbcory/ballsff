-- Season finale: one row per league season once the champion is decided.
-- Holds the final results, the Awards Night lineup and every team's Season Wrapped,
-- so they stay exactly as they were on the night the season ended.
CREATE TABLE IF NOT EXISTS public.league_seasons (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  sport text NOT NULL DEFAULT 'nfl',
  champion_team_id uuid,
  runner_up_team_id uuid,
  standings jsonb NOT NULL DEFAULT '[]'::jsonb,
  ceremony jsonb NOT NULL DEFAULT '[]'::jsonb,
  league_wrap jsonb NOT NULL DEFAULT '{}'::jsonb,
  team_wraps jsonb NOT NULL DEFAULT '{}'::jsonb,
  finalized_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, season)
);
ALTER TABLE public.league_seasons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read league seasons" ON public.league_seasons;
CREATE POLICY "Members read league seasons" ON public.league_seasons
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.league_seasons TO authenticated;
GRANT ALL ON public.league_seasons TO service_role;

-- Who has watched Awards Night / opened their Wrapped (drives the "new" dots and the one-time pop).
CREATE TABLE IF NOT EXISTS public.season_finale_views (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  awards_seen_at timestamptz,
  wrapped_seen_at timestamptz,
  PRIMARY KEY (user_id, league_id, season)
);
ALTER TABLE public.season_finale_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own finale views" ON public.season_finale_views;
CREATE POLICY "Own finale views" ON public.season_finale_views
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE ON public.season_finale_views TO authenticated;
GRANT ALL ON public.season_finale_views TO service_role;
