CREATE TABLE public.sport_month_sync (
  sport text NOT NULL,
  month text NOT NULL,
  games integer NOT NULL DEFAULT 0,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, month)
);

GRANT SELECT ON public.sport_month_sync TO anon;
GRANT SELECT ON public.sport_month_sync TO authenticated;
GRANT ALL ON public.sport_month_sync TO service_role;

ALTER TABLE public.sport_month_sync ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read schedule sync state"
ON public.sport_month_sync FOR SELECT
USING (true);

CREATE INDEX IF NOT EXISTS sport_games_sport_date_idx ON public.sport_games (sport, game_date);