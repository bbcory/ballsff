-- Card trading (Nov 2026).
--  * Spares: you can own more than one copy of a Set Card. A duplicate pull is kept as a spare
--    (no automatic Set Points); "Recycle" turns a spare into the Set Points a duplicate used to pay.
--  * Moments lock: a Moment-finish Set Card only adds to a Player Card once it is locked onto that
--    card. Locking is permanent and a locked card can never be traded or recycled.
--  * Direct trades (offer / accept / decline / counter), a trade block, a wishlist and an open
--    trade board. Every swap runs inside card_trade_accept so a card can't be lost or copied.
--  * Safeguards are app settings (site_settings 'card_trading'), all off to start.
-- All writes go through the server (service role). Players can read their own rows.

/* ------------------------------------------------------------ Set Card copies */
DO $$
DECLARE con record;
BEGIN
  -- Drop the one-copy-per-card rule (whatever the constraint ended up named).
  FOR con IN
    SELECT c.conname FROM pg_constraint c
    WHERE c.conrelid = 'public.user_set_cards'::regclass AND c.contype = 'u'
      AND (SELECT array_agg(a.attname::text ORDER BY a.attname) FROM unnest(c.conkey) k JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k)
          = ARRAY['print_id', 'user_id']
  LOOP
    EXECUTE format('ALTER TABLE public.user_set_cards DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

ALTER TABLE public.user_set_cards ADD COLUMN IF NOT EXISTS locked_at timestamptz;
ALTER TABLE public.user_set_cards ADD COLUMN IF NOT EXISTS locked_card_id uuid REFERENCES public.user_cards(id) ON DELETE SET NULL;
ALTER TABLE public.user_set_cards ADD COLUMN IF NOT EXISTS on_block boolean NOT NULL DEFAULT false;
ALTER TABLE public.user_set_cards ADD COLUMN IF NOT EXISTS origin_user_id uuid;
ALTER TABLE public.user_set_cards ADD COLUMN IF NOT EXISTS trades integer NOT NULL DEFAULT 0;
UPDATE public.user_set_cards SET origin_user_id = user_id WHERE origin_user_id IS NULL;
CREATE INDEX IF NOT EXISTS user_set_cards_user_print_idx ON public.user_set_cards (user_id, print_id);
CREATE INDEX IF NOT EXISTS user_set_cards_block_idx ON public.user_set_cards (on_block) WHERE on_block;

/* ------------------------------------------------------------- history */
CREATE TABLE IF NOT EXISTS public.set_card_history (
  id bigserial PRIMARY KEY,
  card_id uuid NOT NULL,
  print_id uuid NOT NULL,
  from_user uuid,
  to_user uuid,
  kind text NOT NULL CHECK (kind IN ('trade', 'recycle', 'lock', 'reverse')),
  trade_id uuid,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS set_card_history_card_idx ON public.set_card_history (card_id, at);
ALTER TABLE public.set_card_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "set_card_history_read_own" ON public.set_card_history;
CREATE POLICY "set_card_history_read_own" ON public.set_card_history FOR SELECT TO authenticated
  USING (auth.uid() = from_user OR auth.uid() = to_user);
GRANT SELECT ON public.set_card_history TO authenticated;
GRANT ALL ON public.set_card_history TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.set_card_history_id_seq TO service_role;

/* --------------------------------------------------------------- trades */
CREATE TABLE IF NOT EXISTS public.card_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_user uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'countered', 'expired', 'void', 'reversed')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 280),
  parent_id uuid REFERENCES public.card_trades(id) ON DELETE SET NULL,
  listing_id uuid,
  value_from integer NOT NULL DEFAULT 0,
  value_to integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  expires_at timestamptz,
  reversed_by uuid,
  CHECK (from_user <> to_user)
);
CREATE INDEX IF NOT EXISTS card_trades_to_idx ON public.card_trades (to_user, status, created_at DESC);
CREATE INDEX IF NOT EXISTS card_trades_from_idx ON public.card_trades (from_user, status, created_at DESC);
CREATE INDEX IF NOT EXISTS card_trades_recent_idx ON public.card_trades (status, responded_at DESC);

CREATE TABLE IF NOT EXISTS public.card_trade_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id uuid NOT NULL REFERENCES public.card_trades(id) ON DELETE CASCADE,
  card_id uuid NOT NULL,
  side text NOT NULL CHECK (side IN ('from', 'to')),
  print_id uuid NOT NULL,
  serial integer,
  UNIQUE (trade_id, card_id)
);
CREATE INDEX IF NOT EXISTS card_trade_items_card_idx ON public.card_trade_items (card_id);

ALTER TABLE public.card_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_trade_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "card_trades_read_own" ON public.card_trades;
CREATE POLICY "card_trades_read_own" ON public.card_trades FOR SELECT TO authenticated
  USING (auth.uid() = from_user OR auth.uid() = to_user);
DROP POLICY IF EXISTS "card_trade_items_read_own" ON public.card_trade_items;
CREATE POLICY "card_trade_items_read_own" ON public.card_trade_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.card_trades t WHERE t.id = trade_id AND (auth.uid() = t.from_user OR auth.uid() = t.to_user)));
GRANT SELECT ON public.card_trades, public.card_trade_items TO authenticated;
GRANT ALL ON public.card_trades, public.card_trade_items TO service_role;

/* --------------------------------------------------- board and wishlist */
CREATE TABLE IF NOT EXISTS public.card_trade_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 280),
  card_ids uuid[] NOT NULL DEFAULT '{}',
  wants jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);
CREATE INDEX IF NOT EXISTS card_trade_listings_open_idx ON public.card_trade_listings (status, created_at DESC);
ALTER TABLE public.card_trade_listings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "card_trade_listings_read" ON public.card_trade_listings;
CREATE POLICY "card_trade_listings_read" ON public.card_trade_listings FOR SELECT TO authenticated
  USING (status = 'open' OR auth.uid() = user_id);
GRANT SELECT ON public.card_trade_listings TO authenticated;
GRANT ALL ON public.card_trade_listings TO service_role;

CREATE TABLE IF NOT EXISTS public.card_wishlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sport text NOT NULL,
  athlete_id text NOT NULL,
  athlete_name text NOT NULL DEFAULT '',
  print_id uuid REFERENCES public.set_prints(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS card_wishlist_unique_idx ON public.card_wishlist (user_id, sport, athlete_id, (COALESCE(print_id::text, '')));
CREATE INDEX IF NOT EXISTS card_wishlist_athlete_idx ON public.card_wishlist (sport, athlete_id);
ALTER TABLE public.card_wishlist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "card_wishlist_read_own" ON public.card_wishlist;
CREATE POLICY "card_wishlist_read_own" ON public.card_wishlist FOR SELECT TO authenticated USING (auth.uid() = user_id);
GRANT SELECT ON public.card_wishlist TO authenticated;
GRANT ALL ON public.card_wishlist TO service_role;

/* ------------------------------------------------------- shared helpers */
CREATE OR REPLACE FUNCTION public.card_finish_key(_f text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _f WHEN 'standard' THEN 'base' WHEN 'foil' THEN 'holo' WHEN 'gold' THEN 'goldfoil' ELSE _f END
$$;

-- Pending trades and open listings that include any of these cards stop being valid.
CREATE OR REPLACE FUNCTION public.card_trade_release(_cards uuid[], _keep uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE card_trades SET status = 'void', responded_at = now()
  WHERE status = 'pending' AND id IS DISTINCT FROM _keep
    AND id IN (SELECT trade_id FROM card_trade_items WHERE card_id = ANY(_cards));
  UPDATE card_trade_listings SET status = 'closed' WHERE status = 'open' AND card_ids && _cards;
END $$;

/* -------------------------------------------------------- accept a trade */
CREATE OR REPLACE FUNCTION public.card_trade_accept(_trade uuid, _uid uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t card_trades; it record; c user_set_cards; pr set_prints; new_owner uuid; old_owner uuid; moved uuid[] := '{}';
BEGIN
  SELECT * INTO t FROM card_trades WHERE id = _trade FOR UPDATE;
  IF t.id IS NULL THEN RAISE EXCEPTION 'TRADE_NOT_FOUND'; END IF;
  IF t.to_user <> _uid THEN RAISE EXCEPTION 'NOT_YOUR_TRADE'; END IF;
  IF t.status <> 'pending' THEN RAISE EXCEPTION 'TRADE_CLOSED'; END IF;
  IF t.expires_at IS NOT NULL AND t.expires_at < now() THEN RAISE EXCEPTION 'TRADE_EXPIRED'; END IF;

  -- Check every card first (locked in a fixed order so two trades can't deadlock).
  FOR it IN SELECT * FROM card_trade_items WHERE trade_id = _trade ORDER BY card_id LOOP
    SELECT * INTO c FROM user_set_cards WHERE id = it.card_id FOR UPDATE;
    IF c.id IS NULL THEN RAISE EXCEPTION 'CARD_GONE'; END IF;
    IF c.user_id <> (CASE WHEN it.side = 'from' THEN t.from_user ELSE t.to_user END) THEN RAISE EXCEPTION 'CARD_MOVED'; END IF;
    IF c.locked_at IS NOT NULL THEN RAISE EXCEPTION 'CARD_LOCKED'; END IF;
  END LOOP;

  FOR it IN SELECT * FROM card_trade_items WHERE trade_id = _trade ORDER BY card_id LOOP
    SELECT * INTO c FROM user_set_cards WHERE id = it.card_id;
    old_owner := c.user_id;
    new_owner := CASE WHEN it.side = 'from' THEN t.to_user ELSE t.from_user END;
    UPDATE user_set_cards SET user_id = new_owner, on_block = false, acquired_at = now(), trades = trades + 1 WHERE id = c.id;
    -- A claimed Moment (serials 1–5) carries its claim with it.
    IF c.source = 'claim' THEN
      SELECT * INTO pr FROM set_prints WHERE id = c.print_id;
      IF pr.moment_id IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM user_moments WHERE moment_id = pr.moment_id AND user_id = new_owner) THEN
          DELETE FROM user_moments WHERE moment_id = pr.moment_id AND user_id = old_owner AND copy_no = c.serial;
        ELSE
          UPDATE user_moments SET user_id = new_owner WHERE moment_id = pr.moment_id AND user_id = old_owner AND copy_no = c.serial;
        END IF;
      END IF;
    END IF;
    INSERT INTO set_card_history (card_id, print_id, from_user, to_user, kind, trade_id) VALUES (c.id, c.print_id, old_owner, new_owner, 'trade', _trade);
    moved := moved || c.id;
  END LOOP;

  UPDATE card_trades SET status = 'accepted', responded_at = now() WHERE id = _trade;
  PERFORM public.card_trade_release(moved, _trade);
  RETURN jsonb_build_object('trade_id', _trade, 'moved', cardinality(moved));
END $$;

/* ------------------------------------------- reverse a trade (site admin) */
CREATE OR REPLACE FUNCTION public.card_trade_reverse(_trade uuid, _admin uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t card_trades; it record; c user_set_cards; back_to uuid; holder uuid; moved uuid[] := '{}';
BEGIN
  SELECT * INTO t FROM card_trades WHERE id = _trade FOR UPDATE;
  IF t.id IS NULL THEN RAISE EXCEPTION 'TRADE_NOT_FOUND'; END IF;
  IF t.status <> 'accepted' THEN RAISE EXCEPTION 'TRADE_NOT_ACCEPTED'; END IF;
  FOR it IN SELECT * FROM card_trade_items WHERE trade_id = _trade ORDER BY card_id LOOP
    SELECT * INTO c FROM user_set_cards WHERE id = it.card_id FOR UPDATE;
    holder := CASE WHEN it.side = 'from' THEN t.to_user ELSE t.from_user END;
    IF c.id IS NULL OR c.user_id <> holder THEN RAISE EXCEPTION 'CARD_MOVED_SINCE'; END IF;
    IF c.locked_at IS NOT NULL THEN RAISE EXCEPTION 'CARD_LOCKED'; END IF;
  END LOOP;
  FOR it IN SELECT * FROM card_trade_items WHERE trade_id = _trade ORDER BY card_id LOOP
    SELECT * INTO c FROM user_set_cards WHERE id = it.card_id;
    back_to := CASE WHEN it.side = 'from' THEN t.from_user ELSE t.to_user END;
    UPDATE user_set_cards SET user_id = back_to, on_block = false, acquired_at = now() WHERE id = c.id;
    UPDATE user_moments um SET user_id = back_to FROM set_prints p
      WHERE c.source = 'claim' AND p.id = c.print_id AND um.moment_id = p.moment_id AND um.user_id = c.user_id AND um.copy_no = c.serial
        AND NOT EXISTS (SELECT 1 FROM user_moments x WHERE x.moment_id = p.moment_id AND x.user_id = back_to);
    INSERT INTO set_card_history (card_id, print_id, from_user, to_user, kind, trade_id) VALUES (c.id, c.print_id, c.user_id, back_to, 'reverse', _trade);
    moved := moved || c.id;
  END LOOP;
  UPDATE card_trades SET status = 'reversed', reversed_by = _admin, responded_at = now() WHERE id = _trade;
  PERFORM public.card_trade_release(moved, NULL);
  RETURN jsonb_build_object('trade_id', _trade, 'moved', cardinality(moved));
END $$;

/* -------------------------------------------------- recycle spare copies */
CREATE OR REPLACE FUNCTION public.card_recycle(_uid uuid, _cards uuid[], _dupe jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cid uuid; c user_set_cards; pr set_prints; others integer; pts integer := 0; s card_settings; done uuid[] := '{}';
BEGIN
  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  FOREACH cid IN ARRAY COALESCE(_cards, '{}') LOOP
    SELECT * INTO c FROM user_set_cards WHERE id = cid FOR UPDATE;
    IF c.id IS NULL OR c.user_id <> _uid THEN RAISE EXCEPTION 'CARD_NOT_YOURS'; END IF;
    IF c.locked_at IS NOT NULL THEN RAISE EXCEPTION 'CARD_LOCKED'; END IF;
    SELECT count(*) INTO others FROM user_set_cards WHERE user_id = _uid AND print_id = c.print_id AND id <> c.id;
    IF others = 0 THEN RAISE EXCEPTION 'LAST_COPY'; END IF;
    SELECT * INTO pr FROM set_prints WHERE id = c.print_id;
    pts := pts + COALESCE((_dupe->>public.card_finish_key(pr.finish))::integer, 0);
    IF c.source = 'claim' AND pr.moment_id IS NOT NULL THEN
      DELETE FROM user_moments WHERE moment_id = pr.moment_id AND user_id = _uid AND copy_no = c.serial;
    END IF;
    INSERT INTO set_card_history (card_id, print_id, from_user, to_user, kind) VALUES (c.id, c.print_id, _uid, NULL, 'recycle');
    DELETE FROM user_set_cards WHERE id = c.id;
    done := done || c.id;
  END LOOP;
  PERFORM public.card_trade_release(done, NULL);
  UPDATE card_settings SET set_points = set_points + pts, updated_at = now() WHERE user_id = _uid RETURNING * INTO s;
  RETURN jsonb_build_object('recycled', cardinality(done), 'set_points_earned', pts, 'set_points', s.set_points);
END $$;

/* --------------------------------------- lock a Moment onto a Player Card */
CREATE OR REPLACE FUNCTION public.card_moment_lock(_uid uuid, _card uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c user_set_cards; pr set_prints; uc uuid;
BEGIN
  SELECT * INTO c FROM user_set_cards WHERE id = _card FOR UPDATE;
  IF c.id IS NULL OR c.user_id <> _uid THEN RAISE EXCEPTION 'CARD_NOT_YOURS'; END IF;
  IF c.locked_at IS NOT NULL THEN RAISE EXCEPTION 'ALREADY_LOCKED'; END IF;
  SELECT * INTO pr FROM set_prints WHERE id = c.print_id;
  IF pr.finish <> 'moment' THEN RAISE EXCEPTION 'NOT_A_MOMENT'; END IF;
  IF EXISTS (SELECT 1 FROM user_set_cards WHERE user_id = _uid AND print_id = c.print_id AND locked_at IS NOT NULL) THEN RAISE EXCEPTION 'COPY_ALREADY_LOCKED'; END IF;
  SELECT id INTO uc FROM user_cards WHERE user_id = _uid AND sport = pr.sport AND athlete_id = pr.athlete_id;
  IF uc IS NULL THEN RAISE EXCEPTION 'NEED_PLAYER_CARD'; END IF;
  UPDATE user_set_cards SET locked_at = now(), locked_card_id = uc, on_block = false WHERE id = c.id;
  INSERT INTO set_card_history (card_id, print_id, from_user, to_user, kind) VALUES (c.id, c.print_id, _uid, _uid, 'lock');
  PERFORM public.card_trade_release(ARRAY[c.id], NULL);
  RETURN jsonb_build_object('card_id', c.id, 'player_card_id', uc);
END $$;

/* ------------------------------------------- packs keep duplicates as spares */
CREATE OR REPLACE FUNCTION public.pack_commit(
  _uid uuid, _sport text, _set text, _day date, _free boolean, _price integer,
  _cards jsonb, _mult jsonb, _max_free integer, _max_bought integer, _runs jsonb, _dupe jsonb)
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

  UPDATE card_settings SET
    packs_since_foil = CASE WHEN best >= 1 THEN 0 ELSE packs_since_foil + 1 END,
    packs_since_gold = CASE WHEN best >= 6 THEN 0 ELSE packs_since_gold + 1 END,
    updated_at = now()
  WHERE user_id = _uid;

  UPDATE pack_opens SET results = jsonb_build_object('cards', out_cards, 'multiplier', _mult, 'multiplier_id', mid) WHERE id = pid;
  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid;
  RETURN jsonb_build_object('pack_id', pid, 'cards', out_cards, 'multiplier_id', mid, 'set_points', s.set_points,
    'since_foil', s.packs_since_foil, 'since_gold', s.packs_since_gold, 'balance', COALESCE(bal, 0));
END $$;

/* ------------------------------- crafting still makes a card you don't own */
CREATE OR REPLACE FUNCTION public.pack_craft(_uid uuid, _set text, _card jsonb, _cost integer)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s card_settings; p set_prints;
BEGIN
  IF _cost <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  IF s.set_points < _cost THEN RAISE EXCEPTION 'NOT_ENOUGH_SET_POINTS'; END IF;
  p := public.set_print_lock(_set, _card, 'base', NULL);
  IF EXISTS (SELECT 1 FROM user_set_cards WHERE user_id = _uid AND print_id = p.id) THEN RAISE EXCEPTION 'ALREADY_OWNED'; END IF;
  INSERT INTO user_set_cards (user_id, print_id, source, origin_user_id) VALUES (_uid, p.id, 'craft', _uid);
  UPDATE set_prints SET pulled = pulled + 1 WHERE id = p.id;
  UPDATE card_settings SET set_points = set_points - _cost, updated_at = now() WHERE user_id = _uid RETURNING * INTO s;
  RETURN jsonb_build_object('print_id', p.id, 'set_points', s.set_points);
END $$;

REVOKE ALL ON FUNCTION public.card_trade_release(uuid[], uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.card_trade_accept(uuid, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.card_trade_reverse(uuid, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.card_recycle(uuid, uuid[], jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.card_moment_lock(uuid, uuid) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_trade_release(uuid[], uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_trade_accept(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_trade_reverse(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_recycle(uuid, uuid[], jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_moment_lock(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.pack_commit(uuid, text, text, date, boolean, integer, jsonb, jsonb, integer, integer, jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.pack_craft(uuid, text, jsonb, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_finish_key(text) TO service_role, authenticated;

NOTIFY pgrst, 'reload schema';
