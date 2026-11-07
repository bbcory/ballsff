/* Cards expansion — four new finishes (Stained Glass /150, Nebula /99, Molten /25,
   Black 1/1), six card types (inserts) printed under any finish, and Top pulls
   (with a "Hide my pulls" setting). Every statement is idempotent. */

/* ---------------------------------------------------------------- finishes */
ALTER TABLE public.set_prints DROP CONSTRAINT IF EXISTS set_prints_finish_check;
ALTER TABLE public.set_prints ADD CONSTRAINT set_prints_finish_check
  CHECK (finish IN ('base', 'holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'moment', 'black'));

/* -------------------------------------------------------------- card types */
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS card_type text NOT NULL DEFAULT 'base';
ALTER TABLE public.set_prints DROP CONSTRAINT IF EXISTS set_prints_card_type_check;
ALTER TABLE public.set_prints ADD CONSTRAINT set_prints_card_type_check
  CHECK (card_type IN ('base', 'city', 'boom', 'milestone', 'rookie', 'duo', 'holiday'));
-- Duo: the teammate on the other half. Boom / Milestone / Holiday: the headline stat.
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS partner_id text;
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS partner_name text NOT NULL DEFAULT '';
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS partner_jersey text NOT NULL DEFAULT '';
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS partner_stat_line jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS partner_bb_score numeric(4,1) NOT NULL DEFAULT 0;
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS headline text NOT NULL DEFAULT '';
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS big_value text NOT NULL DEFAULT '';
ALTER TABLE public.set_prints ADD COLUMN IF NOT EXISTS big_label text NOT NULL DEFAULT '';

-- One print per set + game + player + finish + card type (the old key had no type).
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT con.conname FROM pg_constraint con
    WHERE con.conrelid = 'public.set_prints'::regclass AND con.contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.set_prints DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS set_prints_print_key ON public.set_prints (set_id, sport, external_game_id, athlete_id, finish, card_type);
CREATE INDEX IF NOT EXISTS set_prints_partner_idx ON public.set_prints (sport, partner_id) WHERE partner_id IS NOT NULL;

/* --------------------------------------------------------------- top pulls */
ALTER TABLE public.card_settings ADD COLUMN IF NOT EXISTS hide_pulls boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS user_set_cards_acquired_idx ON public.user_set_cards (acquired_at DESC) WHERE source = 'pack';

/* ----------------------------------------------------------- print lock */
CREATE OR REPLACE FUNCTION public.set_print_lock(_set text, _c jsonb, _finish text, _run integer)
RETURNS set_prints
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p set_prints; t text;
BEGIN
  t := COALESCE(NULLIF(_c->>'card_type', ''), 'base');
  INSERT INTO set_prints (set_id, sport, external_game_id, athlete_id, finish, card_type, athlete_name, team_code, opponent_code,
    position, jersey, team_color, game_date, final_score, stat_line, bb_score, playoff, primetime, moment_id, print_run,
    partner_id, partner_name, partner_jersey, partner_stat_line, partner_bb_score, headline, big_value, big_label)
  VALUES (_set, _c->>'sport', _c->>'game_id', _c->>'athlete_id', _finish, t,
    COALESCE(_c->>'athlete_name', ''), COALESCE(_c->>'team_code', ''), COALESCE(_c->>'opponent_code', ''),
    COALESCE(_c->>'position', ''), COALESCE(_c->>'jersey', ''), COALESCE(_c->>'team_color', ''),
    (_c->>'game_date')::date, COALESCE(_c->>'final_score', ''), COALESCE(_c->'stat_line', '{}'::jsonb),
    COALESCE((_c->>'bb_score')::numeric, 0), COALESCE((_c->>'playoff')::boolean, false), COALESCE((_c->>'primetime')::boolean, false),
    CASE WHEN _finish = 'moment' THEN NULLIF(_c->>'moment_id', '')::uuid ELSE NULL END, _run,
    NULLIF(_c->>'partner_id', ''), COALESCE(_c->>'partner_name', ''), COALESCE(_c->>'partner_jersey', ''),
    COALESCE(_c->'partner_stat_line', '{}'::jsonb), COALESCE((_c->>'partner_bb_score')::numeric, 0),
    COALESCE(_c->>'headline', ''), COALESCE(_c->>'big_value', ''), COALESCE(_c->>'big_label', ''))
  ON CONFLICT (set_id, sport, external_game_id, athlete_id, finish, card_type) DO NOTHING;
  SELECT * INTO p FROM set_prints
  WHERE set_id = _set AND sport = _c->>'sport' AND external_game_id = _c->>'game_id' AND athlete_id = _c->>'athlete_id'
    AND finish = _finish AND card_type = t
  FOR UPDATE;
  RETURN p;
END $$;

/* ------------------------------------------------------------- pack commit */
DROP FUNCTION IF EXISTS public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb);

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
    -- Numbered finishes: one serial each; a sold-out print steps down to the next numbered finish.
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

    INSERT INTO user_set_cards (user_id, print_id, serial, source) VALUES (_uid, p.id, ser, 'pack')
    ON CONFLICT (user_id, print_id) DO NOTHING;
    GET DIAGNOSTICS inserted = ROW_COUNT;
    pts := CASE WHEN inserted = 0 THEN COALESCE((_dupe->>f)::integer, 0) ELSE 0 END;
    total_pts := total_pts + pts;
    rnk := CASE f WHEN 'black' THEN 10 WHEN 'moment' THEN 9 WHEN 'super' THEN 8 WHEN 'molten' THEN 7 WHEN 'goldfoil' THEN 6
      WHEN 'nebula' THEN 5 WHEN 'glass' THEN 4 WHEN 'ice' THEN 3 WHEN 'refractor' THEN 2 WHEN 'holo' THEN 1 ELSE 0 END;
    best := GREATEST(best, rnk);
    out_cards := out_cards || jsonb_build_object('print_id', p.id, 'finish', f, 'rolled', c->>'finish', 'serial', ser,
      'print_run', p.print_run, 'duplicate', inserted = 0, 'set_points', pts, 'athlete_id', c->>'athlete_id', 'game_id', c->>'game_id',
      'card_type', p.card_type);
  END LOOP;

  mid := NULL;
  IF _mult IS NOT NULL AND _mult ? 'stat' THEN
    INSERT INTO user_multipliers (user_id, sport, stat, finish, strength, pack_id)
    VALUES (_uid, _mult->>'sport', _mult->>'stat', _mult->>'finish', (_mult->>'strength')::numeric, pid)
    RETURNING id INTO mid;
  END IF;

  -- Guarantees: Holo or better resets the first counter, Gold Foil or better the second.
  UPDATE card_settings SET
    packs_since_foil = CASE WHEN best >= 1 THEN 0 ELSE packs_since_foil + 1 END,
    packs_since_gold = CASE WHEN best >= 6 THEN 0 ELSE packs_since_gold + 1 END,
    set_points = set_points + total_pts,
    updated_at = now()
  WHERE user_id = _uid;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;

REVOKE ALL ON FUNCTION public.set_print_lock(text, jsonb, text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_print_lock(text, jsonb, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
