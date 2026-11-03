CREATE TABLE IF NOT EXISTS public.knockout_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL,
  season integer NOT NULL,
  week integer NOT NULL,
  team_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('eliminated','champion','runner_up')),
  score numeric NOT NULL DEFAULT 0,
  margin numeric NOT NULL DEFAULT 0,
  survivors integer NOT NULL DEFAULT 0,
  released jsonb NOT NULL DEFAULT '[]'::jsonb,
  by_commish boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, team_id)
);
CREATE INDEX IF NOT EXISTS knockout_results_league_idx ON public.knockout_results (league_id, season, week);
GRANT SELECT ON public.knockout_results TO authenticated;
GRANT ALL ON public.knockout_results TO service_role;
ALTER TABLE public.knockout_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "League members read knockout results" ON public.knockout_results
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.league_members m
    WHERE m.league_id = knockout_results.league_id
      AND m.user_id = auth.uid()
  ));