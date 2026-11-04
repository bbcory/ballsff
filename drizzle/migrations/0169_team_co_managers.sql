-- Co-managers: extra people who run a team with its owner. One team per person per league.
CREATE TABLE IF NOT EXISTS public.team_managers (
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, user_id),
  UNIQUE (league_id, user_id)
);
CREATE INDEX IF NOT EXISTS team_managers_user_idx ON public.team_managers (user_id);

-- League members can see who co-manages; all changes go through the server.
ALTER TABLE public.team_managers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "League members read co-managers" ON public.team_managers;
CREATE POLICY "League members read co-managers" ON public.team_managers
  FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));
REVOKE ALL ON public.team_managers FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.team_managers FROM authenticated;
GRANT SELECT ON public.team_managers TO authenticated;
GRANT ALL ON public.team_managers TO service_role;
