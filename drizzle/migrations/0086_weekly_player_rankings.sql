CREATE TABLE public.weekly_player_rankings (
  season int NOT NULL,
  week int NOT NULL,
  player_id uuid NOT NULL,
  position text NOT NULL,
  pos_rank int NOT NULL,
  overall_rank int NOT NULL,
  score numeric NOT NULL DEFAULT 0,
  our_proj numeric,
  market_proj numeric,
  espn_pos_rank int,
  opponent text NOT NULL DEFAULT '',
  matchup_grade int,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (season, week, player_id)
);
GRANT SELECT ON public.weekly_player_rankings TO authenticated, anon;
GRANT ALL ON public.weekly_player_rankings TO service_role;
ALTER TABLE public.weekly_player_rankings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Weekly rankings are readable" ON public.weekly_player_rankings FOR SELECT USING (true);
CREATE INDEX weekly_player_rankings_week_idx ON public.weekly_player_rankings (season, week, overall_rank);