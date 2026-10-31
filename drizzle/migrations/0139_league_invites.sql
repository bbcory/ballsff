CREATE TABLE public.league_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL,
  invitee_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);
CREATE UNIQUE INDEX league_invites_one_pending ON public.league_invites (league_id, invitee_id) WHERE status = 'pending';
CREATE INDEX league_invites_invitee ON public.league_invites (invitee_id, status);
GRANT SELECT ON public.league_invites TO authenticated;
GRANT ALL ON public.league_invites TO service_role;
ALTER TABLE public.league_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Invitee or inviter reads invites" ON public.league_invites FOR SELECT TO authenticated
  USING (auth.uid() = invitee_id OR auth.uid() = inviter_id OR public.is_league_member(league_id, auth.uid()));