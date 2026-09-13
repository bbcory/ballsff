CREATE TABLE public.lineups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  week integer NOT NULL,
  status text NOT NULL DEFAULT 'open',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, team_id, week)
);

CREATE TABLE public.lineup_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lineup_id uuid NOT NULL REFERENCES public.lineups(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  slot_type text NOT NULL,
  slot_index integer NOT NULL,
  player_id uuid REFERENCES public.nfl_players(id),
  UNIQUE (lineup_id, slot_type, slot_index)
);

CREATE TABLE public.schedule_matchups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  week integer NOT NULL,
  home_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  away_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  is_playoff boolean NOT NULL DEFAULT false,
  UNIQUE (league_id, week, home_team_id)
);

CREATE TABLE public.team_week_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  week integer NOT NULL,
  projected numeric NOT NULL DEFAULT 0,
  actual numeric NOT NULL DEFAULT 0,
  is_final boolean NOT NULL DEFAULT false,
  finalized_by uuid,
  finalized_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (league_id, team_id, week)
);

CREATE INDEX idx_lineups_league_week ON public.lineups(league_id, week);
CREATE INDEX idx_lineup_slots_lineup ON public.lineup_slots(lineup_id);
CREATE INDEX idx_schedule_league_week ON public.schedule_matchups(league_id, week);
CREATE INDEX idx_scores_league_week ON public.team_week_scores(league_id, week);

GRANT SELECT ON public.lineups TO authenticated;
GRANT SELECT ON public.lineup_slots TO authenticated;
GRANT SELECT ON public.schedule_matchups TO authenticated;
GRANT SELECT ON public.team_week_scores TO authenticated;
GRANT ALL ON public.lineups TO service_role;
GRANT ALL ON public.lineup_slots TO service_role;
GRANT ALL ON public.schedule_matchups TO service_role;
GRANT ALL ON public.team_week_scores TO service_role;

ALTER TABLE public.lineups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lineup_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_matchups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_week_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members read lineups" ON public.lineups FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "members read lineup slots" ON public.lineup_slots FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "members read schedule" ON public.schedule_matchups FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "members read scores" ON public.team_week_scores FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));