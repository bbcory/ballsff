-- Server-side point math. Callable only by service_role; server functions
-- verify the signed-in user first and pass their id.

CREATE OR REPLACE FUNCTION public.predict_today()
RETURNS date LANGUAGE sql STABLE AS $$
  SELECT (now() AT TIME ZONE 'America/New_York')::date;
$$;

CREATE OR REPLACE FUNCTION public.predict_wallet(_uid uuid)
RETURNS public.predict_wallets
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.predict_wallets; t date := public.predict_today();
BEGIN
  INSERT INTO predict_wallets (user_id, daily_date) VALUES (_uid, t)
  ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO w FROM predict_wallets WHERE user_id = _uid FOR UPDATE;
  IF w.daily_date IS DISTINCT FROM t THEN
    UPDATE predict_wallets SET daily_date = t, daily_earned = 0, daily_overflow = 0,
      daily_risked = 0, daily_free_rewarded = 0, daily_play_count = 0,
      daily_watch_pts = 0, watch_seconds = 0
    WHERE user_id = _uid RETURNING * INTO w;
  END IF;
  RETURN w;
END $$;

-- Adds points through the faucet caps. Returns points actually paid.
CREATE OR REPLACE FUNCTION public.predict_award(
  _uid uuid, _amount integer, _reason text, _ref_type text DEFAULT '',
  _ref_id text DEFAULT '', _overflow boolean DEFAULT false, _capped boolean DEFAULT true)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w predict_wallets; pay integer := 0; extra integer := 0; room integer;
BEGIN
  IF _amount <= 0 THEN RETURN 0; END IF;
  w := public.predict_wallet(_uid);
  IF _capped THEN
    room := GREATEST(0, 400 - w.daily_earned);
    pay := LEAST(_amount, room);
    IF _overflow AND pay < _amount THEN
      extra := LEAST(_amount - pay, GREATEST(0, 150 - w.daily_overflow));
    END IF;
  ELSE
    pay := _amount;
  END IF;
  IF pay + extra <= 0 THEN RETURN 0; END IF;
  UPDATE predict_wallets SET
    balance = balance + pay + extra,
    lifetime_earned = lifetime_earned + pay + extra,
    daily_earned = daily_earned + CASE WHEN _capped THEN pay ELSE 0 END,
    daily_overflow = daily_overflow + extra
  WHERE user_id = _uid RETURNING * INTO w;
  INSERT INTO predict_ledger (user_id, amount, reason, ref_type, ref_id, balance_after)
  VALUES (_uid, pay + extra, _reason, _ref_type, _ref_id, w.balance);
  RETURN pay + extra;
END $$;

-- Removes points. Raises if the bank is short.
CREATE OR REPLACE FUNCTION public.predict_spend(
  _uid uuid, _amount integer, _reason text, _ref_type text DEFAULT '', _ref_id text DEFAULT '')
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w predict_wallets;
BEGIN
  w := public.predict_wallet(_uid);
  IF w.balance < _amount THEN RAISE EXCEPTION 'NOT_ENOUGH_POINTS'; END IF;
  UPDATE predict_wallets SET balance = balance - _amount, lifetime_spent = lifetime_spent + _amount
  WHERE user_id = _uid RETURNING * INTO w;
  INSERT INTO predict_ledger (user_id, amount, reason, ref_type, ref_id, balance_after)
  VALUES (_uid, -_amount, _reason, _ref_type, _ref_id, w.balance);
  RETURN w.balance;
END $$;

CREATE OR REPLACE FUNCTION public.predict_checkin(_uid uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w predict_wallets; t date := public.predict_today(); step integer; paid integer;
BEGIN
  w := public.predict_wallet(_uid);
  IF w.last_checkin_date = t THEN
    RETURN jsonb_build_object('already', true, 'streak', w.checkin_streak, 'paid', 0);
  END IF;
  IF w.last_checkin_date = t - 1 THEN step := LEAST(w.checkin_streak + 1, 5); ELSE step := 1; END IF;
  paid := public.predict_award(_uid,
    CASE step WHEN 1 THEN 20 WHEN 2 THEN 25 WHEN 3 THEN 30 WHEN 4 THEN 40 ELSE 60 END,
    'checkin', 'checkin', t::text);
  UPDATE predict_wallets SET last_checkin_date = t,
    checkin_streak = CASE WHEN step = 5 THEN 5 ELSE step END
  WHERE user_id = _uid;
  RETURN jsonb_build_object('already', false, 'streak', step, 'paid', paid);
END $$;

-- Places a Free Pick or a Points Play on one market.
CREATE OR REPLACE FUNCTION public.predict_place_pick(
  _uid uuid, _market uuid, _mode text, _side text, _stake integer DEFAULT 0, _boost numeric DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w predict_wallets; m predict_markets; mult numeric; maxstake integer;
        ret integer := 0; rewardable boolean := false; pid uuid; firstplay integer := 0;
BEGIN
  SELECT * INTO m FROM predict_markets WHERE id = _market;
  IF m.id IS NULL THEN RAISE EXCEPTION 'NO_MARKET'; END IF;
  IF m.status <> 'open' OR m.lock_at <= now() THEN RAISE EXCEPTION 'MARKET_LOCKED'; END IF;
  IF _side NOT IN ('a','b') THEN RAISE EXCEPTION 'BAD_SIDE'; END IF;
  IF EXISTS (SELECT 1 FROM predict_picks WHERE user_id = _uid AND market_id = _market) THEN
    RAISE EXCEPTION 'ALREADY_PICKED';
  END IF;
  w := public.predict_wallet(_uid);
  mult := CASE WHEN _side = 'a' THEN m.mult_a ELSE m.mult_b END;

  IF _mode = 'free' THEN
    rewardable := w.daily_free_rewarded < 12;
    IF rewardable THEN
      UPDATE predict_wallets SET daily_free_rewarded = daily_free_rewarded + 1 WHERE user_id = _uid;
    END IF;
    _stake := 0; _boost := 1;
  ELSIF _mode = 'play' THEN
    maxstake := LEAST(200, (FLOOR(w.balance * 0.20 / 25) * 25)::integer);
    IF _stake < 25 OR _stake % 25 <> 0 THEN RAISE EXCEPTION 'BAD_STAKE'; END IF;
    IF _stake > GREATEST(maxstake, 25) OR _stake > w.balance THEN RAISE EXCEPTION 'STAKE_TOO_BIG'; END IF;
    IF w.daily_risked + _stake > 500 THEN RAISE EXCEPTION 'DAILY_RISK_CAP'; END IF;
    PERFORM public.predict_spend(_uid, _stake, 'play_stake', 'market', _market::text);
    UPDATE predict_wallets SET daily_risked = daily_risked + _stake,
      daily_play_count = daily_play_count + 1 WHERE user_id = _uid RETURNING * INTO w;
    ret := FLOOR(_stake * mult);
    IF w.daily_play_count = 1 THEN
      firstplay := public.predict_award(_uid, 10, 'first_play_of_day', 'market', _market::text);
    END IF;
  ELSE
    RAISE EXCEPTION 'BAD_MODE';
  END IF;

  INSERT INTO predict_picks (user_id, market_id, sport, kind, mode, side, side_label,
    stake, multiplier, boost, potential_return, rewardable, status)
  VALUES (_uid, _market, m.sport, m.kind, _mode, _side,
    CASE WHEN _side = 'a' THEN m.side_a ELSE m.side_b END,
    _stake, mult, LEAST(_boost, 1.05), ret, rewardable, 'open')
  RETURNING id INTO pid;

  SELECT * INTO w FROM predict_wallets WHERE user_id = _uid;
  RETURN jsonb_build_object('pick_id', pid, 'balance', w.balance, 'bonus', firstplay);
END $$;

-- Grades every pick on a market. _result: 'a', 'b' or 'void'.
CREATE OR REPLACE FUNCTION public.predict_grade_market(
  _market uuid, _result text, _value numeric DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; w predict_wallets; n integer := 0; base integer; milestone integer;
        boost numeric; payout integer; streak integer; done jsonb;
BEGIN
  UPDATE predict_markets SET status = CASE WHEN _result = 'void' THEN 'void' ELSE 'graded' END,
    result_side = CASE WHEN _result = 'void' THEN '' ELSE _result END,
    settle_value = _value, graded_at = now(), updated_at = now()
  WHERE id = _market;

  FOR p IN SELECT * FROM predict_picks WHERE market_id = _market AND status <> 'graded' LOOP
    w := public.predict_wallet(p.user_id);
    IF _result = 'void' THEN
      IF p.mode = 'play' AND p.stake > 0 THEN
        PERFORM public.predict_award(p.user_id, p.stake, 'play_void_return', 'pick', p.id::text, false, false);
      END IF;
      UPDATE predict_picks SET status = 'graded', result = 'void', pts_delta = 0, graded_at = now()
      WHERE id = p.id;
    ELSIF p.side = _result THEN
      IF p.mode = 'free' THEN
        streak := w.free_streak + 1;
        base := CASE WHEN streak <= 2 THEN 8 WHEN streak <= 4 THEN 12 WHEN streak <= 6 THEN 18
                     WHEN streak <= 9 THEN 28 WHEN streak <= 14 THEN 40 ELSE 50 END;
        milestone := CASE streak WHEN 3 THEN 20 WHEN 5 THEN 40 WHEN 7 THEN 75
                                 WHEN 10 THEN 125 WHEN 15 THEN 200 WHEN 20 THEN 250 ELSE 0 END;
        done := w.free_milestones;
        IF milestone > 0 AND done ? streak::text THEN milestone := 0; END IF;
        payout := 0;
        IF p.rewardable THEN
          payout := public.predict_award(p.user_id, base, 'free_pick_win', 'pick', p.id::text);
          IF milestone > 0 THEN
            payout := payout + public.predict_award(p.user_id, milestone, 'free_streak_milestone',
              'pick', p.id::text, true);
            done := done || to_jsonb(streak::text);
          END IF;
        END IF;
        UPDATE predict_wallets SET free_streak = streak,
          best_free_streak = GREATEST(best_free_streak, streak), free_milestones = done
        WHERE user_id = p.user_id;
        UPDATE predict_picks SET status = 'graded', result = 'win', pts_delta = payout,
          streak_after = streak, graded_at = now() WHERE id = p.id;
      ELSE
        streak := w.play_streak;
        boost := CASE WHEN streak >= 7 THEN 1.20 WHEN streak >= 5 THEN 1.15
                      WHEN streak >= 3 THEN 1.10 ELSE 1 END;
        boost := LEAST(1.20, boost * p.boost);
        payout := FLOOR(p.stake * p.multiplier * boost);
        PERFORM public.predict_award(p.user_id, payout, 'play_return', 'pick', p.id::text, false, false);
        UPDATE predict_wallets SET play_streak = streak + 1,
          best_play_streak = GREATEST(best_play_streak, streak + 1) WHERE user_id = p.user_id;
        UPDATE predict_picks SET status = 'graded', result = 'win', pts_delta = payout - p.stake,
          potential_return = payout, streak_after = streak + 1, graded_at = now() WHERE id = p.id;
      END IF;
    ELSE
      IF p.mode = 'free' THEN
        UPDATE predict_wallets SET free_streak = 0, free_milestones = '[]'::jsonb WHERE user_id = p.user_id;
      ELSE
        UPDATE predict_wallets SET play_streak = 0 WHERE user_id = p.user_id;
      END IF;
      UPDATE predict_picks SET status = 'graded', result = 'loss',
        pts_delta = CASE WHEN p.mode = 'play' THEN -p.stake ELSE 0 END,
        streak_after = 0, graded_at = now() WHERE id = p.id;
    END IF;
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.predict_grade_mini(_run uuid, _correct integer)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r predict_mini_runs; pay integer := 0;
BEGIN
  SELECT * INTO r FROM predict_mini_runs WHERE id = _run FOR UPDATE;
  IF r.id IS NULL OR r.status = 'graded' THEN RETURN 0; END IF;
  pay := CASE r.game_type
    WHEN 'quick_snap' THEN CASE WHEN _correct >= 4 THEN 120 WHEN _correct = 3 THEN 60 ELSE 0 END
    WHEN 'drive' THEN _correct * 30
    WHEN 'hot_take' THEN CASE WHEN _correct >= 5 THEN 70 WHEN _correct = 4 THEN 40 ELSE 0 END
    ELSE 0 END;
  IF pay > 0 THEN
    PERFORM public.predict_award(r.user_id, pay, 'mini_game_win', 'mini', r.id::text, false, false);
  END IF;
  UPDATE predict_mini_runs SET status = 'graded', correct = _correct,
    pts_delta = pay - r.entry_fee, graded_at = now() WHERE id = _run;
  RETURN pay;
END $$;

-- Grants a badge once. Returns true the first time only.
CREATE OR REPLACE FUNCTION public.grant_badge(
  _uid uuid, _slug text, _detail text DEFAULT '', _season integer DEFAULT NULL, _league uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ins integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM badge_catalog WHERE slug = _slug AND active) THEN RETURN false; END IF;
  INSERT INTO user_badges (user_id, badge_slug, detail, season, league_id)
  VALUES (_uid, _slug, _detail, _season, _league)
  ON CONFLICT (user_id, badge_slug) DO NOTHING;
  GET DIAGNOSTICS ins = ROW_COUNT;
  RETURN ins > 0;
END $$;

CREATE OR REPLACE FUNCTION public.badge_bump(_uid uuid, _slug text, _value integer, _absolute boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v integer; goal integer;
BEGIN
  SELECT b.goal INTO goal FROM badge_catalog b WHERE b.slug = _slug AND b.active;
  IF goal IS NULL THEN RETURN 0; END IF;
  INSERT INTO badge_progress (user_id, badge_slug, value) VALUES (_uid, _slug, _value)
  ON CONFLICT (user_id, badge_slug) DO UPDATE
    SET value = CASE WHEN _absolute THEN GREATEST(badge_progress.value, _value)
                     ELSE badge_progress.value + _value END,
        updated_at = now()
  RETURNING value INTO v;
  IF v >= goal THEN PERFORM public.grant_badge(_uid, _slug); END IF;
  RETURN v;
END $$;

REVOKE ALL ON FUNCTION public.predict_wallet(uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_award(uuid, integer, text, text, text, boolean, boolean) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_spend(uuid, integer, text, text, text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_checkin(uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_place_pick(uuid, uuid, text, text, integer, numeric) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_grade_market(uuid, text, numeric) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.predict_grade_mini(uuid, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_badge(uuid, text, text, integer, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.badge_bump(uuid, text, integer, boolean) FROM public, anon, authenticated;
