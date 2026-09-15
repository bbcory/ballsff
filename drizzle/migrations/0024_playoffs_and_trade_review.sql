-- Playoff bracket support on the existing schedule table
ALTER TABLE public.schedule_matchups ADD COLUMN IF NOT EXISTS round_name TEXT;
ALTER TABLE public.schedule_matchups ADD COLUMN IF NOT EXISTS home_seed INTEGER;
ALTER TABLE public.schedule_matchups ADD COLUMN IF NOT EXISTS away_seed INTEGER;

-- Seeds snapshotted when the regular season ends
CREATE TABLE IF NOT EXISTS public.playoff_seeds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season INTEGER NOT NULL,
  team_id UUID NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  seed INTEGER NOT NULL,
  bracket TEXT NOT NULL DEFAULT 'championship',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (league_id, season, team_id)
);
CREATE INDEX IF NOT EXISTS playoff_seeds_league_idx ON public.playoff_seeds (league_id, season, seed);

GRANT SELECT ON public.playoff_seeds TO authenticated;
GRANT ALL ON public.playoff_seeds TO service_role;
ALTER TABLE public.playoff_seeds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read playoff seeds" ON public.playoff_seeds
  FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

-- Trade review window + league vote
ALTER TABLE public.league_trades ADD COLUMN IF NOT EXISTS review_until TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.league_trade_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  trade_id UUID NOT NULL REFERENCES public.league_trades(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  vote TEXT NOT NULL DEFAULT 'veto',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (trade_id, user_id)
);
CREATE INDEX IF NOT EXISTS league_trade_votes_trade_idx ON public.league_trade_votes (trade_id);

GRANT SELECT ON public.league_trade_votes TO authenticated;
GRANT ALL ON public.league_trade_votes TO service_role;
ALTER TABLE public.league_trade_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read trade votes" ON public.league_trade_votes
  FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));