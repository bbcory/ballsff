ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stubs_showcase boolean NOT NULL DEFAULT false;

CREATE TABLE public.matchup_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  home_team_id uuid NOT NULL,
  user_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX matchup_messages_thread_idx ON public.matchup_messages (league_id, season, week, home_team_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.matchup_messages TO authenticated;
GRANT ALL ON public.matchup_messages TO service_role;
ALTER TABLE public.matchup_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "League members read matchup talk" ON public.matchup_messages FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
CREATE POLICY "Members post own matchup talk" ON public.matchup_messages FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_league_member(league_id, auth.uid()));
CREATE POLICY "Authors delete own matchup talk" ON public.matchup_messages FOR DELETE TO authenticated
  USING (user_id = auth.uid());