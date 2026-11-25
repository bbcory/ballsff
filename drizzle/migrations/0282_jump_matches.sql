/* Jump In online (Rebuild, admin testing): head-to-head matches and the ladder.
   A match row is the room: who is in it, which NFL teams, the shared seed and the
   final score. The down-by-down play goes phone to phone over a realtime broadcast
   channel and is never stored. All writes go through server functions
   (lib/jump-online.functions.ts) with the service role. */
CREATE TABLE IF NOT EXISTS public.jump_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  host uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guest uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  open_match boolean NOT NULL DEFAULT false,
  ranked boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'done', 'expired')),
  seed bigint NOT NULL,
  host_team integer NOT NULL CHECK (host_team BETWEEN 0 AND 31),
  guest_team integer CHECK (guest_team BETWEEN 0 AND 31),
  score integer[],
  reports jsonb NOT NULL DEFAULT '{}'::jsonb,
  winner uuid,
  rated boolean NOT NULL DEFAULT false,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jump_matches_host_idx ON public.jump_matches (host, created_at DESC);
CREATE INDEX IF NOT EXISTS jump_matches_guest_idx ON public.jump_matches (guest, created_at DESC);
CREATE INDEX IF NOT EXISTS jump_matches_open_idx ON public.jump_matches (created_at) WHERE status = 'lobby' AND open_match;

ALTER TABLE public.jump_matches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jump_matches FROM anon, authenticated;
GRANT SELECT ON public.jump_matches TO authenticated;
GRANT ALL ON public.jump_matches TO service_role;
DROP POLICY IF EXISTS "Players read their jump matches" ON public.jump_matches;
CREATE POLICY "Players read their jump matches" ON public.jump_matches FOR SELECT TO authenticated
  USING (auth.uid() = host OR auth.uid() = guest);

CREATE TABLE IF NOT EXISTS public.jump_ladder (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL DEFAULT 1000,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  draws integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jump_ladder_rating_idx ON public.jump_ladder (rating DESC);

ALTER TABLE public.jump_ladder ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.jump_ladder FROM anon, authenticated;
GRANT SELECT ON public.jump_ladder TO authenticated;
GRANT ALL ON public.jump_ladder TO service_role;
DROP POLICY IF EXISTS "Signed-in users read the jump ladder" ON public.jump_ladder;
CREATE POLICY "Signed-in users read the jump ladder" ON public.jump_ladder FOR SELECT TO authenticated USING (true);
