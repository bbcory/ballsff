CREATE OR REPLACE FUNCTION public.mini_settle(_run uuid, _correct integer, _survived integer DEFAULT NULL, _void boolean DEFAULT false, _your_guy boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE r predict_mini_runs; pay integer := 0; v_paid integer := 0; n integer; st integer := 0;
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
    v_paid := public.predict_award(r.user_id, pay, 'mini_game_win', 'mini', r.id::text, false, true);
  END IF;

  UPDATE predict_mini_runs SET status = 'graded', correct = _correct, total = n,
    pts_delta = v_paid, paid = v_paid, capped = (v_paid < pay),
    streak_after = CASE WHEN r.game_type = 'streak' THEN st ELSE r.streak_after END,
    graded_at = now()
  WHERE id = _run;

  IF r.game_type = 'quick_snap' AND _correct >= 4 THEN PERFORM public.grant_badge(r.user_id, 'badge_snap44'); END IF;
  IF r.game_type = 'streak' AND st >= 10 THEN PERFORM public.grant_badge(r.user_id, 'badge_streak10'); END IF;

  RETURN v_paid;
END $fn$;

REVOKE ALL ON FUNCTION public.mini_settle(uuid, integer, integer, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mini_settle(uuid, integer, integer, boolean, boolean) TO service_role;