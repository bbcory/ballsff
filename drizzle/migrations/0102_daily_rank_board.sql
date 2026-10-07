CREATE TABLE IF NOT EXISTS public.daily_rank_board (
  sport TEXT NOT NULL,
  player_id TEXT NOT NULL,
  rank INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, player_id)
);
GRANT SELECT ON public.daily_rank_board TO authenticated;
GRANT ALL ON public.daily_rank_board TO service_role;
ALTER TABLE public.daily_rank_board ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read daily rank board" ON public.daily_rank_board FOR SELECT TO authenticated USING (true);