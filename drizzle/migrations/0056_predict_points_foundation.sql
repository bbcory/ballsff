-- Predict pillar: wallets, ledger, markets, picks, mini games, shop, badges.

CREATE TABLE public.predict_wallets (
  user_id uuid PRIMARY KEY,
  balance integer NOT NULL DEFAULT 0,
  lifetime_earned integer NOT NULL DEFAULT 0,
  lifetime_spent integer NOT NULL DEFAULT 0,
  age_ack boolean NOT NULL DEFAULT false,
  onboarded boolean NOT NULL DEFAULT false,
  last_checkin_date date,
  checkin_streak integer NOT NULL DEFAULT 0,
  daily_date date,
  daily_earned integer NOT NULL DEFAULT 0,
  daily_overflow integer NOT NULL DEFAULT 0,
  daily_risked integer NOT NULL DEFAULT 0,
  daily_free_rewarded integer NOT NULL DEFAULT 0,
  daily_play_count integer NOT NULL DEFAULT 0,
  daily_watch_pts integer NOT NULL DEFAULT 0,
  watch_seconds integer NOT NULL DEFAULT 0,
  free_streak integer NOT NULL DEFAULT 0,
  best_free_streak integer NOT NULL DEFAULT 0,
  free_milestones jsonb NOT NULL DEFAULT '[]'::jsonb,
  play_streak integer NOT NULL DEFAULT 0,
  best_play_streak integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.predict_wallets TO authenticated;
GRANT ALL ON public.predict_wallets TO service_role;
ALTER TABLE public.predict_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own wallet" ON public.predict_wallets FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.predict_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount integer NOT NULL,
  reason text NOT NULL,
  ref_type text NOT NULL DEFAULT '',
  ref_id text NOT NULL DEFAULT '',
  balance_after integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX predict_ledger_user_idx ON public.predict_ledger (user_id, created_at DESC);
GRANT SELECT ON public.predict_ledger TO authenticated;
GRANT ALL ON public.predict_ledger TO service_role;
ALTER TABLE public.predict_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ledger" ON public.predict_ledger FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.predict_markets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  game_id uuid REFERENCES public.sport_games(id) ON DELETE CASCADE,
  external_game_id text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('winner','total','player_prop','special')),
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  player_id text NOT NULL DEFAULT '',
  player_name text NOT NULL DEFAULT '',
  stat_key text NOT NULL DEFAULT '',
  line numeric,
  side_a text NOT NULL,
  side_b text NOT NULL,
  side_a_key text NOT NULL DEFAULT 'a',
  side_b_key text NOT NULL DEFAULT 'b',
  mult_a numeric NOT NULL DEFAULT 1.85,
  mult_b numeric NOT NULL DEFAULT 1.85,
  lock_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','locked','pending','graded','void')),
  result_side text NOT NULL DEFAULT '',
  settle_value numeric,
  graded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX predict_markets_unique_idx
  ON public.predict_markets (sport, external_game_id, kind, player_id, stat_key);
CREATE INDEX predict_markets_lock_idx ON public.predict_markets (status, lock_at);
CREATE INDEX predict_markets_game_idx ON public.predict_markets (game_id);
GRANT SELECT ON public.predict_markets TO authenticated;
GRANT ALL ON public.predict_markets TO service_role;
ALTER TABLE public.predict_markets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Markets readable" ON public.predict_markets FOR SELECT TO authenticated USING (true);

CREATE TABLE public.predict_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  market_id uuid NOT NULL REFERENCES public.predict_markets(id) ON DELETE CASCADE,
  sport text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT '',
  mode text NOT NULL CHECK (mode IN ('free','play')),
  side text NOT NULL,
  side_label text NOT NULL DEFAULT '',
  stake integer NOT NULL DEFAULT 0,
  multiplier numeric NOT NULL DEFAULT 0,
  boost numeric NOT NULL DEFAULT 1,
  potential_return integer NOT NULL DEFAULT 0,
  rewardable boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','locked','pending','graded')),
  result text NOT NULL DEFAULT '' CHECK (result IN ('','win','loss','void','push')),
  pts_delta integer NOT NULL DEFAULT 0,
  streak_after integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz,
  UNIQUE (user_id, market_id)
);
CREATE INDEX predict_picks_user_idx ON public.predict_picks (user_id, created_at DESC);
CREATE INDEX predict_picks_market_idx ON public.predict_picks (market_id);
CREATE INDEX predict_picks_graded_idx ON public.predict_picks (user_id, mode, graded_at DESC);
GRANT SELECT ON public.predict_picks TO authenticated;
GRANT ALL ON public.predict_picks TO service_role;
ALTER TABLE public.predict_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own picks" ON public.predict_picks FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.predict_mini_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  game_type text NOT NULL CHECK (game_type IN ('quick_snap','drive','hot_take')),
  run_date date NOT NULL DEFAULT (now() AT TIME ZONE 'America/New_York')::date,
  entry_fee integer NOT NULL DEFAULT 0,
  prompt jsonb NOT NULL DEFAULT '{}'::jsonb,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct integer NOT NULL DEFAULT 0,
  total integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending','graded','void')),
  pts_delta integer NOT NULL DEFAULT 0,
  lock_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  graded_at timestamptz
);
CREATE INDEX predict_mini_user_idx ON public.predict_mini_runs (user_id, created_at DESC);
CREATE INDEX predict_mini_pending_idx ON public.predict_mini_runs (status, lock_at);
GRANT SELECT ON public.predict_mini_runs TO authenticated;
GRANT ALL ON public.predict_mini_runs TO service_role;
ALTER TABLE public.predict_mini_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own mini runs" ON public.predict_mini_runs FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.predict_trivia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  choices jsonb NOT NULL,
  answer integer NOT NULL,
  sport text NOT NULL DEFAULT 'general',
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.predict_trivia TO authenticated;
GRANT ALL ON public.predict_trivia TO service_role;
ALTER TABLE public.predict_trivia ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Trivia readable" ON public.predict_trivia FOR SELECT TO authenticated USING (active);

CREATE TABLE public.predict_shop_items (
  slug text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('banner','flair','lock_anim','badge_frame')),
  cost integer NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  blurb text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.predict_shop_items TO authenticated;
GRANT ALL ON public.predict_shop_items TO service_role;
ALTER TABLE public.predict_shop_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop readable" ON public.predict_shop_items FOR SELECT TO authenticated USING (active);

CREATE TABLE public.predict_user_items (
  user_id uuid NOT NULL,
  item_slug text NOT NULL REFERENCES public.predict_shop_items(slug) ON DELETE CASCADE,
  equipped boolean NOT NULL DEFAULT false,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_slug)
);
GRANT SELECT ON public.predict_user_items TO authenticated;
GRANT ALL ON public.predict_user_items TO service_role;
ALTER TABLE public.predict_user_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own items" ON public.predict_user_items FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Account-level badges (separate from team-level league awards).
CREATE TABLE public.badge_catalog (
  slug text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('common','rare','epic','legendary','iconic')),
  source text NOT NULL CHECK (source IN ('fantasy','scores','predict')),
  icon text NOT NULL DEFAULT 'trophy',
  goal integer NOT NULL DEFAULT 1,
  hint text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.badge_catalog TO authenticated;
GRANT SELECT ON public.badge_catalog TO anon;
GRANT ALL ON public.badge_catalog TO service_role;
ALTER TABLE public.badge_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Badge catalog public" ON public.badge_catalog FOR SELECT USING (true);

CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  badge_slug text NOT NULL REFERENCES public.badge_catalog(slug) ON DELETE CASCADE,
  detail text NOT NULL DEFAULT '',
  season integer,
  league_id uuid,
  seen boolean NOT NULL DEFAULT false,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, badge_slug)
);
CREATE INDEX user_badges_user_idx ON public.user_badges (user_id, earned_at DESC);
GRANT SELECT, UPDATE ON public.user_badges TO authenticated;
GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Badges readable" ON public.user_badges FOR SELECT TO authenticated USING (true);
CREATE POLICY "Mark own badges seen" ON public.user_badges FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.badge_progress (
  user_id uuid NOT NULL,
  badge_slug text NOT NULL REFERENCES public.badge_catalog(slug) ON DELETE CASCADE,
  value integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_slug)
);
GRANT SELECT ON public.badge_progress TO authenticated;
GRANT ALL ON public.badge_progress TO service_role;
ALTER TABLE public.badge_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own progress" ON public.badge_progress FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.user_badge_showcase (
  user_id uuid NOT NULL,
  slot integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
  badge_slug text NOT NULL REFERENCES public.badge_catalog(slug) ON DELETE CASCADE,
  PRIMARY KEY (user_id, slot)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_badge_showcase TO authenticated;
GRANT ALL ON public.user_badge_showcase TO service_role;
ALTER TABLE public.user_badge_showcase ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Showcase readable" ON public.user_badge_showcase FOR SELECT TO authenticated USING (true);
CREATE POLICY "Own showcase write" ON public.user_badge_showcase FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
