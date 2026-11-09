/* Games: Perfect Season, Build-a-Player, 1v1 and the daily ball-knowledge
   games. Every write goes through server functions (service role), which
   replay each run from its seed and choices before storing, ranking or paying
   it. People can read their own runs, progress and duels. Idempotent.

   games_runs: one row per run. A Daily allows one finished run per game,
   sport and Eastern day. `score` is the leaderboard number (higher is better).
   games_progress: Games streak, perfect seasons by sport, badges, 1v1 wins and
   recent spins (so Unlimited doesn't deal the same team-season again soon).
   games_grid_answers: how many people used each player in each Daily Grid
   square, for rarity. games_duels: Build-a-Player 1v1 matches. */

CREATE TABLE IF NOT EXISTS public.games_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL CHECK (sport IN ('nba', 'nfl', 'wnba')),
  game text NOT NULL CHECK (game IN ('perfect', 'builder', 'duel', 'mystery', 'grid', 'path', 'chain', 'higher', 'match', 'rank')),
  mode text NOT NULL DEFAULT 'unlimited' CHECK (mode IN ('daily', 'unlimited')),
  variant text NOT NULL DEFAULT '',
  day date NOT NULL,
  seed bigint NOT NULL,
  pack_version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  submission jsonb,
  score numeric NOT NULL DEFAULT 0,
  line text NOT NULL DEFAULT '',
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  points integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS games_runs_daily_once_idx
  ON public.games_runs (user_id, game, sport, day) WHERE mode = 'daily';
CREATE INDEX IF NOT EXISTS games_runs_board_idx
  ON public.games_runs (game, sport, mode, day, score DESC) WHERE status = 'done';
CREATE INDEX IF NOT EXISTS games_runs_user_idx ON public.games_runs (user_id, created_at DESC);

ALTER TABLE public.games_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_runs FROM anon, authenticated;
GRANT SELECT ON public.games_runs TO authenticated;
GRANT ALL ON public.games_runs TO service_role;
DROP POLICY IF EXISTS "Read your own game runs" ON public.games_runs;
CREATE POLICY "Read your own game runs" ON public.games_runs FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.games_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  last_day date,
  perfect jsonb NOT NULL DEFAULT '{}'::jsonb,
  badges text[] NOT NULL DEFAULT '{}',
  duel_wins integer NOT NULL DEFAULT 0,
  recent jsonb NOT NULL DEFAULT '{}'::jsonb,
  sound boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.games_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_progress FROM anon, authenticated;
GRANT SELECT ON public.games_progress TO authenticated;
GRANT ALL ON public.games_progress TO service_role;
DROP POLICY IF EXISTS "Read your own games progress" ON public.games_progress;
CREATE POLICY "Read your own games progress" ON public.games_progress FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.games_grid_answers (
  day date NOT NULL,
  sport text NOT NULL,
  pack_version integer NOT NULL,
  cell smallint NOT NULL CHECK (cell BETWEEN 0 AND 8),
  player integer NOT NULL,
  n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, sport, pack_version, cell, player)
);

ALTER TABLE public.games_grid_answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_grid_answers FROM anon, authenticated;
GRANT ALL ON public.games_grid_answers TO service_role;

CREATE OR REPLACE FUNCTION public.games_grid_bump(_day date, _sport text, _v integer, _cell smallint, _player integer)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.games_grid_answers (day, sport, pack_version, cell, player, n)
  VALUES (_day, _sport, _v, _cell, _player, 1)
  ON CONFLICT (day, sport, pack_version, cell, player) DO UPDATE SET n = games_grid_answers.n + 1;
$$;
REVOKE ALL ON FUNCTION public.games_grid_bump(date, text, integer, smallint, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.games_grid_bump(date, text, integer, smallint, integer) TO service_role;

CREATE TABLE IF NOT EXISTS public.games_duels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL CHECK (sport IN ('nba', 'nfl', 'wnba')),
  version text NOT NULL,
  seed bigint NOT NULL,
  pack_version integer NOT NULL DEFAULT 1,
  a_user uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  b_user uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  league_id uuid,
  code text NOT NULL UNIQUE,
  ranked boolean NOT NULL DEFAULT false,
  open_match boolean NOT NULL DEFAULT false,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  move_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'done', 'expired')),
  winner text CHECK (winner IN ('a', 'b')),
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS games_duels_a_idx ON public.games_duels (a_user, updated_at DESC);
CREATE INDEX IF NOT EXISTS games_duels_b_idx ON public.games_duels (b_user, updated_at DESC);
CREATE INDEX IF NOT EXISTS games_duels_open_idx ON public.games_duels (sport, version, created_at) WHERE status = 'waiting' AND open_match;

ALTER TABLE public.games_duels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_duels FROM anon, authenticated;
GRANT SELECT ON public.games_duels TO authenticated;
GRANT ALL ON public.games_duels TO service_role;
DROP POLICY IF EXISTS "Players read their duels" ON public.games_duels;
CREATE POLICY "Players read their duels" ON public.games_duels FOR SELECT TO authenticated USING (auth.uid() = a_user OR auth.uid() = b_user);

-- Games payouts can never be paid twice (same guard as every other one-time reward).
DROP INDEX IF EXISTS public.predict_ledger_once_idx;
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback', 'live_pick', 'live_pick_streak',
    'games_daily', 'games_daily_good', 'games_sweep', 'games_unlimited', 'games_top10', 'games_duel', 'games_perfect', 'games_streak7', 'games_streak30');

-- A Games switch for notifications (your turn in a 1v1, challenges, streak reminders).
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS games boolean NOT NULL DEFAULT true;
