-- Team packs and Player packs (Nov 2026).
--  * pack_opens records the pack type ('regular' | 'team' | 'player') and its target
--    (team code or athlete id) so each type has its own daily limit.
--  * pack_commit2: same as pack_commit plus per-type limits (optionally per sport), an optional
--    cap across every type, and a switch for whether the pack counts toward the guarantees.
--    pack_commit stays for code published before this migration.
--  * card_odds_boosts.pack_types: which pack types a person's boost covers (empty = all).

ALTER TABLE public.pack_opens ADD COLUMN IF NOT EXISTS pack_type text NOT NULL DEFAULT 'regular';
ALTER TABLE public.pack_opens ADD COLUMN IF NOT EXISTS target text NOT NULL DEFAULT '';
DO $$ BEGIN
  ALTER TABLE public.pack_opens ADD CONSTRAINT pack_opens_pack_type_check CHECK (pack_type IN ('regular', 'team', 'player'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS pack_opens_user_day_type_idx ON public.pack_opens (user_id, day, pack_type);

DO $$ BEGIN
  ALTER TABLE public.card_odds_boosts ADD COLUMN IF NOT EXISTS pack_types text[] NOT NULL DEFAULT '{}';
EXCEPTION WHEN undefined_table THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.pack_commit2(
  _uid uuid, _sport text, _set text, _day date, _free boolean, _price integer,
  _cards jsonb, _mult jsonb, _max_free integer, _max_bought integer, _runs jsonb, _dupe jsonb,
  _type text, _target text, _scope_sport boolean, _max_total integer, _pity boolean)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s card_settings; st card_sets; used integer; pid uuid; c jsonb; f text; p set_prints; m card_moments;
  ser integer; run integer; dup boolean; new_id uuid;
  out_cards jsonb := '[]'::jsonb; best integer := 0; rnk integer; mid uuid; bal integer; placed boolean;
BEGIN
  SELECT * INTO st FROM card_sets WHERE id = _set;
  IF st.id IS NULL OR NOT st.approved OR st.legacy OR _day < st.starts_on OR _day > st.ends_on THEN RAISE EXCEPTION 'NO_ACTIVE_SET'; END IF;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;

  IF _type NOT IN ('regular', 'team', 'player') THEN RAISE EXCEPTION 'BAD_PACK_TYPE'; END IF;
  IF _free AND _type <> 'regular' THEN RAISE EXCEPTION 'BAD_PACK_TYPE'; END IF;
  IF _free THEN
    SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND free;
    IF used >= _max_free THEN RAISE EXCEPTION 'NO_FREE_PACK'; END IF;
  ELSE
    -- Each type has its own daily limit (per sport when _scope_sport; NFL Offense and Defense share 'nfl').
    SELECT count(*) INTO used FROM pack_opens
      WHERE user_id = _uid AND day = _day AND NOT free AND pack_type = _type AND (NOT _scope_sport OR sport = _sport);
    IF used >= _max_bought THEN RAISE EXCEPTION 'PACK_LIMIT'; END IF;
    IF COALESCE(_max_total, 0) > 0 THEN
      SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND NOT free;
      IF used >= _max_total THEN RAISE EXCEPTION 'TOTAL_PACK_LIMIT'; END IF;
    END IF;
  END IF;
  IF NOT _free THEN
    IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
    PERFORM public.predict_spend(_uid, _price, 'pack_open', 'pack', _set || ':' || _sport);
  END IF;

  INSERT INTO pack_opens (user_id, sport, set_id, day, free, price, pack_type, target)
  VALUES (_uid, _sport, _set, _day, _free, CASE WHEN _free THEN 0 ELSE _price END, _type, COALESCE(_target, ''))
  RETURNING id INTO pid;

  FOR c IN SELECT * FROM jsonb_array_elements(COALESCE(_cards, '[]'::jsonb)) LOOP
    f := public.card_finish_key(c->>'finish');
    ser := NULL;
    placed := false;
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
    WHILE NOT placed AND f IN ('black', 'super', 'molten', 'goldfoil', 'nebula', 'glass', 'ice') LOOP
      run := COALESCE((_runs->>f)::integer,
        CASE f WHEN 'black' THEN 1 WHEN 'super' THEN 10 WHEN 'molten' THEN 25 WHEN 'goldfoil' THEN 50 WHEN 'nebula' THEN 99 WHEN 'glass' THEN 150 ELSE 250 END);
      p := public.set_print_lock(_set, c, f, run);
      IF p.pulled >= COALESCE(p.print_run, run) THEN
        f := CASE f WHEN 'black' THEN 'super' WHEN 'super' THEN 'molten' WHEN 'molten' THEN 'goldfoil' WHEN 'goldfoil' THEN 'nebula'
          WHEN 'nebula' THEN 'glass' WHEN 'glass' THEN 'ice' ELSE 'refractor' END;
      ELSE
        ser := p.pulled + 1;
        UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
        placed := true;
      END IF;
    END LOOP;
    IF NOT placed THEN
      IF f NOT IN ('base', 'holo', 'refractor') THEN f := 'base'; END IF;
      p := public.set_print_lock(_set, c, f, NULL);
      UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
    END IF;

    -- Every pull is kept. A copy of a card you already own is a spare (recycle or trade it).
    SELECT EXISTS (SELECT 1 FROM user_set_cards WHERE user_id = _uid AND print_id = p.id) INTO dup;
    INSERT INTO user_set_cards (user_id, print_id, serial, source, origin_user_id) VALUES (_uid, p.id, ser, 'pack', _uid)
    RETURNING id INTO new_id;
    rnk := CASE f WHEN 'black' THEN 10 WHEN 'moment' THEN 9 WHEN 'super' THEN 8 WHEN 'molten' THEN 7 WHEN 'goldfoil' THEN 6
      WHEN 'nebula' THEN 5 WHEN 'glass' THEN 4 WHEN 'ice' THEN 3 WHEN 'refractor' THEN 2 WHEN 'holo' THEN 1 ELSE 0 END;
    best := GREATEST(best, rnk);
    out_cards := out_cards || jsonb_build_object('print_id', p.id, 'card_id', new_id, 'finish', f, 'rolled', c->>'finish', 'serial', ser,
      'print_run', p.print_run, 'duplicate', dup, 'set_points', 0, 'athlete_id', c->>'athlete_id', 'game_id', c->>'game_id',
      'card_type', p.card_type);
  END LOOP;

  mid := NULL;
  IF _mult IS NOT NULL AND _mult ? 'stat' THEN
    INSERT INTO user_multipliers (user_id, sport, stat, finish, strength, pack_id)
    VALUES (_uid, _mult->>'sport', _mult->>'stat', _mult->>'finish', (_mult->>'strength')::numeric, pid)
    RETURNING id INTO mid;
  END IF;

  -- Team and Player packs (by default) don't touch the guarantees.
  IF _pity THEN
    UPDATE card_settings SET
      packs_since_foil = CASE WHEN best >= 1 THEN 0 ELSE packs_since_foil + 1 END,
      packs_since_gold = CASE WHEN best >= 6 THEN 0 ELSE packs_since_gold + 1 END,
      updated_at = now()
    WHERE user_id = _uid;
  END IF;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;
REVOKE ALL ON FUNCTION public.pack_commit2(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb, text, text, boolean, integer, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_commit2(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb, text, text, boolean, integer, boolean) TO service_role;

NOTIFY pgrst, 'reload schema';
