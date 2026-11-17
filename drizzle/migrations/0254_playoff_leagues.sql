-- Playoff Leagues (rules in src/lib/playoff-league.ts): a league with league_format 'playoff'
-- that a regular league spins off after its season, drafting only from the 14 NFL playoff teams.
-- The app numbers the NFL postseason as weeks 19-22, so lineups, stats, projections, matchups
-- and nfl_games need no new columns.

-- 1. Which regular league a Playoff League came from (one per parent per season).
ALTER TABLE public.leagues ADD COLUMN IF NOT EXISTS parent_league_id uuid REFERENCES public.leagues(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS leagues_playoff_parent_idx ON public.leagues (parent_league_id, season_year)
  WHERE league_format = 'playoff' AND parent_league_id IS NOT NULL;

-- 2. The NFL playoff field: 7 seeds per conference, from ESPN standings. locked = Week 18 is final.
CREATE TABLE IF NOT EXISTS public.nfl_playoff_field (
  season integer NOT NULL,
  team text NOT NULL,
  conference text NOT NULL CHECK (conference IN ('AFC', 'NFC')),
  seed integer NOT NULL CHECK (seed BETWEEN 1 AND 7),
  locked boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, team)
);
ALTER TABLE public.nfl_playoff_field ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "playoff field is public" ON public.nfl_playoff_field;
CREATE POLICY "playoff field is public" ON public.nfl_playoff_field FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.nfl_playoff_field TO anon, authenticated;
GRANT ALL ON public.nfl_playoff_field TO service_role;

NOTIFY pgrst, 'reload schema';
