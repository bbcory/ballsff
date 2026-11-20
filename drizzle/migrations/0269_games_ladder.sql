/* The 1v1 ladder. One row per player: a rating that moves with every ranked 1v1,
   the season (Eastern month) it belongs to, and counts. Rules are pure in
   src/lib/games/ladder.ts; only the server writes here. Season payouts are
   once-only ledger rows (ref_type games_ladder, ref_id = season). */
CREATE TABLE IF NOT EXISTS public.games_ladder (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  season text NOT NULL,
  rating integer NOT NULL DEFAULT 1000,
  played integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  peak integer NOT NULL DEFAULT 1000,
  season_played integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS games_ladder_rating_idx ON public.games_ladder (season, rating DESC);

ALTER TABLE public.games_ladder ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_ladder FROM anon, authenticated;
GRANT SELECT ON public.games_ladder TO authenticated;
GRANT ALL ON public.games_ladder TO service_role;
DROP POLICY IF EXISTS "Signed-in players read the ladder" ON public.games_ladder;
CREATE POLICY "Signed-in players read the ladder" ON public.games_ladder FOR SELECT TO authenticated USING (true);

DROP INDEX IF EXISTS public.predict_ledger_once_idx;
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback', 'live_pick', 'live_pick_streak',
    'games_daily', 'games_daily_good', 'games_sweep', 'games_unlimited', 'games_top10', 'games_duel', 'games_perfect', 'games_streak7', 'games_streak30',
    'card_pay', 'games_ladder');
