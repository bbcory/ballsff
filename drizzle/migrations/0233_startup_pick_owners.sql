-- Startup draft pick trading (dynasty, Nov 2026).
-- Who owns each startup pick before the draft is laid out: a pick is named by
-- its round and the team it started with, and moves when a trade executes.
-- Once the draft board exists the board rows (draft_picks_v2.team_id) move too.
-- Writes only through the server (service role); league members can read.
CREATE TABLE IF NOT EXISTS public.startup_pick_owners (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  round integer NOT NULL CHECK (round BETWEEN 1 AND 40),
  original_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  current_team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, round, original_team_id)
);

ALTER TABLE public.startup_pick_owners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "startup_pick_owners_member_read" ON public.startup_pick_owners;
CREATE POLICY "startup_pick_owners_member_read" ON public.startup_pick_owners
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.league_members m
    WHERE m.league_id = startup_pick_owners.league_id AND m.user_id = auth.uid() AND m.status = 'active'
  ));

GRANT SELECT ON public.startup_pick_owners TO authenticated;
GRANT ALL ON public.startup_pick_owners TO service_role;
