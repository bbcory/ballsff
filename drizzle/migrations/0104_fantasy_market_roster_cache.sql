CREATE TABLE public.fantasy_market_roster_cache (sport text PRIMARY KEY CHECK (sport IN ('nfl','nba','nhl','mlb','ncaaf')), source text NOT NULL DEFAULT 'ESPN', players jsonb NOT NULL DEFAULT '{}'::jsonb, fetched_at timestamptz NOT NULL DEFAULT now(), retry_after timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.fantasy_market_roster_cache TO authenticated;
GRANT ALL ON public.fantasy_market_roster_cache TO service_role;
ALTER TABLE public.fantasy_market_roster_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in users can read public market totals" ON public.fantasy_market_roster_cache FOR SELECT TO authenticated USING (true);
COMMENT ON TABLE public.fantasy_market_roster_cache IS 'Shared external fantasy roster percentages only; no member roster or personal data. Refreshed under a sport-keyed lease.';