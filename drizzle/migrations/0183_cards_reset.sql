/* ----------------------------------------------------------------------------
   Cards 2.1 — finishes (again) + a full card reset.

   1. Repeats 0182 (six finishes, numbered print runs, new pack_commit and
      pack_craft). Every statement is safe to run whether or not 0182 ran;
      0182 didn't take on the live database (packs said "still being set up").
   2. Resets the whole card economy so Cards starts brand new: every Player
      Card, Set Card, Multiplier, pack, Moment claim and card setting is
      removed, mint numbers restart at 1, and everyone gets the intro, the free
      Player Card and today's free pack again. BB Points are NOT refunded here
      (the site owner handles that by hand). Sets, Moment drops and players
      stay.
   ---------------------------------------------------------------------------- */

/* ----------------------------------------------------------- set_prints */
ALTER TABLE public.set_prints DROP CONSTRAINT IF EXISTS set_prints_finish_check;
UPDATE public.set_prints SET finish = 'base' WHERE finish = 'standard';
UPDATE public.set_prints SET finish = 'holo' WHERE finish = 'foil';
UPDATE public.set_prints SET finish = 'goldfoil' WHERE finish = 'gold';
ALTER TABLE public.set_prints ADD CONSTRAINT set_prints_finish_check
  CHECK (finish IN ('base', 'holo', 'refractor', 'ice', 'goldfoil', 'super', 'moment'));

/* ------------------------------------------------------ user_multipliers */
ALTER TABLE public.user_multipliers DROP CONSTRAINT IF EXISTS user_multipliers_finish_check;
UPDATE public.user_multipliers SET finish = 'base' WHERE finish = 'standard';
UPDATE public.user_multipliers SET finish = 'holo' WHERE finish = 'foil';
UPDATE public.user_multipliers SET finish = 'goldfoil' WHERE finish = 'gold';
ALTER TABLE public.user_multipliers ADD CONSTRAINT user_multipliers_finish_check
  CHECK (finish IN ('base', 'holo', 'goldfoil'));

/* ------------------------------------------------------- pack_opens log */
-- Results JSON keeps the names it was written with; readers normalize.

/* ------------------------------------------------------------ pack_commit */
-- Same contract as before, but numbered finishes come from _runs
-- ({"ice":250,"goldfoil":50,"super":10}) and a sold-out finish steps down one.
DROP FUNCTION IF EXISTS public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, integer, jsonb);

CREATE OR REPLACE FUNCTION public.pack_commit(
  _uid uuid, _sport text, _set text, _day date, _free boolean, _price integer,
  _cards jsonb, _mult jsonb, _max_free integer, _max_bought integer, _runs jsonb, _dupe jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s card_settings; st card_sets; used integer; pid uuid; c jsonb; f text; p set_prints; m card_moments;
  ser integer; run integer; inserted integer; pts integer := 0; total_pts integer := 0;
  out_cards jsonb := '[]'::jsonb; best integer := 0; rnk integer; mid uuid; bal integer; placed boolean;
BEGIN
  SELECT * INTO st FROM card_sets WHERE id = _set;
  IF st.id IS NULL OR NOT st.approved OR st.legacy OR _day < st.starts_on OR _day > st.ends_on THEN RAISE EXCEPTION 'NO_ACTIVE_SET'; END IF;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;

  SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND free = _free;
  IF _free AND used >= _max_free THEN RAISE EXCEPTION 'NO_FREE_PACK'; END IF;
  IF NOT _free AND used >= _max_bought THEN RAISE EXCEPTION 'PACK_LIMIT'; END IF;
  IF NOT _free THEN
    IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
    PERFORM public.predict_spend(_uid, _price, 'pack_open', 'pack', _set || ':' || _sport);
  END IF;

  INSERT INTO pack_opens (user_id, sport, set_id, day, free, price) VALUES (_uid, _sport, _set, _day, _free, CASE WHEN _free THEN 0 ELSE _price END)
  RETURNING id INTO pid;

  FOR c IN SELECT * FROM jsonb_array_elements(COALESCE(_cards, '[]'::jsonb)) LOOP
    f := CASE c->>'finish' WHEN 'standard' THEN 'base' WHEN 'foil' THEN 'holo' WHEN 'gold' THEN 'goldfoil' ELSE c->>'finish' END;
    ser := NULL;
    placed := false;
    -- Moment: one of 5 pack copies (serials after the claimable ones), else Superfractor.
    IF f = 'moment' THEN
      SELECT * INTO m FROM card_moments WHERE id = NULLIF(c->>'moment_id', '')::uuid FOR UPDATE;
      IF m.id IS NULL OR m.pack_pulled >= m.pack_copies THEN
        f := 'super';
      ELSE
        ser := m.copies + m.pack_pulled + 1;
        UPDATE card_moments SET pack_pulled = pack_pulled + 1 WHERE id = m.id;
        p := public.set_print_lock(_set, c, 'moment', m.copies + m.pack_copies);
        UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
        placed := true;
      END IF;
    END IF;
    -- Numbered finishes: super → goldfoil → ice, each stepping down when its run is gone.
    WHILE NOT placed AND f IN ('super', 'goldfoil', 'ice') LOOP
      run := COALESCE((_runs->>f)::integer, CASE f WHEN 'super' THEN 10 WHEN 'goldfoil' THEN 50 ELSE 250 END);
      p := public.set_print_lock(_set, c, f, run);
      IF p.pulled >= COALESCE(p.print_run, run) THEN
        f := CASE f WHEN 'super' THEN 'goldfoil' WHEN 'goldfoil' THEN 'ice' ELSE 'refractor' END;
      ELSE
        ser := p.pulled + 1;
        UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
        placed := true;
      END IF;
    END LOOP;
    -- Unlimited finishes.
    IF NOT placed THEN
      IF f NOT IN ('base', 'holo', 'refractor') THEN f := 'base'; END IF;
      p := public.set_print_lock(_set, c, f, NULL);
      UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
    END IF;

    INSERT INTO user_set_cards (user_id, print_id, serial, source) VALUES (_uid, p.id, ser, 'pack')
    ON CONFLICT (user_id, print_id) DO NOTHING;
    GET DIAGNOSTICS inserted = ROW_COUNT;
    pts := CASE WHEN inserted = 0 THEN COALESCE((_dupe->>f)::integer, 0) ELSE 0 END;
    total_pts := total_pts + pts;
    rnk := CASE f WHEN 'moment' THEN 6 WHEN 'super' THEN 5 WHEN 'goldfoil' THEN 4 WHEN 'ice' THEN 3 WHEN 'refractor' THEN 2 WHEN 'holo' THEN 1 ELSE 0 END;
    best := GREATEST(best, rnk);
    out_cards := out_cards || jsonb_build_object('print_id', p.id, 'finish', f, 'rolled', c->>'finish', 'serial', ser,
      'print_run', p.print_run, 'duplicate', inserted = 0, 'set_points', pts, 'athlete_id', c->>'athlete_id', 'game_id', c->>'game_id');
  END LOOP;

  mid := NULL;
  IF _mult IS NOT NULL AND _mult ? 'stat' THEN
    INSERT INTO user_multipliers (user_id, sport, stat, finish, strength, pack_id)
    VALUES (_uid, _mult->>'sport', _mult->>'stat', _mult->>'finish', (_mult->>'strength')::numeric, pid)
    RETURNING id INTO mid;
  END IF;

  -- Pity: Holo+ resets the first counter, Gold Foil+ the second.
  UPDATE card_settings SET
    packs_since_foil = CASE WHEN best >= 1 THEN 0 ELSE packs_since_foil + 1 END,
    packs_since_gold = CASE WHEN best >= 4 THEN 0 ELSE packs_since_gold + 1 END,
    set_points = set_points + total_pts,
    updated_at = now()
  WHERE user_id = _uid;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;

-- Crafting makes a Base card.
CREATE OR REPLACE FUNCTION public.pack_craft(_uid uuid, _set text, _card jsonb, _cost integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s card_settings; p set_prints; inserted integer;
BEGIN
  IF _cost <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  IF s.set_points < _cost THEN RAISE EXCEPTION 'NOT_ENOUGH_SET_POINTS'; END IF;
  p := public.set_print_lock(_set, _card, 'base', NULL);
  INSERT INTO user_set_cards (user_id, print_id, source) VALUES (_uid, p.id, 'craft') ON CONFLICT (user_id, print_id) DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted = 0 THEN RAISE EXCEPTION 'ALREADY_OWNED'; END IF;
  UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
  UPDATE card_settings SET set_points = set_points - _cost, updated_at = now() WHERE user_id = _uid RETURNING * INTO s;
  RETURN jsonb_build_object('print_id', p.id, 'set_points', s.set_points);
END $$;

REVOKE ALL ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) TO service_role;


/* ------------------------------------------------------------------ reset */
DELETE FROM public.user_multipliers;
DELETE FROM public.user_set_cards;
DELETE FROM public.pack_opens;
DELETE FROM public.set_prints;
DELETE FROM public.user_moments;
UPDATE public.card_moments SET claimed = 0, pack_pulled = 0;
DELETE FROM public.card_xp_log;
DELETE FROM public.user_cards;
UPDATE public.card_players SET minted = 0;
DELETE FROM public.card_settings;

NOTIFY pgrst, 'reload schema';
