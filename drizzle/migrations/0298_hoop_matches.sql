-- Rebuild NBA · Gameday online (playable basketball, head to head): match rooms and the ladder.
-- A row holds who is playing, their NBA teams, the shared seed, the quarter length and the final score. The game
-- itself goes phone to phone over a realtime broadcast channel (hoop-live-<id>) and is never stored.
-- Written only by server functions (service role); players can read their own rooms and everyone signed in can
-- read the ladder.
CREATE TABLE IF NOT EXISTS public.hoop_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  host uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guest uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  open_match boolean NOT NULL DEFAULT false,
  ranked boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'done', 'expired')),
  seed bigint NOT NULL,
  host_team integer NOT NULL CHECK (host_team BETWEEN 0 AND 39),
  guest_team integer CHECK (guest_team BETWEEN 0 AND 39),
  quarter integer NOT NULL DEFAULT 4 CHECK (quarter BETWEEN 3 AND 5),
  score integer[],
  reports jsonb NOT NULL DEFAULT '{}'::jsonb,
  winner uuid,
  rated boolean NOT NULL DEFAULT false,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hoop_matches_host_idx ON public.hoop_matches (host, created_at DESC);
CREATE INDEX IF NOT EXISTS hoop_matches_guest_idx ON public.hoop_matches (guest, created_at DESC);
CREATE INDEX IF NOT EXISTS hoop_matches_open_idx ON public.hoop_matches (created_at) WHERE status = 'lobby' AND open_match;

ALTER TABLE public.hoop_matches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hoop_matches FROM anon, authenticated;
GRANT SELECT ON public.hoop_matches TO authenticated;
GRANT ALL ON public.hoop_matches TO service_role;
DROP POLICY IF EXISTS "Players read their hoop matches" ON public.hoop_matches;
CREATE POLICY "Players read their hoop matches" ON public.hoop_matches FOR SELECT TO authenticated
  USING (auth.uid() = host OR auth.uid() = guest);

CREATE TABLE IF NOT EXISTS public.hoop_ladder (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL DEFAULT 1000,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hoop_ladder_rating_idx ON public.hoop_ladder (rating DESC);

ALTER TABLE public.hoop_ladder ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hoop_ladder FROM anon, authenticated;
GRANT SELECT ON public.hoop_ladder TO authenticated;
GRANT ALL ON public.hoop_ladder TO service_role;
DROP POLICY IF EXISTS "Signed-in users read the hoop ladder" ON public.hoop_ladder;
CREATE POLICY "Signed-in users read the hoop ladder" ON public.hoop_ladder FOR SELECT TO authenticated USING (true);
