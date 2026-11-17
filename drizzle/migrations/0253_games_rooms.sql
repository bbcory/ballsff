/* Multiplayer Games rooms: Spin Draft (1v1 and rooms up to 8) and head-to-head
   races of the daily games (same puzzle for everyone in the room). A room is a seed
   plus a move list; the server replays every move (lib/games/spin.ts, verify.ts). */
CREATE TABLE IF NOT EXISTS public.games_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('spin', 'race')),
  sport text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  seed bigint NOT NULL,
  host uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  players uuid[] NOT NULL DEFAULT '{}',
  invited uuid[] NOT NULL DEFAULT '{}',
  max_players integer NOT NULL DEFAULT 2 CHECK (max_players BETWEEN 2 AND 8),
  open_match boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'done', 'expired')),
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  move_count integer NOT NULL DEFAULT 0,
  result jsonb,
  winner uuid,
  rematch_of uuid REFERENCES public.games_rooms(id) ON DELETE SET NULL,
  rematch_id uuid,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS games_rooms_players_idx ON public.games_rooms USING gin (players);
CREATE INDEX IF NOT EXISTS games_rooms_invited_idx ON public.games_rooms USING gin (invited);
CREATE INDEX IF NOT EXISTS games_rooms_open_idx ON public.games_rooms (kind, sport, created_at) WHERE status = 'lobby' AND open_match;

ALTER TABLE public.games_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games_rooms FROM anon, authenticated;
GRANT SELECT ON public.games_rooms TO authenticated;
GRANT ALL ON public.games_rooms TO service_role;
DROP POLICY IF EXISTS "Players read their rooms" ON public.games_rooms;
CREATE POLICY "Players read their rooms" ON public.games_rooms FOR SELECT TO authenticated
  USING (auth.uid() = host OR auth.uid() = ANY (players) OR auth.uid() = ANY (invited));

-- Rooms update live for everyone in them.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'games_rooms') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.games_rooms;
    END IF;
  END IF;
END $$;
