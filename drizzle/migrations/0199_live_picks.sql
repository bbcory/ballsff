/* Live Picks: free, no-stakes calls on live games — who wins, who scores
   next, who scores more the rest of the way. Correct calls pay a few BB
   Points (earned only, never bought or lost; no entry, no stakes). Separate
   from Predict. Idempotent.

   live_picks: one row per call. Writes go through server functions only
   (service role); people can read their own picks. base_home / base_away are
   the score when the call was made, so "next score" and "rest of the way"
   settle from that moment. */

CREATE TABLE IF NOT EXISTS public.live_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  competition text NOT NULL DEFAULT '',
  external_game_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('winner', 'next_score', 'rest_of_way')),
  side text NOT NULL CHECK (side IN ('home', 'away')),
  base_home integer NOT NULL DEFAULT 0,
  base_away integer NOT NULL DEFAULT 0,
  period integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'won', 'lost', 'void')),
  points integer NOT NULL DEFAULT 0,
  day date NOT NULL,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);

-- One open call of each kind per game per person.
CREATE UNIQUE INDEX IF NOT EXISTS live_picks_open_once_idx
  ON public.live_picks (user_id, external_game_id, kind) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS live_picks_open_game_idx ON public.live_picks (sport, external_game_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS live_picks_user_idx ON public.live_picks (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS live_picks_user_day_idx ON public.live_picks (user_id, day);

ALTER TABLE public.live_picks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_picks FROM anon, authenticated;
GRANT SELECT ON public.live_picks TO authenticated;
GRANT ALL ON public.live_picks TO service_role;
DROP POLICY IF EXISTS "Read your own live picks" ON public.live_picks;
CREATE POLICY "Read your own live picks" ON public.live_picks FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Pick payouts can never be paid twice (same guard as other one-time rewards).
DROP INDEX IF EXISTS public.predict_ledger_once_idx;
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback', 'live_pick', 'live_pick_streak');
