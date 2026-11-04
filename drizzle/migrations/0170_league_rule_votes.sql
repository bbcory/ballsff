-- Rule-change votes: any member proposes, every member gets one vote, passed rules go in the rulebook.
CREATE TABLE IF NOT EXISTS public.league_rule_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  proposed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 2000),
  threshold text NOT NULL DEFAULT 'majority' CHECK (threshold IN ('majority', 'two_thirds')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'passed', 'failed', 'cancelled')),
  closes_at timestamptz NOT NULL,
  yes_count integer,
  no_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS league_rule_proposals_league_idx ON public.league_rule_proposals (league_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.league_rule_votes (
  proposal_id uuid NOT NULL REFERENCES public.league_rule_proposals(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vote boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (proposal_id, user_id)
);

-- League members can read proposals and votes (votes are public within the league); writes go through the server.
ALTER TABLE public.league_rule_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_rule_votes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "League members read rule proposals" ON public.league_rule_proposals;
CREATE POLICY "League members read rule proposals" ON public.league_rule_proposals
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
DROP POLICY IF EXISTS "League members read rule votes" ON public.league_rule_votes;
CREATE POLICY "League members read rule votes" ON public.league_rule_votes
  FOR SELECT TO authenticated USING (EXISTS (
    SELECT 1 FROM public.league_rule_proposals p WHERE p.id = proposal_id AND public.is_league_member(p.league_id, auth.uid())
  ));
REVOKE ALL ON public.league_rule_proposals, public.league_rule_votes FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.league_rule_proposals, public.league_rule_votes FROM authenticated;
GRANT SELECT ON public.league_rule_proposals, public.league_rule_votes TO authenticated;
GRANT ALL ON public.league_rule_proposals, public.league_rule_votes TO service_role;
