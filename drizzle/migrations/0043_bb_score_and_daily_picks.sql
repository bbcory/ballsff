-- Per-player game grades (BB Score). Public read: these are shown on live pages.
CREATE TABLE public.player_game_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  external_game_id text NOT NULL,
  game_date date NOT NULL,
  athlete_id text NOT NULL,
  athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT '',
  impact numeric NOT NULL DEFAULT 0,
  bb_score numeric NOT NULL DEFAULT 0,
  stat_line jsonb NOT NULL DEFAULT '{}'::jsonb,
  components jsonb NOT NULL DEFAULT '{}'::jsonb,
  headline text NOT NULL DEFAULT '',
  is_final boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, external_game_id, athlete_id)
);

GRANT SELECT ON public.player_game_scores TO anon;
GRANT SELECT ON public.player_game_scores TO authenticated;
GRANT ALL ON public.player_game_scores TO service_role;
ALTER TABLE public.player_game_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "player_game_scores public read" ON public.player_game_scores FOR SELECT USING (true);

CREATE INDEX idx_player_game_scores_day ON public.player_game_scores (sport, game_date, bb_score DESC);
CREATE INDEX idx_player_game_scores_game ON public.player_game_scores (sport, external_game_id);
CREATE INDEX idx_player_game_scores_athlete ON public.player_game_scores (athlete_id, game_date DESC);

-- Daily Pick 5: one entry per user, per sport, per slate day.
CREATE TABLE public.daily_pick_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport text NOT NULL,
  game_date date NOT NULL,
  total_score numeric NOT NULL DEFAULT 0,
  scored_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, game_date)
);

GRANT SELECT ON public.daily_pick_entries TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_pick_entries TO authenticated;
GRANT ALL ON public.daily_pick_entries TO service_role;
ALTER TABLE public.daily_pick_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_pick_entries public read" ON public.daily_pick_entries FOR SELECT USING (true);
CREATE POLICY "daily_pick_entries own write" ON public.daily_pick_entries FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_daily_pick_entries_board ON public.daily_pick_entries (sport, game_date, total_score DESC);

CREATE TABLE public.daily_pick_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.daily_pick_entries(id) ON DELETE CASCADE,
  athlete_id text NOT NULL,
  athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  external_game_id text NOT NULL DEFAULT '',
  start_time timestamptz,
  bb_score numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entry_id, athlete_id)
);

GRANT SELECT ON public.daily_pick_selections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_pick_selections TO authenticated;
GRANT ALL ON public.daily_pick_selections TO service_role;
ALTER TABLE public.daily_pick_selections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_pick_selections public read" ON public.daily_pick_selections FOR SELECT USING (true);
CREATE POLICY "daily_pick_selections own write" ON public.daily_pick_selections FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.daily_pick_entries e WHERE e.id = entry_id AND e.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.daily_pick_entries e WHERE e.id = entry_id AND e.user_id = auth.uid()));

-- Daily mini games: one-tap gradeable questions per sport/day.
CREATE TABLE public.mini_game_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sport text NOT NULL,
  game_date date NOT NULL,
  question_key text NOT NULL,
  selection text NOT NULL,
  label text NOT NULL DEFAULT '',
  result text NOT NULL DEFAULT 'pending',
  graded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sport, game_date, question_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mini_game_picks TO authenticated;
GRANT ALL ON public.mini_game_picks TO service_role;
ALTER TABLE public.mini_game_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mini_game_picks own" ON public.mini_game_picks FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_mini_game_picks_day ON public.mini_game_picks (sport, game_date);