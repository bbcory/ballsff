/* Spin Draft solo results for the "best teams drafted" boards. Each row is replayed
   and scored on the server from the seed and the picks (lib/games/spin.ts). */
CREATE TABLE IF NOT EXISTS public.games_spin_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seed bigint NOT NULL,
  total numeric NOT NULL,
  best numeric NOT NULL,
  grade text NOT NULL,
  picks jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, seed)
);
CREATE INDEX IF NOT EXISTS games_spin_scores_total_idx ON public.games_spin_scores (total DESC);
CREATE INDEX IF NOT EXISTS games_spin_scores_week_idx ON public.games_spin_scores (created_at DESC, total DESC);
ALTER TABLE public.games_spin_scores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_spin_scores FROM anon, authenticated;
GRANT ALL ON public.games_spin_scores TO service_role;
