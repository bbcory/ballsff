-- Gameday (Dec 22, 2026): play now, online and ranked for the playable sports, on their own.
-- One room table for every sport (it takes over from jump_matches and hoop_matches, which only ever held
-- test games), ranks per sport per monthly season, and what each season paid. The plays go phone to phone over
-- a realtime broadcast channel and are never stored. Everything here is written only by server functions
-- (service role): lib/gameday/gameday.functions.ts.
CREATE TABLE IF NOT EXISTS public.gameday_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL CHECK (sport IN ('nfl', 'nba', 'mlb', 'nhl')),
  code text NOT NULL UNIQUE,
  mode text NOT NULL CHECK (mode IN ('ranked', 'casual', 'friend')),
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'done', 'expired')),
  host uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guest uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  host_team integer NOT NULL CHECK (host_team BETWEEN 0 AND 39),
  guest_team integer CHECK (guest_team BETWEEN 0 AND 39),
  seed bigint NOT NULL,
  -- The host's rating while waiting: who the queue may pair them with.
  seek integer NOT NULL DEFAULT 1000,
  season text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Each phone writes only its own two columns, so neither can wipe the other's.
  host_beat jsonb,
  guest_beat jsonb,
  host_report jsonb,
  guest_report jsonb,
  score integer[],
  winner uuid,
  why text,
  rated boolean NOT NULL DEFAULT false,
  -- Rating before and after, by user, for a rated game.
  moves jsonb,
  -- BB Points each player got for it.
  paid jsonb,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gameday_matches_host_idx ON public.gameday_matches (host, created_at DESC);
CREATE INDEX IF NOT EXISTS gameday_matches_guest_idx ON public.gameday_matches (guest, created_at DESC);
CREATE INDEX IF NOT EXISTS gameday_matches_open_idx ON public.gameday_matches (sport, mode, created_at) WHERE status = 'lobby';

ALTER TABLE public.gameday_matches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gameday_matches FROM anon, authenticated;
GRANT SELECT ON public.gameday_matches TO authenticated;
GRANT ALL ON public.gameday_matches TO service_role;
DROP POLICY IF EXISTS "Players read their gameday matches" ON public.gameday_matches;
CREATE POLICY "Players read their gameday matches" ON public.gameday_matches FOR SELECT TO authenticated
  USING (auth.uid() = host OR auth.uid() = guest);

CREATE TABLE IF NOT EXISTS public.gameday_ranks (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  season text NOT NULL,
  rating integer NOT NULL DEFAULT 1000,
  peak integer NOT NULL DEFAULT 1000,
  games integer NOT NULL DEFAULT 0,
  -- Placement games this season asks for; ranked (and on the board) once games reaches it.
  need integer NOT NULL DEFAULT 5,
  placed boolean NOT NULL DEFAULT false,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  draws integer NOT NULL DEFAULT 0,
  streak integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sport, season)
);
CREATE INDEX IF NOT EXISTS gameday_ranks_board_idx ON public.gameday_ranks (sport, season, rating DESC) WHERE placed;

ALTER TABLE public.gameday_ranks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gameday_ranks FROM anon, authenticated;
GRANT SELECT ON public.gameday_ranks TO authenticated;
GRANT ALL ON public.gameday_ranks TO service_role;
DROP POLICY IF EXISTS "Signed-in people read gameday ranks" ON public.gameday_ranks;
CREATE POLICY "Signed-in people read gameday ranks" ON public.gameday_ranks FOR SELECT TO authenticated USING (true);

-- One row per finished season per sport: who won it, and whether everyone has been paid.
CREATE TABLE IF NOT EXISTS public.gameday_seasons (
  sport text NOT NULL,
  season text NOT NULL,
  preseason boolean NOT NULL DEFAULT false,
  champion uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  players integer NOT NULL DEFAULT 0,
  done boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, season)
);
ALTER TABLE public.gameday_seasons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gameday_seasons FROM anon, authenticated;
GRANT SELECT ON public.gameday_seasons TO authenticated;
GRANT ALL ON public.gameday_seasons TO service_role;
DROP POLICY IF EXISTS "Signed-in people read gameday seasons" ON public.gameday_seasons;
CREATE POLICY "Signed-in people read gameday seasons" ON public.gameday_seasons FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.gameday_results (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  season text NOT NULL,
  place integer NOT NULL,
  rating integer NOT NULL,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  champion boolean NOT NULL DEFAULT false,
  points integer NOT NULL DEFAULT 0,
  paid boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, sport, season)
);
CREATE INDEX IF NOT EXISTS gameday_results_season_idx ON public.gameday_results (sport, season, place);
ALTER TABLE public.gameday_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gameday_results FROM anon, authenticated;
GRANT SELECT ON public.gameday_results TO authenticated;
GRANT ALL ON public.gameday_results TO service_role;
DROP POLICY IF EXISTS "Signed-in people read gameday results" ON public.gameday_results;
CREATE POLICY "Signed-in people read gameday results" ON public.gameday_results FOR SELECT TO authenticated USING (true);

-- The champion's title: never sold (active = false), given when a season closes.
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort, rarity, active) VALUES
  ('title_gd_champ_nfl','Title: Football Champion','Won a Gameday ranked season in football. Can''t be bought.','title',0,'user',1,'permanent','always','{}',940,'legendary',false),
  ('title_gd_champ_nba','Title: Basketball Champion','Won a Gameday ranked season in basketball. Can''t be bought.','title',0,'user',1,'permanent','always','{}',941,'legendary',false)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, active = false, cost = 0;
