ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS current_games integer NOT NULL DEFAULT 0;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS prior_games integer NOT NULL DEFAULT 0;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS current_score numeric;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS prior_score numeric;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS recent_score numeric;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS adjusted_score numeric;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS confidence text NOT NULL DEFAULT 'low';
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS completed_through_week integer NOT NULL DEFAULT 0;
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'sleeper_weekly';
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS model_version text NOT NULL DEFAULT 'dvp-v2';
ALTER TABLE public.nfl_dvp ADD COLUMN IF NOT EXISTS evidence jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE public.matchup_grade_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  scoring_key text NOT NULL,
  context_team text NOT NULL,
  position text NOT NULL,
  grade integer NOT NULL,
  position_rank integer NOT NULL,
  confidence text NOT NULL,
  adjusted_score numeric NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  model_version text NOT NULL DEFAULT 'dvp-v2',
  source_updated_at timestamptz NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week, scoring_key, context_team, position),
  CONSTRAINT matchup_grade_snapshots_grade_check CHECK (grade BETWEEN 1 AND 10),
  CONSTRAINT matchup_grade_snapshots_rank_check CHECK (position_rank BETWEEN 1 AND 32)
);
GRANT SELECT ON public.matchup_grade_snapshots TO authenticated;
GRANT ALL ON public.matchup_grade_snapshots TO service_role;
ALTER TABLE public.matchup_grade_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read matchup grade snapshots"
  ON public.matchup_grade_snapshots FOR SELECT TO authenticated USING (true);
CREATE INDEX matchup_grade_snapshots_lookup_idx
  ON public.matchup_grade_snapshots (season, week, scoring_key, position, context_team);