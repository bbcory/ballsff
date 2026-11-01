CREATE TABLE public.league_trade_parties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id uuid NOT NULL REFERENCES public.league_trades(id) ON DELETE CASCADE,
  league_id uuid NOT NULL,
  team_id uuid NOT NULL,
  is_proposer boolean NOT NULL DEFAULT false,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trade_id, team_id)
);
GRANT SELECT ON public.league_trade_parties TO authenticated;
GRANT ALL ON public.league_trade_parties TO service_role;
ALTER TABLE public.league_trade_parties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read trade parties" ON public.league_trade_parties
  FOR SELECT TO authenticated USING (public.is_league_member(league_id, auth.uid()));
CREATE INDEX league_trade_parties_team_idx ON public.league_trade_parties (team_id);

INSERT INTO public.league_trade_parties (trade_id, league_id, team_id, is_proposer, accepted_at)
SELECT id, league_id, from_team_id, true, created_at FROM public.league_trades
ON CONFLICT DO NOTHING;
INSERT INTO public.league_trade_parties (trade_id, league_id, team_id, is_proposer, accepted_at)
SELECT id, league_id, to_team_id, false,
  CASE WHEN status IN ('executed','in_review') THEN coalesce(resolved_at, created_at) END
FROM public.league_trades
ON CONFLICT DO NOTHING;