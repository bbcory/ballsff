/* The nightly trivia show (rules: src/lib/trivia-show.ts). One row per Eastern day
   with that night's questions and answers, and one row per player per night.
   Both tables are server-only: answers must never reach a phone before the reveal,
   so nothing here is readable by signed-in users directly. */
CREATE TABLE IF NOT EXISTS public.trivia_shows (
  day text PRIMARY KEY,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  spares jsonb NOT NULL DEFAULT '[]'::jsonb,
  starts_at timestamptz NOT NULL,
  approved_by uuid,
  approved_at timestamptz,
  voided integer[] NOT NULL DEFAULT '{}',
  settled_at timestamptz,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.trivia_entries (
  day text NOT NULL REFERENCES public.trivia_shows(day) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  paid integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, user_id)
);
CREATE INDEX IF NOT EXISTS trivia_entries_user_idx ON public.trivia_entries (user_id, day DESC);

ALTER TABLE public.trivia_shows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trivia_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trivia_shows FROM anon, authenticated;
REVOKE ALL ON public.trivia_entries FROM anon, authenticated;
GRANT ALL ON public.trivia_shows TO service_role;
GRANT ALL ON public.trivia_entries TO service_role;
GRANT SELECT ON public.trivia_entries TO authenticated;
DROP POLICY IF EXISTS "Players read their own trivia entries" ON public.trivia_entries;
CREATE POLICY "Players read their own trivia entries" ON public.trivia_entries FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP INDEX IF EXISTS public.predict_ledger_once_idx;
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback', 'live_pick', 'live_pick_streak',
    'games_daily', 'games_daily_good', 'games_sweep', 'games_unlimited', 'games_top10', 'games_duel', 'games_perfect', 'games_streak7', 'games_streak30',
    'card_pay', 'games_ladder', 'trivia_show');
