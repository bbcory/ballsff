-- Mini Games overhaul + Bank (shop, inventory, flex)

/* ------------------------------------------------ mini game run changes */
ALTER TABLE public.predict_mini_runs DROP CONSTRAINT IF EXISTS predict_mini_runs_game_type_check;
ALTER TABLE public.predict_mini_runs ADD CONSTRAINT predict_mini_runs_game_type_check
  CHECK (game_type IN ('quick_snap','start_sit','drive','streak','hot_take'));
ALTER TABLE public.predict_mini_runs ADD COLUMN IF NOT EXISTS locked_at timestamptz;
ALTER TABLE public.predict_mini_runs ADD COLUMN IF NOT EXISTS streak_after integer;
ALTER TABLE public.predict_mini_runs ADD COLUMN IF NOT EXISTS paid integer NOT NULL DEFAULT 0;
ALTER TABLE public.predict_mini_runs ADD COLUMN IF NOT EXISTS capped boolean NOT NULL DEFAULT false;
ALTER TABLE public.predict_mini_runs ADD COLUMN IF NOT EXISTS league_id uuid;

CREATE TABLE IF NOT EXISTS public.predict_mini_daily (
  user_id uuid NOT NULL,
  run_date date NOT NULL,
  game_type text NOT NULL,
  entries_used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, run_date, game_type)
);
GRANT SELECT ON public.predict_mini_daily TO authenticated;
GRANT ALL ON public.predict_mini_daily TO service_role;
ALTER TABLE public.predict_mini_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own mini daily" ON public.predict_mini_daily FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.predict_mini_meta (
  user_id uuid PRIMARY KEY,
  play_streak_days integer NOT NULL DEFAULT 0,
  last_play_date date,
  streak_game_count integer NOT NULL DEFAULT 0,
  streak_game_best integer NOT NULL DEFAULT 0,
  streak_last_date date,
  play_milestones jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.predict_mini_meta TO authenticated;
GRANT ALL ON public.predict_mini_meta TO service_role;
ALTER TABLE public.predict_mini_meta ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own mini meta" ON public.predict_mini_meta FOR SELECT TO authenticated USING (auth.uid() = user_id);

/* ---------------------------------------------------------------- shop */
CREATE TABLE IF NOT EXISTS public.shop_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  blurb text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('frame','title','ticket','banner','badge','toggle')),
  cost integer NOT NULL DEFAULT 0,
  limit_scope text NOT NULL DEFAULT 'none' CHECK (limit_scope IN ('none','user','league_week')),
  limit_count integer NOT NULL DEFAULT 0,
  duration text NOT NULL DEFAULT 'permanent',
  season_key text NOT NULL DEFAULT 'always',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.shop_items TO authenticated;
GRANT ALL ON public.shop_items TO service_role;
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shop readable" ON public.shop_items FOR SELECT TO authenticated USING (active);

CREATE TABLE IF NOT EXISTS public.user_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  item_id text NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  qty integer NOT NULL DEFAULT 1,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  equipped boolean NOT NULL DEFAULT false,
  UNIQUE (user_id, item_id)
);
GRANT SELECT ON public.user_inventory TO authenticated;
GRANT ALL ON public.user_inventory TO service_role;
ALTER TABLE public.user_inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Inventory readable" ON public.user_inventory FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.league_week_limits (
  league_id uuid NOT NULL,
  item_id text NOT NULL,
  week_key text NOT NULL,
  sold_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (league_id, item_id, week_key)
);
GRANT SELECT ON public.league_week_limits TO authenticated;
GRANT ALL ON public.league_week_limits TO service_role;
ALTER TABLE public.league_week_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Week limits readable" ON public.league_week_limits FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.league_crowns (
  league_id uuid NOT NULL,
  week_key text NOT NULL,
  user_ids uuid[] NOT NULL DEFAULT '{}',
  snapshot_bank integer NOT NULL DEFAULT 0,
  snapped_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, week_key)
);
GRANT SELECT ON public.league_crowns TO authenticated;
GRANT ALL ON public.league_crowns TO service_role;
ALTER TABLE public.league_crowns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Crowns readable" ON public.league_crowns FOR SELECT TO authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.user_showcase (
  user_id uuid PRIMARY KEY,
  hide_bank boolean NOT NULL DEFAULT false,
  equipped_frame text,
  equipped_title text,
  equipped_banner text,
  equipped_ticket text,
  title_expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_showcase TO authenticated;
GRANT ALL ON public.user_showcase TO service_role;
ALTER TABLE public.user_showcase ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Showcase readable" ON public.user_showcase FOR SELECT TO authenticated USING (true);

/* ------------------------------------------------------------ functions */

-- Week key: Monday 3am America/New_York boundary.
CREATE OR REPLACE FUNCTION public.bb_week_key()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT to_char(date_trunc('week', (now() AT TIME ZONE 'America/New_York') - interval '3 hours'), 'IYYY-IW');
$$;

-- Takes the entry fee for a mini game after checking the 15/day cap.
CREATE OR REPLACE FUNCTION public.mini_enter(_uid uuid, _game text, _fee integer)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := public.predict_today(); used integer; m predict_mini_meta;
BEGIN
  SELECT entries_used INTO used FROM predict_mini_daily
    WHERE user_id = _uid AND run_date = t AND game_type = _game;
  IF COALESCE(used, 0) >= 15 THEN RAISE EXCEPTION 'DAILY_LIMIT'; END IF;

  PERFORM public.predict_spend(_uid, _fee, 'mini_' || _game, 'mini');

  INSERT INTO predict_mini_daily (user_id, run_date, game_type, entries_used)
  VALUES (_uid, t, _game, 1)
  ON CONFLICT (user_id, run_date, game_type)
    DO UPDATE SET entries_used = predict_mini_daily.entries_used + 1;

  INSERT INTO predict_mini_meta (user_id, play_streak_days, last_play_date)
  VALUES (_uid, 1, t)
  ON CONFLICT (user_id) DO UPDATE SET
    play_streak_days = CASE
      WHEN predict_mini_meta.last_play_date = t THEN predict_mini_meta.play_streak_days
      WHEN predict_mini_meta.last_play_date = t - 1 THEN predict_mini_meta.play_streak_days + 1
      ELSE 1 END,
    last_play_date = t
  RETURNING * INTO m;

  -- Play streak rewards, once per threshold per week.
  IF m.play_streak_days >= 10 AND COALESCE(m.play_milestones ->> ('w10_' || public.bb_week_key()), '') = '' THEN
    PERFORM public.predict_award(_uid, 60, 'mini_play_streak', 'mini_meta', '10');
    UPDATE predict_mini_meta SET play_milestones =
      play_milestones || jsonb_build_object('w10_' || public.bb_week_key(), 1) WHERE user_id = _uid;
  ELSIF m.play_streak_days >= 5 AND COALESCE(m.play_milestones ->> ('w5_' || public.bb_week_key()), '') = '' THEN
    PERFORM public.predict_award(_uid, 25, 'mini_play_streak', 'mini_meta', '5');
    UPDATE predict_mini_meta SET play_milestones =
      play_milestones || jsonb_build_object('w5_' || public.bb_week_key(), 1) WHERE user_id = _uid;
  END IF;

  RETURN COALESCE(used, 0) + 1;
END $$;

-- Pays a graded mini run. Handles every game type, including voids.
CREATE OR REPLACE FUNCTION public.mini_settle(
  _run uuid, _correct integer, _survived integer DEFAULT NULL, _void boolean DEFAULT false, _your_guy boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r predict_mini_runs; pay integer := 0; paid integer := 0; n integer; st integer := 0;
        m predict_mini_meta;
BEGIN
  SELECT * INTO r FROM predict_mini_runs WHERE id = _run FOR UPDATE;
  IF r.id IS NULL OR r.status IN ('graded','void') THEN RETURN 0; END IF;

  IF _void THEN
    PERFORM public.predict_award(r.user_id, r.entry_fee, 'mini_refund', 'mini', r.id::text, false, false);
    UPDATE predict_mini_runs SET status = 'void', pts_delta = 0, graded_at = now() WHERE id = _run;
    RETURN 0;
  END IF;

  n := COALESCE(_survived, r.total);

  IF r.game_type = 'quick_snap' THEN
    IF n >= 4 THEN pay := CASE WHEN _correct >= 4 THEN (CASE WHEN _your_guy THEN 130 ELSE 120 END)
                               WHEN _correct = 3 THEN 60 ELSE 0 END;
    ELSIF n = 3 THEN pay := CASE WHEN _correct >= 3 THEN 100 WHEN _correct = 2 THEN 50 ELSE 0 END;
    ELSIF n = 2 THEN pay := CASE WHEN _correct >= 2 THEN 70 ELSE 0 END;
    END IF;
  ELSIF r.game_type = 'start_sit' THEN
    pay := CASE WHEN _correct >= 1 THEN 45 ELSE 0 END;
  ELSIF r.game_type = 'drive' THEN
    pay := _correct * 30;
  ELSIF r.game_type = 'hot_take' THEN
    pay := CASE WHEN _correct >= 5 THEN 70 WHEN _correct = 4 THEN 40 ELSE 0 END;
  ELSIF r.game_type = 'streak' THEN
    SELECT * INTO m FROM predict_mini_meta WHERE user_id = r.user_id FOR UPDATE;
    IF _correct >= 1 THEN
      st := COALESCE(m.streak_game_count, 0) + 1;
      pay := CASE WHEN st <= 2 THEN 20 WHEN st <= 4 THEN 35 WHEN st <= 6 THEN 55
                  WHEN st <= 9 THEN 80 WHEN st <= 14 THEN 120 ELSE 150 END;
    ELSE
      st := 0;
    END IF;
    INSERT INTO predict_mini_meta (user_id, streak_game_count, streak_game_best, streak_last_date)
    VALUES (r.user_id, st, st, r.run_date)
    ON CONFLICT (user_id) DO UPDATE SET
      streak_game_count = st,
      streak_game_best = GREATEST(predict_mini_meta.streak_game_best, st),
      streak_last_date = r.run_date;
  END IF;

  IF pay > 0 THEN
    paid := public.predict_award(r.user_id, pay, 'mini_game_win', 'mini', r.id::text, false, true);
  END IF;

  UPDATE predict_mini_runs SET status = 'graded', correct = _correct, total = n,
    pts_delta = paid - r.entry_fee, paid = paid, capped = (paid < pay),
    streak_after = CASE WHEN r.game_type = 'streak' THEN st ELSE r.streak_after END,
    graded_at = now()
  WHERE id = _run;

  -- Badge hooks that live on mini games.
  IF r.game_type = 'quick_snap' AND _correct >= 4 THEN PERFORM public.grant_badge(r.user_id, 'badge_snap44'); END IF;
  IF r.game_type = 'streak' AND st >= 10 THEN PERFORM public.grant_badge(r.user_id, 'badge_streak10'); END IF;

  RETURN paid;
END $$;

-- Buys a shop item: checks limits, spends, writes the ledger, auto-equips.
CREATE OR REPLACE FUNCTION public.shop_buy(_uid uuid, _item text, _league uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it shop_items; wk text := public.bb_week_key(); sold integer; expires timestamptz;
        s user_showcase; equipped boolean := false;
BEGIN
  SELECT * INTO it FROM shop_items WHERE id = _item AND active;
  IF it.id IS NULL THEN RAISE EXCEPTION 'NO_ITEM'; END IF;

  IF it.limit_scope = 'user' AND EXISTS (
      SELECT 1 FROM user_inventory WHERE user_id = _uid AND item_id = _item
        AND (expires_at IS NULL OR expires_at > now())) THEN
    RAISE EXCEPTION 'ALREADY_OWNED';
  END IF;

  IF it.limit_scope = 'league_week' THEN
    IF _league IS NULL THEN RAISE EXCEPTION 'NEEDS_LEAGUE'; END IF;
    SELECT sold_count INTO sold FROM league_week_limits
      WHERE league_id = _league AND item_id = _item AND week_key = wk FOR UPDATE;
    IF COALESCE(sold, 0) >= it.limit_count THEN RAISE EXCEPTION 'SOLD_OUT'; END IF;
  END IF;

  IF it.cost > 0 THEN
    PERFORM public.predict_spend(_uid, it.cost, 'shop_buy', 'shop', _item);
  END IF;

  IF it.duration = 'days:7' THEN expires := now() + interval '7 days'; END IF;

  INSERT INTO user_inventory (user_id, item_id, qty, expires_at)
  VALUES (_uid, _item, 1, expires)
  ON CONFLICT (user_id, item_id) DO UPDATE
    SET qty = user_inventory.qty + 1, expires_at = EXCLUDED.expires_at, acquired_at = now();

  IF it.limit_scope = 'league_week' THEN
    INSERT INTO league_week_limits (league_id, item_id, week_key, sold_count)
    VALUES (_league, _item, wk, 1)
    ON CONFLICT (league_id, item_id, week_key)
      DO UPDATE SET sold_count = league_week_limits.sold_count + 1;
  END IF;

  INSERT INTO user_showcase (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM user_showcase WHERE user_id = _uid FOR UPDATE;

  IF it.kind = 'frame' AND s.equipped_frame IS NULL THEN
    UPDATE user_showcase SET equipped_frame = _item, updated_at = now() WHERE user_id = _uid;
    equipped := true;
  ELSIF it.kind = 'title' AND s.equipped_title IS NULL THEN
    UPDATE user_showcase SET equipped_title = _item, title_expires_at = expires, updated_at = now() WHERE user_id = _uid;
    equipped := true;
  ELSIF it.kind = 'banner' AND s.equipped_banner IS NULL THEN
    UPDATE user_showcase SET equipped_banner = _item, updated_at = now() WHERE user_id = _uid;
    equipped := true;
  ELSIF it.kind = 'ticket' AND s.equipped_ticket IS NULL THEN
    UPDATE user_showcase SET equipped_ticket = _item, updated_at = now() WHERE user_id = _uid;
    equipped := true;
  END IF;

  RETURN jsonb_build_object('equipped', equipped);
END $$;

-- Equips or clears one slot. Free; owning the item is the only requirement.
CREATE OR REPLACE FUNCTION public.shop_equip(_uid uuid, _item text, _on boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE it shop_items; inv user_inventory;
BEGIN
  SELECT * INTO it FROM shop_items WHERE id = _item;
  IF it.id IS NULL THEN RETURN false; END IF;
  INSERT INTO user_showcase (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;

  IF _on THEN
    SELECT * INTO inv FROM user_inventory WHERE user_id = _uid AND item_id = _item;
    IF inv.id IS NULL OR (inv.expires_at IS NOT NULL AND inv.expires_at <= now()) THEN RETURN false; END IF;
  END IF;

  IF it.kind = 'frame' THEN
    UPDATE user_showcase SET equipped_frame = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'title' THEN
    UPDATE user_showcase SET equipped_title = CASE WHEN _on THEN _item ELSE NULL END,
      title_expires_at = CASE WHEN _on THEN (SELECT expires_at FROM user_inventory WHERE user_id = _uid AND item_id = _item) ELSE NULL END,
      updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'banner' THEN
    UPDATE user_showcase SET equipped_banner = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'ticket' THEN
    UPDATE user_showcase SET equipped_ticket = CASE WHEN _on THEN _item ELSE NULL END, updated_at = now() WHERE user_id = _uid;
  ELSIF it.kind = 'toggle' THEN
    UPDATE user_showcase SET hide_bank = _on, updated_at = now() WHERE user_id = _uid;
  END IF;
  RETURN true;
END $$;

-- Drops expired titles off showcases.
CREATE OR REPLACE FUNCTION public.expire_titles()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE user_showcase SET equipped_title = NULL, title_expires_at = NULL, updated_at = now()
  WHERE title_expires_at IS NOT NULL AND title_expires_at <= now();
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM user_inventory WHERE expires_at IS NOT NULL AND expires_at <= now();
  RETURN n;
END $$;

-- Weekly crown: highest bank in each league at the week flip. Ties share it.
CREATE OR REPLACE FUNCTION public.snapshot_crowns()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE wk text := public.bb_week_key(); n integer := 0; l record;
BEGIN
  FOR l IN SELECT id FROM leagues WHERE COALESCE(is_test_league, false) = false LOOP
    INSERT INTO league_crowns (league_id, week_key, user_ids, snapshot_bank)
    SELECT l.id, wk,
      COALESCE(array_agg(w.user_id) FILTER (WHERE w.balance = mx.top), '{}'),
      COALESCE(mx.top, 0)
    FROM predict_wallets w
    JOIN league_members lm ON lm.user_id = w.user_id AND lm.league_id = l.id
    CROSS JOIN LATERAL (
      SELECT MAX(w2.balance) AS top FROM predict_wallets w2
      JOIN league_members lm2 ON lm2.user_id = w2.user_id AND lm2.league_id = l.id
    ) mx
    GROUP BY mx.top
    ON CONFLICT (league_id, week_key) DO NOTHING;
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.mini_enter(uuid, text, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.mini_settle(uuid, integer, integer, boolean, boolean) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.shop_buy(uuid, text, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.shop_equip(uuid, text, boolean) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.expire_titles() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.snapshot_crowns() FROM public, anon, authenticated;

/* ------------------------------------------------------------- catalog */
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort) VALUES
  ('frame_steel','Steel Frame','Thin steel ring on your avatar everywhere.','frame',400,'user',1,'permanent','always','{"ring":"steel"}',10),
  ('name_white','Clean Name','Heavier, wider display name in league views.','title',250,'user',1,'permanent','always','{"style":"clean"}',20),
  ('ticket_basic','Dark Ticket','A darker skin on your pick tickets.','ticket',300,'user',1,'permanent','always','{"skin":"dark"}',30),
  ('hide_bank','Quiet Bank','They see the frame. Not the number.','toggle',0,'user',1,'permanent','always','{}',40),
  ('title_boardking','Title: Board King','Worn on standings and your profile for 7 days.','title',600,'league_week',3,'days:7','week','{"label":"Board King"}',50),
  ('title_locksmith','Title: Locksmith','Worn on standings and your profile for 7 days.','title',500,'league_week',5,'days:7','week','{"label":"Locksmith"}',60),
  ('title_commish','Title: Acting Commish','A joke title. No commissioner powers, obviously.','title',450,'league_week',2,'days:7','week','{"label":"Acting Commish"}',70),
  ('frame_flame','Flame Frame','Animated flame ring. One frame equipped at a time.','frame',800,'user',1,'season','week','{"ring":"flame"}',80),
  ('ticket_sunday','Sunday Ticket','Gold-edge pick tickets and recap cards.','ticket',350,'none',0,'permanent','week','{"skin":"sunday"}',90),
  ('banner_turf','Turf Banner','Profile banner. One banner at a time.','banner',500,'none',0,'permanent','week','{"banner":"turf"}',100),
  ('shield_streak','Streak Tape','Looks tough. Does not save a dead streak.','frame',200,'none',0,'permanent','week','{"ring":"tape"}',110)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.badge_catalog (slug, name, description, tier, source, icon, goal, hint, sort_order) VALUES
  ('badge_1k','1K Club','Earned 1,000 points all time.','common','predict','coins',1000,'Keep playing. It adds up.',300),
  ('badge_5k','5K Club','Earned 5,000 points all time.','rare','predict','coins',5000,'Long haul money.',301),
  ('badge_10k','10K Club','Earned 10,000 points all time.','epic','predict','coins',10000,'Ten thousand earned.',302),
  ('badge_streak10','Day 10','Ran the daily Streak to ten.','epic','predict','flame',10,'Ten days without a miss.',303),
  ('badge_snap44','Perfect Snap','Went 4/4 on a Quick Snap.','rare','predict','target',1,'Sweep a Snap.',304),
  ('badge_crown','Bank Crown','Held the most points when the week flipped.','legendary','predict','crown',1,'Be top bank at Monday 3am.',305)
ON CONFLICT (slug) DO NOTHING;