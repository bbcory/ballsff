/* BB Points v2: higher everyday cap (600), daily streak + level progress per
   person, one-time-reward guard on the ledger, cheaper Moments, and shop
   prices re-tiered by rarity. Idempotent. */

-- 1. Everyday earning cap 400 → 600. Big one-time rewards still pass _capped = false.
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
    room := GREATEST(0, 600 - w.daily_earned);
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

REVOKE ALL ON FUNCTION public.predict_award(uuid, integer, text, text, text, boolean, boolean) FROM public, anon, authenticated;

-- 2. Streak and level progress. Service role only (server functions).
CREATE TABLE IF NOT EXISTS public.points_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  last_day date,
  -- Highest level whose reward has been paid. Set to the level at first visit, so nobody is back-paid.
  level_paid integer NOT NULL DEFAULT 1,
  relaunch_paid boolean NOT NULL DEFAULT false,
  -- Bonus packs from level rewards: extra free packs that keep until used.
  bonus_packs integer NOT NULL DEFAULT 0 CHECK (bonus_packs >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.points_progress ADD COLUMN IF NOT EXISTS bonus_packs integer NOT NULL DEFAULT 0;

ALTER TABLE public.points_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.points_progress FROM anon, authenticated;
GRANT ALL ON public.points_progress TO service_role;

-- 3. One-time rewards can never be paid twice, even if two requests race.
--    A duplicate insert fails inside predict_award, which rolls the balance change back.
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_daily', 'points_streak', 'points_challenge', 'points_sweep', 'points_weekly', 'points_level', 'points_relaunch', 'live_watch', 'card_payback');

CREATE INDEX IF NOT EXISTS predict_ledger_reason_idx ON public.predict_ledger (user_id, reason, created_at DESC);

-- 4. Moments still open get the new prices (new drops use them from the app).
UPDATE public.card_moments SET price = CASE
    WHEN rarity = 'highlight' THEN 1000
    WHEN rarity = 'signature' THEN 1750
    WHEN rarity = 'historic' THEN 3000
    ELSE price END
WHERE closes_at > now() AND rarity IN ('highlight', 'signature', 'historic');

-- 5. Shop cosmetics re-tiered: Common 150–300, Rare 400–700, Epic 900–1,500, Legendary 2,500+.
--    Free items (cost 0) stay free.
UPDATE public.shop_items SET cost = CASE
    WHEN rarity = 'common' THEN LEAST(300, GREATEST(150, cost))
    WHEN rarity = 'rare' THEN LEAST(700, GREATEST(400, cost))
    WHEN rarity = 'epic' THEN LEAST(1500, GREATEST(900, cost))
    WHEN rarity = 'legendary' THEN GREATEST(2500, cost)
    ELSE cost END
WHERE cost > 0;

-- 6. Level-only cosmetics: never sold (active = false, so shop_buy refuses them),
--    granted into user_inventory when someone reaches the level.
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort, rarity, active) VALUES
  ('title_lv_firstround','Title: First-Rounder','BB Level 4 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":4}',904,'rare',false),
  ('frame_lv_bronze','Bronze Ring','BB Level 5 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":5}',905,'rare',false),
  ('banner_lv_starter','Starter Lights','BB Level 6 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level":6}',906,'rare',false),
  ('bubble_lv_bronze','Bronze Bubble','BB Level 8 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level":8}',908,'rare',false),
  ('frame_lv_silver','Silver Ring','BB Level 10 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":10}',910,'epic',false),
  ('title_lv_starter','Title: Starter','BB Level 10 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":10}',910,'epic',false),
  ('name_lv_pro','Pro Steel Name','BB Level 11 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":11}',911,'epic',false),
  ('banner_lv_pro','Pro Court','BB Level 14 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level":14}',914,'epic',false),
  ('frame_lv_gold','Gold Ring','BB Level 15 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":15}',915,'epic',false),
  ('title_lv_allstar','Title: All-Star','BB Level 16 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":16}',916,'epic',false),
  ('bubble_lv_gold','Gold Bubble','BB Level 18 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level":18}',918,'epic',false),
  ('frame_lv_platinum','Platinum Ring','BB Level 20 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":20}',920,'legendary',false),
  ('banner_lv_allstar','All-Star Night','BB Level 20 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level":20}',920,'legendary',false),
  ('name_lv_mvp','MVP Gold Name','BB Level 21 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":21}',921,'legendary',false),
  ('title_lv_mvp','Title: MVP','BB Level 24 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":24}',924,'legendary',false),
  ('frame_lv_diamond','Diamond Ring','BB Level 25 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":25}',925,'legendary',false),
  ('banner_lv_legend','Legend Aurora','BB Level 26 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level":26}',926,'legendary',false),
  ('bubble_lv_legend','Legend Bubble','BB Level 28 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level":28}',928,'legendary',false),
  ('frame_lv_hof','Hall of Fame Ring','BB Level 30 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level":30}',930,'legendary',false),
  ('title_lv_hof','Title: Hall of Famer','BB Level 30 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level":30}',930,'legendary',false),
  ('banner_lv_hof','Hall of Fame Banner','BB Level 30 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level":30}',930,'legendary',false)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, kind = EXCLUDED.kind, payload = EXCLUDED.payload,
  sort = EXCLUDED.sort, rarity = EXCLUDED.rarity, active = false, cost = 0;


-- 7. Bonus packs (level rewards): add or use one, without lost updates. Service role only.
CREATE OR REPLACE FUNCTION public.points_bonus_packs(_uid uuid, _delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  INSERT INTO points_progress (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  UPDATE points_progress SET bonus_packs = bonus_packs + _delta, updated_at = now()
    WHERE user_id = _uid AND bonus_packs + _delta >= 0
    RETURNING bonus_packs INTO n;
  RETURN COALESCE(n, -1);
END $function$;

REVOKE ALL ON FUNCTION public.points_bonus_packs(uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_bonus_packs(uuid, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
