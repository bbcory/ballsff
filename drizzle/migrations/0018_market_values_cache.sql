CREATE TABLE IF NOT EXISTS public.market_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'fantasycalc',
  match_key text NOT NULL,
  player_id uuid REFERENCES public.nfl_players(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  position text NOT NULL,
  value numeric NOT NULL DEFAULT 0,
  overall_rank integer,
  position_rank integer,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, match_key)
);

CREATE INDEX IF NOT EXISTS market_values_player_idx ON public.market_values (player_id);

GRANT SELECT ON public.market_values TO authenticated;
GRANT ALL ON public.market_values TO service_role;

ALTER TABLE public.market_values ENABLE ROW LEVEL SECURITY;

CREATE POLICY "market values readable by signed in users"
  ON public.market_values FOR SELECT TO authenticated USING (true);
