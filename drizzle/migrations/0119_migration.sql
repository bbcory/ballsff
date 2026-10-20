CREATE TABLE public.breakout_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  season int NOT NULL,
  week int NOT NULL,
  mode text NOT NULL,
  player_id text NOT NULL,
  name text NOT NULL,
  pos text NOT NULL,
  team text,
  tier text NOT NULL,
  score int NOT NULL,
  confidence int NOT NULL,
  now_rank int NOT NULL,
  ceiling_rank int NOT NULL,
  rate_at_call numeric NOT NULL,
  ceiling_rate numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, season, week, mode, player_id)
);
GRANT SELECT ON public.breakout_calls TO anon, authenticated;
GRANT ALL ON public.breakout_calls TO service_role;
ALTER TABLE public.breakout_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Breakout calls are public" ON public.breakout_calls FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX breakout_calls_lookup ON public.breakout_calls (sport, mode, season, week);