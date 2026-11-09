-- Growth: invite rewards, open leagues and real-draft prospect boards.

-- 1. Invites: who brought whom. Rewarded once the new person has been around on 3 different days.
CREATE TABLE IF NOT EXISTS public.referrals (
  referred_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  rewarded_at timestamptz,
  CHECK (referred_user_id <> referrer_user_id)
);
CREATE INDEX IF NOT EXISTS referrals_referrer ON public.referrals (referrer_user_id);
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "See your own invites" ON public.referrals;
CREATE POLICY "See your own invites" ON public.referrals
  FOR SELECT TO authenticated USING (referrer_user_id = auth.uid() OR referred_user_id = auth.uid());
GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

-- 2. Open leagues: commissioners can list a league with open teams so anyone can join.
ALTER TABLE public.leagues
  ADD COLUMN IF NOT EXISTS open_listing boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS open_note text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS leagues_open_listing ON public.leagues (open_listing) WHERE open_listing;

-- 3. Real-draft prospect boards (ESPN import or the admin's pasted board).
CREATE TABLE IF NOT EXISTS public.draft_prospects (
  sport text NOT NULL,
  draft_year integer NOT NULL,
  rank integer NOT NULL,
  name text NOT NULL,
  position text NOT NULL DEFAULT '',
  school text NOT NULL DEFAULT '',
  espn_id text,
  source text NOT NULL DEFAULT 'espn',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, draft_year, rank)
);
ALTER TABLE public.draft_prospects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Prospect boards are public" ON public.draft_prospects;
CREATE POLICY "Prospect boards are public" ON public.draft_prospects FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.draft_prospects TO anon, authenticated;
GRANT ALL ON public.draft_prospects TO service_role;
