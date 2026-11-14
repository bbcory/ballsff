-- Packs you can finish opening later, and site-admin gift packs (Nov 2026).
--  * pack_opens.reveal: the opened pack exactly as it was shown (cards, Multiplier, level-ups),
--    saved right after the pack is committed. revealed_at is set once the reveal reaches the
--    summary (or is skipped). A pack closed before that can be reopened with the same cards:
--    the contents were fixed when it was committed, so closing never rerolls anything.
--  * pack_gifts: packs the site admin gives someone (any sport, Regular/Team/Player) with an
--    optional guaranteed finish for the best card or for every card. Opened through
--    pack_commit_gift, which marks the gift used in the same transaction.
--  * pack_opens.gift_id: gift opens are logged but never count toward daily limits, so
--    pack_commit2 is replaced with the same body plus "gift_id IS NULL" on every count.

ALTER TABLE public.pack_opens ADD COLUMN IF NOT EXISTS reveal jsonb;
ALTER TABLE public.pack_opens ADD COLUMN IF NOT EXISTS revealed_at timestamptz;
ALTER TABLE public.pack_opens ADD COLUMN IF NOT EXISTS gift_id uuid;
-- Packs opened before this have no saved reveal, so they count as seen.
UPDATE public.pack_opens SET revealed_at = created_at WHERE revealed_at IS NULL AND reveal IS NULL;
CREATE INDEX IF NOT EXISTS pack_opens_unrevealed_idx ON public.pack_opens (user_id, created_at DESC) WHERE revealed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.pack_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text CHECK (kind IS NULL OR kind IN ('nba', 'nfl_off', 'nfl_def')),
  pack_type text NOT NULL DEFAULT 'regular' CHECK (pack_type IN ('regular', 'team', 'player')),
  target text NOT NULL DEFAULT '',
  target_label text NOT NULL DEFAULT '',
  floor text CHECK (floor IS NULL OR floor IN ('holo', 'refractor', 'ice', 'glass', 'nebula', 'goldfoil', 'molten', 'super', 'moment', 'black')),
  all_floor boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  opened_at timestamptz,
  pack_id uuid
);
CREATE INDEX IF NOT EXISTS pack_gifts_waiting_idx ON public.pack_gifts (user_id, created_at) WHERE opened_at IS NULL;
CREATE INDEX IF NOT EXISTS pack_gifts_recent_idx ON public.pack_gifts (created_at DESC);
ALTER TABLE public.pack_gifts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pack_gifts_read_own" ON public.pack_gifts;
CREATE POLICY "pack_gifts_read_own" ON public.pack_gifts FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.pack_gifts TO authenticated;
GRANT ALL ON public.pack_gifts TO service_role;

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
    SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND free AND gift_id IS NULL;
    IF used >= _max_free THEN RAISE EXCEPTION 'NO_FREE_PACK'; END IF;
  ELSE
    -- Each type has its own daily limit (per sport when _scope_sport; NFL Offense and Defense share 'nfl').
    SELECT count(*) INTO used FROM pack_opens
      WHERE user_id = _uid AND day = _day AND NOT free AND gift_id IS NULL AND pack_type = _type AND (NOT _scope_sport OR sport = _sport);
    IF used >= _max_bought THEN RAISE EXCEPTION 'PACK_LIMIT'; END IF;
    IF COALESCE(_max_total, 0) > 0 THEN
      SELECT count(*) INTO used FROM pack_opens WHERE user_id = _uid AND day = _day AND NOT free AND gift_id IS NULL;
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

CREATE OR REPLACE FUNCTION public.pack_commit_gift(
  _uid uuid, _gift uuid, _sport text, _set text, _day date,
  _cards jsonb, _mult jsonb, _runs jsonb, _dupe jsonb, _type text, _target text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s card_settings; st card_sets; g pack_gifts; pid uuid; c jsonb; f text; p set_prints; m card_moments;
  ser integer; run integer; dup boolean; new_id uuid;
  out_cards jsonb := '[]'::jsonb; best integer := 0; rnk integer; mid uuid; bal integer; placed boolean;
BEGIN
  SELECT * INTO st FROM card_sets WHERE id = _set;
  IF st.id IS NULL OR NOT st.approved OR st.legacy OR _day < st.starts_on OR _day > st.ends_on THEN RAISE EXCEPTION 'NO_ACTIVE_SET'; END IF;
  IF _type NOT IN ('regular', 'team', 'player') THEN RAISE EXCEPTION 'BAD_PACK_TYPE'; END IF;

  -- The gift is used exactly once: locked, checked, then marked opened with this pack.
  SELECT * INTO g FROM pack_gifts WHERE id = _gift FOR UPDATE;
  IF g.id IS NULL OR g.user_id <> _uid THEN RAISE EXCEPTION 'NO_GIFT_PACK'; END IF;
  IF g.opened_at IS NOT NULL THEN RAISE EXCEPTION 'GIFT_PACK_USED'; END IF;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;

  -- Logged as free with gift_id set: it never counts toward any daily limit.
  INSERT INTO pack_opens (user_id, sport, set_id, day, free, price, pack_type, target, gift_id)
  VALUES (_uid, _sport, _set, _day, true, 0, _type, COALESCE(_target, ''), _gift)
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

  -- Gift packs never touch the guarantees.
  UPDATE pack_gifts SET opened_at = now(), pack_id = pid WHERE id = _gift;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;
REVOKE ALL ON FUNCTION public.pack_commit_gift(uuid, uuid, text, text, date, jsonb, jsonb, jsonb, jsonb, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pack_commit_gift(uuid, uuid, text, text, date, jsonb, jsonb, jsonb, jsonb, text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
