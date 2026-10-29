CREATE TABLE public.team_strength_snapshots (
  league_id uuid NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  team_id uuid NOT NULL,
  rank int NOT NULL,
  score int NOT NULL,
  components jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, season, week, team_id)
);
GRANT SELECT ON public.team_strength_snapshots TO authenticated;
GRANT ALL ON public.team_strength_snapshots TO service_role;
ALTER TABLE public.team_strength_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "League members read strength snapshots" ON public.team_strength_snapshots
FOR SELECT TO authenticated
USING (public.is_league_member(league_id, auth.uid()));