/* BB Level rewards, bigger: Vault packs (guaranteed best-card floor), Set
   Points, level-only taunts, and level progress that ignores level-reward
   points (so big payouts don't chain into more levels). Idempotent. */

ALTER TABLE public.points_progress ADD COLUMN IF NOT EXISTS level_points_paid integer NOT NULL DEFAULT 0;
ALTER TABLE public.points_progress ADD COLUMN IF NOT EXISTS vault_packs jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Level points already paid (from 0192) stop counting toward level progress.
UPDATE public.points_progress pp SET level_points_paid = COALESCE((
  SELECT sum(amount) FROM public.predict_ledger l WHERE l.user_id = pp.user_id AND l.ref_type = 'points_level'), 0)
WHERE level_points_paid = 0;

-- Vault packs opened today count as extra free packs, so they never use up the daily free pack.
CREATE TABLE IF NOT EXISTS public.points_vault_opens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  floor text NOT NULL,
  pack_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS points_vault_opens_user_day_idx ON public.points_vault_opens (user_id, day);
ALTER TABLE public.points_vault_opens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.points_vault_opens FROM anon, authenticated;
GRANT ALL ON public.points_vault_opens TO service_role;

-- Add or use Vault packs of one floor, without lost updates. Returns the new count, or -1 if there weren't enough.
CREATE OR REPLACE FUNCTION public.points_vault(_uid uuid, _floor text, _delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  IF _floor NOT IN ('holo', 'ice', 'goldfoil', 'molten', 'super', 'black') THEN RAISE EXCEPTION 'BAD_FLOOR'; END IF;
  INSERT INTO points_progress (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  UPDATE points_progress
    SET vault_packs = jsonb_set(vault_packs, ARRAY[_floor], to_jsonb(COALESCE((vault_packs->>_floor)::integer, 0) + _delta)),
        updated_at = now()
    WHERE user_id = _uid AND COALESCE((vault_packs->>_floor)::integer, 0) + _delta >= 0
    RETURNING (vault_packs->>_floor)::integer INTO n;
  RETURN COALESCE(n, -1);
END $function$;
REVOKE ALL ON FUNCTION public.points_vault(uuid, text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_vault(uuid, text, integer) TO service_role;

-- Level points paid, kept beside the level so progress can leave them out.
CREATE OR REPLACE FUNCTION public.points_level_paid(_uid uuid, _n integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v integer;
BEGIN
  UPDATE points_progress SET level_points_paid = level_points_paid + GREATEST(0, _n), updated_at = now()
    WHERE user_id = _uid RETURNING level_points_paid INTO v;
  RETURN COALESCE(v, 0);
END $function$;
REVOKE ALL ON FUNCTION public.points_level_paid(uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_level_paid(uuid, integer) TO service_role;

-- Set Points from level rewards (used for crafting).
CREATE OR REPLACE FUNCTION public.points_add_set_points(_uid uuid, _n integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v integer;
BEGIN
  IF _n <= 0 THEN RETURN 0; END IF;
  INSERT INTO card_settings (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  UPDATE card_settings SET set_points = set_points + _n WHERE user_id = _uid RETURNING set_points INTO v;
  RETURN COALESCE(v, 0);
END $function$;
REVOKE ALL ON FUNCTION public.points_add_set_points(uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_add_set_points(uuid, integer) TO service_role;

-- Level-only taunts (never sold).
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort, rarity, active) VALUES
  ('taunt_lv_levelup','Taunt: Leveling Up','BB Level 5 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level":5,"emoji":"📈","line":"Leveling up. You''re not."}',905,'rare',false),
  ('taunt_lv_ten','Taunt: Double Digits','BB Level 10 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level":10,"emoji":"🔟","line":"Double-digit level. Single-digit points."}',910,'epic',false),
  ('taunt_lv_allstar','Taunt: All-Star','BB Level 20 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level":20,"emoji":"⭐","line":"All-Star talking. Take notes."}',920,'legendary',false),
  ('taunt_lv_hof','Taunt: Hall of Famer','BB Level 30 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level":30,"emoji":"🏛️","line":"Hall of Famer. Look it up."}',930,'legendary',false)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, kind = EXCLUDED.kind, payload = EXCLUDED.payload,
  sort = EXCLUDED.sort, rarity = EXCLUDED.rarity, active = false, cost = 0;

NOTIFY pgrst, 'reload schema';
