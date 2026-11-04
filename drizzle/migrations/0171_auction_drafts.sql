-- Auction drafts: the player on the block and the high bid, plus the winning price on each pick.
CREATE TABLE IF NOT EXISTS public.draft_auctions (
  draft_id uuid PRIMARY KEY REFERENCES public.drafts(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  budget integer NOT NULL DEFAULT 200 CHECK (budget BETWEEN 10 AND 1000),
  bid_seconds integer NOT NULL DEFAULT 20,
  lot_no integer NOT NULL DEFAULT 1,
  player_id uuid,
  high_bid integer,
  high_team_id uuid REFERENCES public.teams_v2(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.draft_picks_v2 ADD COLUMN IF NOT EXISTS price integer;

-- League members can watch the auction; bids go through the server.
ALTER TABLE public.draft_auctions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "League members read auctions" ON public.draft_auctions;
CREATE POLICY "League members read auctions" ON public.draft_auctions
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
REVOKE ALL ON public.draft_auctions FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.draft_auctions FROM authenticated;
GRANT SELECT ON public.draft_auctions TO authenticated;
GRANT ALL ON public.draft_auctions TO service_role;
