CREATE TABLE public.live_prop_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  external_game_id text NOT NULL,
  phase_key text NOT NULL,
  phase text NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closes_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, external_game_id, phase_key)
);

CREATE INDEX live_prop_windows_game_idx ON public.live_prop_windows (sport, external_game_id, closes_at DESC);

GRANT SELECT ON public.live_prop_windows TO anon;
GRANT SELECT ON public.live_prop_windows TO authenticated;
GRANT ALL ON public.live_prop_windows TO service_role;

ALTER TABLE public.live_prop_windows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Live prop windows are public" ON public.live_prop_windows
  FOR SELECT TO anon, authenticated USING (true);
