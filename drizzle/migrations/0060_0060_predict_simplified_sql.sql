-- Simplified points economy: one 400/day earn cap, no overflow, no boosts,
-- flat free-pick pay, free mini games with smaller gain-only payouts.

CREATE OR REPLACE FUNCTION public.predict_award(_uid uuid, _amount integer, _reason text, _ref_type text DEFAULT ''::text, _ref_id text DEFAULT ''::text, _overflow boolean DEFAULT false, _capped boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE w predict_wallets; pay integer := 0; room integer;
BEGIN
  IF _amount <= 0 THEN RETURN 0; END IF;
  w := public.predict_wallet(_uid);
  IF _capped THEN
    room := GREATEST(0, 400 - w.daily_earned);
    pay := LEAST(_amount, room);
  ELSE
    pay := _amount;
  END IF;
  IF pay <= 0 THEN RETURN 0; END IF;
  UPDATE predict_wallets SET
    balance = balance + pay,
    lifetime_earned = lifetime_earned + pay,
    daily_earned = daily_earned + CASE WHEN _capped THEN pay ELSE 0 END
  WHERE user_id = _uid RETURNING * INTO w;
  INSERT INTO predict_ledger (user_id, amount, reason, ref_type, ref_id, balance_after)
  VALUES (_uid, pay, _reason, _ref_type, _ref_id, w.balance);
  RETURN pay;
END $function$;

CREATE OR REPLACE FUNCTION public.predict_place_pick(_uid uuid, _market uuid, _mode text, _side text, _stake integer DEFAULT 0, _boost numeric DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE w predict_wallets; m predict_markets; mult numeric; maxstake integer;
        ret integer := 0; pid uuid;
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
    _stake := 0;
  ELSIF _mode = 'play' THEN
    maxstake := LEAST(200, (FLOOR(w.balance * 0.20 / 25) * 25)::integer);
    IF _stake < 25 OR _stake % 25 <> 0 THEN RAISE EXCEPTION 'BAD_STAKE'; END IF;
    IF _stake > GREATEST(maxstake, 25) OR _stake > w.balance THEN RAISE EXCEPTION 'STAKE_TOO_BIG'; END IF;
    PERFORM public.predict_spend(_uid, _stake, 'play_stake', 'market', _market::text);
    UPDATE predict_wallets SET daily_play_count = daily_play_count + 1 WHERE user_id = _uid;
    ret := FLOOR(_stake * mult);
  ELSE
    RAISE EXCEPTION 'BAD_MODE';
  END IF;

  INSERT INTO predict_picks (user_id, market_id, sport, kind, mode, side, side_label,
    stake, multiplier, boost, potential_return, rewardable, status)
  VALUES (_uid, _market, m.sport, m.kind, _mode, _side,
    CASE WHEN _side = 'a' THEN m.side_a ELSE m.side_b END,
    _stake, mult, 1, ret, true, 'open')
  RETURNING id INTO pid;

  SELECT * INTO w FROM predict_wallets WHERE user_id = _uid;
  RETURN jsonb_build_object('pick_id', pid, 'balance', w.balance, 'bonus', 0);
END $function$;

CREATE OR REPLACE FUNCTION public.predict_grade_market(_market uuid, _result text, _value numeric DEFAULT NULL::numeric)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p record; w predict_wallets; n integer := 0; payout integer; streak integer;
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
        payout := public.predict_award(p.user_id, 15, 'free_pick_win', 'pick', p.id::text);
        UPDATE predict_wallets SET free_streak = streak,
          best_free_streak = GREATEST(best_free_streak, streak)
        WHERE user_id = p.user_id;
        UPDATE predict_picks SET status = 'graded', result = 'win', pts_delta = payout,
          streak_after = streak, graded_at = now() WHERE id = p.id;
      ELSE
        streak := w.play_streak;
        payout := FLOOR(p.stake * p.multiplier);
        PERFORM public.predict_award(p.user_id, payout, 'play_return', 'pick', p.id::text, false, false);
        UPDATE predict_wallets SET play_streak = streak + 1,
          best_play_streak = GREATEST(best_play_streak, streak + 1) WHERE user_id = p.user_id;
        UPDATE predict_picks SET status = 'graded', result = 'win', pts_delta = payout - p.stake,
          potential_return = payout, streak_after = streak + 1, graded_at = now() WHERE id = p.id;
      END IF;
    ELSE
      IF p.mode = 'free' THEN
        UPDATE predict_wallets SET free_streak = 0 WHERE user_id = p.user_id;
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
END $function$;

CREATE OR REPLACE FUNCTION public.mini_enter(_uid uuid, _game text, _fee integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE t date := public.predict_today(); used integer; m predict_mini_meta;
BEGIN
  SELECT entries_used INTO used FROM predict_mini_daily
    WHERE user_id = _uid AND run_date = t AND game_type = _game;
  IF COALESCE(used, 0) >= 3 THEN RAISE EXCEPTION 'DAILY_LIMIT'; END IF;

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
END $function$;

CREATE OR REPLACE FUNCTION public.mini_settle(_run uuid, _correct integer, _survived integer DEFAULT NULL::integer, _void boolean DEFAULT false, _your_guy boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r predict_mini_runs; pay integer := 0; paid integer := 0; n integer; st integer := 0;
BEGIN
  SELECT * INTO r FROM predict_mini_runs WHERE id = _run FOR UPDATE;
  IF r.id IS NULL OR r.status IN ('graded','void') THEN RETURN 0; END IF;

  IF _void THEN
    UPDATE predict_mini_runs SET status = 'void', pts_delta = 0, graded_at = now() WHERE id = _run;
    RETURN 0;
  END IF;

  n := COALESCE(_survived, r.total);

  IF r.game_type = 'quick_snap' THEN
    IF n >= 4 THEN pay := CASE WHEN _correct >= 4 THEN 60 WHEN _correct = 3 THEN 30 ELSE 0 END;
    ELSIF n = 3 THEN pay := CASE WHEN _correct >= 3 THEN 45 WHEN _correct = 2 THEN 15 ELSE 0 END;
    ELSIF n = 2 THEN pay := CASE WHEN _correct >= 2 THEN 30 ELSE 0 END;
    END IF;
  ELSIF r.game_type = 'start_sit' THEN
    pay := CASE WHEN _correct >= 1 THEN 20 ELSE 0 END;
  ELSIF r.game_type = 'drive' THEN
    pay := _correct * 15;
  ELSIF r.game_type = 'hot_take' THEN
    pay := CASE WHEN _correct >= 5 THEN 35 WHEN _correct = 4 THEN 20 ELSE 0 END;
  ELSIF r.game_type = 'streak' THEN
    IF _correct >= 1 THEN
      SELECT COALESCE(streak_game_count, 0) + 1 INTO st FROM predict_mini_meta WHERE user_id = r.user_id;
      st := COALESCE(st, 1);
      pay := CASE WHEN st <= 2 THEN 10 WHEN st <= 4 THEN 18 WHEN st <= 6 THEN 28
                  WHEN st <= 9 THEN 40 WHEN st <= 14 THEN 60 ELSE 75 END;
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
    pts_delta = paid, paid = paid, capped = (paid < pay),
    streak_after = CASE WHEN r.game_type = 'streak' THEN st ELSE r.streak_after END,
    graded_at = now()
  WHERE id = _run;

  IF r.game_type = 'quick_snap' AND _correct >= 4 THEN PERFORM public.grant_badge(r.user_id, 'badge_snap44'); END IF;
  IF r.game_type = 'streak' AND st >= 10 THEN PERFORM public.grant_badge(r.user_id, 'badge_streak10'); END IF;

  RETURN paid;
END $function$;