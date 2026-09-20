CREATE TABLE public.matchup_win_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL,
  week INTEGER NOT NULL,
  home_team_id UUID NOT NULL,
  away_team_id UUID NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  home_win_pct NUMERIC NOT NULL,
  home_actual NUMERIC NOT NULL DEFAULT 0,
  away_actual NUMERIC NOT NULL DEFAULT 0,
  home_projected NUMERIC NOT NULL DEFAULT 0,
  away_projected NUMERIC NOT NULL DEFAULT 0
);

CREATE INDEX matchup_win_history_lookup
  ON public.matchup_win_history (league_id, week, home_team_id, captured_at);

GRANT SELECT ON public.matchup_win_history TO authenticated;
GRANT ALL ON public.matchup_win_history TO service_role;

ALTER TABLE public.matchup_win_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "League members can read win history"
ON public.matchup_win_history
FOR SELECT
TO authenticated
USING (public.is_league_member(league_id, auth.uid()));