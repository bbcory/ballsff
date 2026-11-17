-- Card Pay: every Player Card earns BB Points from its player's games, multiplied by its tier
-- (rules in src/lib/card-pay.ts). Plus the Cards 3.0 launch's second free Player Card.

-- 1. What each card has earned, all-time.
ALTER TABLE public.user_cards ADD COLUMN IF NOT EXISTS points_earned integer NOT NULL DEFAULT 0;

-- 2. The second free Player Card (Cards 3.0 launch). Usable once the launch has gone live.
ALTER TABLE public.card_settings ADD COLUMN IF NOT EXISTS bonus_free_used boolean NOT NULL DEFAULT false;

-- 3. Card Pay can never be paid twice for the same card + game.
DROP INDEX IF EXISTS public.predict_ledger_once_idx;
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback', 'live_pick', 'live_pick_streak',
    'games_daily', 'games_daily_good', 'games_sweep', 'games_unlimited', 'games_top10', 'games_duel', 'games_perfect', 'games_streak7', 'games_streak30',
    'card_pay');

-- 4. Pay one card for one game: once only, under the person's daily Card Pay cap (Eastern day),
--    outside the general 600-a-day cap. Returns what was actually paid.
CREATE OR REPLACE FUNCTION public.card_pay_award(_uid uuid, _card uuid, _game text, _amount integer, _cap integer)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ref text := _card::text || ':' || _game; paid_today integer; pay integer;
BEGIN
  IF _amount <= 0 THEN RETURN 0; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('card_pay:' || _uid::text));
  IF EXISTS (SELECT 1 FROM predict_ledger WHERE user_id = _uid AND ref_type = 'card_pay' AND ref_id = ref) THEN RETURN 0; END IF;
  SELECT COALESCE(sum(amount), 0) INTO paid_today FROM predict_ledger
  WHERE user_id = _uid AND reason = 'card_pay'
    AND created_at >= (date_trunc('day', now() AT TIME ZONE 'America/New_York') AT TIME ZONE 'America/New_York');
  pay := LEAST(_amount, GREATEST(0, _cap - paid_today));
  IF pay <= 0 THEN RETURN 0; END IF;
  pay := public.predict_award(_uid, pay, 'card_pay', 'card_pay', ref, false, false);
  IF pay > 0 THEN UPDATE user_cards SET points_earned = points_earned + pay WHERE id = _card AND user_id = _uid; END IF;
  RETURN pay;
END $$;
REVOKE ALL ON FUNCTION public.card_pay_award(uuid, uuid, text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_pay_award(uuid, uuid, text, integer, integer) TO service_role;

-- 5. Buying a card: the first is free, and once the Cards 3.0 launch has gone live everyone has a second free one.
CREATE OR REPLACE FUNCTION public.card_buy(
  _uid uuid, _sport text, _athlete text, _name text, _team text, _position text, _jersey text,
  _price integer, _season text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p card_players; s card_settings; use_free boolean := false; bonus_on boolean; n integer; cid uuid; bal integer;
BEGIN
  IF _price <= 0 THEN RAISE EXCEPTION 'BAD_PRICE'; END IF;
  IF EXISTS (SELECT 1 FROM user_cards WHERE user_id = _uid AND sport = _sport AND athlete_id = _athlete) THEN
    RAISE EXCEPTION 'ALREADY_OWNED';
  END IF;

  INSERT INTO card_players (sport, athlete_id, name, team_code, position, jersey)
  VALUES (_sport, _athlete, _name, _team, _position, _jersey)
  ON CONFLICT (sport, athlete_id) DO UPDATE SET
    name = CASE WHEN EXCLUDED.name <> '' THEN EXCLUDED.name ELSE card_players.name END,
    team_code = CASE WHEN EXCLUDED.team_code <> '' THEN EXCLUDED.team_code ELSE card_players.team_code END,
    position = CASE WHEN EXCLUDED.position <> '' THEN EXCLUDED.position ELSE card_players.position END,
    jersey = CASE WHEN EXCLUDED.jersey <> '' THEN EXCLUDED.jersey ELSE card_players.jersey END,
    updated_at = now();
  SELECT * INTO p FROM card_players WHERE sport = _sport AND athlete_id = _athlete FOR UPDATE;

  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM card_settings WHERE user_id = _uid FOR UPDATE;
  bonus_on := EXISTS (SELECT 1 FROM site_settings WHERE key = 'launch_popup'
    AND value->>'id' = 'cards3' AND COALESCE(value->>'liveSince', '') <> '');
  IF NOT s.free_card_used THEN
    use_free := true;
    UPDATE card_settings SET free_card_used = true, updated_at = now() WHERE user_id = _uid;
  ELSIF bonus_on AND NOT s.bonus_free_used THEN
    use_free := true;
    UPDATE card_settings SET bonus_free_used = true, updated_at = now() WHERE user_id = _uid;
  ELSE
    PERFORM public.predict_spend(_uid, _price, 'card_buy', 'card', _sport || ':' || _athlete);
  END IF;

  n := p.minted + 1;
  UPDATE card_players SET minted = n WHERE sport = _sport AND athlete_id = _athlete;
  INSERT INTO user_cards (user_id, sport, athlete_id, mint, free, display_season)
  VALUES (_uid, _sport, _athlete, n, use_free, _season)
  RETURNING id INTO cid;

  SELECT balance INTO bal FROM predict_wallets WHERE user_id = _uid;
  RETURN jsonb_build_object('card_id', cid, 'mint', n, 'free', use_free, 'balance', COALESCE(bal, 0));
END $$;
REVOKE ALL ON FUNCTION public.card_buy(uuid, text, text, text, text, text, text, integer, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_buy(uuid, text, text, text, text, text, text, integer, text) TO service_role;

-- 6. Profile items for a Diamond or Eclipse Player Card (never sold; granted into user_inventory).
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort, rarity, active) VALUES
  ('frame_card_diamond','Diamond Card Ring','For a Diamond Player Card. Can''t be bought.','frame',0,'user',1,'permanent','always','{"card_tier":"legend"}',940,'legendary',false),
  ('title_card_diamond','Title: Diamond Collector','For a Diamond Player Card. Can''t be bought.','title',0,'user',1,'permanent','always','{"card_tier":"legend"}',941,'legendary',false),
  ('frame_card_eclipse','Eclipse Card Ring','For an Eclipse Player Card. Can''t be bought.','frame',0,'user',1,'permanent','always','{"card_tier":"goat"}',942,'legendary',false),
  ('title_card_eclipse','Title: Eclipse Collector','For an Eclipse Player Card. Can''t be bought.','title',0,'user',1,'permanent','always','{"card_tier":"goat"}',943,'legendary',false)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, kind = EXCLUDED.kind, payload = EXCLUDED.payload,
  sort = EXCLUDED.sort, rarity = EXCLUDED.rarity, active = false, cost = 0;

NOTIFY pgrst, 'reload schema';
