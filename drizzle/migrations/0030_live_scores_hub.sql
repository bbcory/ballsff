-- Public live scores hub: play-by-play storage, follows, and public reads.

-- 1. Anyone (signed out included) may read cached NFL game state.
GRANT SELECT ON public.nfl_games TO anon;
CREATE POLICY "Anyone can read NFL games" ON public.nfl_games FOR SELECT TO anon USING (true);

-- 2. Play-by-play feed, keyed by the scoreboard's game id.
CREATE TABLE public.game_plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL DEFAULT 'nfl',
  external_game_id text NOT NULL,
  season integer NOT NULL,
  week integer,
  sequence bigint NOT NULL,
  period integer NOT NULL DEFAULT 0,
  clock text NOT NULL DEFAULT '',
  team text NOT NULL DEFAULT '',
  play_type text NOT NULL DEFAULT '',
  text text NOT NULL DEFAULT '',
  is_scoring boolean NOT NULL DEFAULT false,
  is_turnover boolean NOT NULL DEFAULT false,
  home_score integer NOT NULL DEFAULT 0,
  away_score integer NOT NULL DEFAULT 0,
  drive_id text,
  wallclock timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, external_game_id, sequence)
);
CREATE INDEX game_plays_game_seq_idx ON public.game_plays (external_game_id, sequence DESC);
CREATE INDEX game_plays_season_week_idx ON public.game_plays (season, week);

GRANT SELECT ON public.game_plays TO anon;
GRANT SELECT ON public.game_plays TO authenticated;
GRANT ALL ON public.game_plays TO service_role;
ALTER TABLE public.game_plays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read plays" ON public.game_plays FOR SELECT TO anon USING (true);
CREATE POLICY "Signed-in users can read plays" ON public.game_plays FOR SELECT TO authenticated USING (true);

-- 3. Followed games / teams (drives alerts and sorting).
CREATE TABLE public.game_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport text NOT NULL DEFAULT 'nfl',
  external_game_id text,
  team_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, external_game_id, team_code)
);
CREATE INDEX game_follows_user_idx ON public.game_follows (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_follows TO authenticated;
GRANT ALL ON public.game_follows TO service_role;
ALTER TABLE public.game_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own follows select" ON public.game_follows FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own follows insert" ON public.game_follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own follows delete" ON public.game_follows FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 4. Alert bookkeeping so a score is never announced twice.
CREATE TABLE public.game_alert_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_game_id text NOT NULL,
  kind text NOT NULL,
  ref text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (external_game_id, kind, ref)
);
GRANT ALL ON public.game_alert_log TO service_role;
ALTER TABLE public.game_alert_log ENABLE ROW LEVEL SECURITY;

-- 5. Live delivery to open screens.
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_plays;
ALTER PUBLICATION supabase_realtime ADD TABLE public.nfl_games;