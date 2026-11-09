-- Keeper leagues: each team's keepers for the coming season. Written only through
-- server functions (team owner or commissioner, before the draft starts).
CREATE TABLE IF NOT EXISTS public.league_keepers (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  player_id uuid NOT NULL,
  cost_round integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, season, player_id)
);
CREATE INDEX IF NOT EXISTS league_keepers_team ON public.league_keepers (league_id, season, team_id);
ALTER TABLE public.league_keepers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read keepers" ON public.league_keepers;
CREATE POLICY "Members read keepers" ON public.league_keepers
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
GRANT SELECT ON public.league_keepers TO authenticated;
GRANT ALL ON public.league_keepers TO service_role;
