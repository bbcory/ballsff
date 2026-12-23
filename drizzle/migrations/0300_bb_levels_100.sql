-- BB Levels to 100, streak savers, weekly quests, milestones and the weekly board (Dec 22, 2026). Idempotent.

ALTER TABLE public.points_progress ADD COLUMN IF NOT EXISTS streak_savers integer NOT NULL DEFAULT 0;

-- Quests and milestones pay once each, even when two requests race (the older rewards have predict_ledger_once_idx).
CREATE UNIQUE INDEX IF NOT EXISTS predict_ledger_goals_once_idx
  ON public.predict_ledger (user_id, ref_type, ref_id)
  WHERE ref_type IN ('points_quest', 'points_quests', 'points_milestone');

-- Add or use streak savers without lost updates. Holds at most 5. Returns the new count, or -1 if there weren't enough.
CREATE OR REPLACE FUNCTION public.points_savers(_uid uuid, _delta integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  INSERT INTO points_progress (user_id) VALUES (_uid) ON CONFLICT (user_id) DO NOTHING;
  UPDATE points_progress SET streak_savers = LEAST(5, streak_savers + _delta), updated_at = now()
    WHERE user_id = _uid AND streak_savers + _delta >= 0
    RETURNING streak_savers INTO n;
  RETURN COALESCE(n, -1);
END $function$;
REVOKE ALL ON FUNCTION public.points_savers(uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_savers(uuid, integer) TO service_role;

-- Everything the quests and milestones are checked against, counted in one go from real records.
CREATE OR REPLACE FUNCTION public.points_counts(_uid uuid, _week date, _since timestamptz)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH l AS (SELECT amount, reason, ref_type, ref_id, created_at FROM predict_ledger WHERE user_id = _uid AND amount > 0)
  SELECT jsonb_build_object(
    'earned', COALESCE((SELECT sum(amount) FROM l WHERE COALESCE(ref_type, '') NOT IN ('points_level', 'admin_adjust')), 0),
    'gifted', COALESCE((SELECT sum(amount) FROM l WHERE ref_type = 'admin_adjust'), 0),
    'checkins', (SELECT count(*) FROM l WHERE ref_type = 'points_daily'),
    'challenges', (SELECT count(*) FROM l WHERE ref_type = 'points_challenge'),
    'wins', (SELECT count(*) FROM l WHERE ref_type = 'fantasy_win'),
    'trades', (SELECT count(*) FROM l WHERE ref_type = 'fantasy_trade'),
    'titles', (SELECT count(*) FROM l WHERE reason = 'fantasy_title'),
    'live', (SELECT count(*) FROM l WHERE ref_type = 'live_watch'),
    'picks', (SELECT count(*) FROM l WHERE ref_type = 'live_pick'),
    'stubs', (SELECT count(*) FROM l WHERE ref_type = 'stub' AND reason = 'stub_log'),
    'packs', (SELECT count(*) FROM pack_opens WHERE user_id = _uid),
    'games', (SELECT count(*) FROM games_runs WHERE user_id = _uid AND status = 'done'),
    'paid', COALESCE((SELECT jsonb_agg(ref_type || ':' || ref_id) FROM l WHERE ref_type = 'points_milestone' OR (ref_type IN ('points_quest', 'points_quests') AND ref_id LIKE _week::text || '%')), '[]'::jsonb),
    'week', jsonb_build_object(
      'earned', COALESCE((SELECT sum(amount) FROM l WHERE created_at >= _since AND COALESCE(ref_type, '') NOT IN ('points_level', 'admin_adjust', 'points_milestone', 'points_quest', 'points_quests')), 0),
      'checkins', (SELECT count(*) FROM l WHERE ref_type = 'points_daily' AND ref_id >= _week::text),
      'challenges', (SELECT count(*) FROM l WHERE ref_type = 'points_challenge' AND ref_id >= _week::text),
      'live', (SELECT count(*) FROM l WHERE ref_type = 'live_watch' AND ref_id >= _week::text),
      'picks', (SELECT count(*) FROM l WHERE ref_type = 'live_pick' AND created_at >= _since),
      'packs', (SELECT count(*) FROM pack_opens WHERE user_id = _uid AND created_at >= _since),
      'games', (SELECT count(*) FROM games_runs WHERE user_id = _uid AND status = 'done' AND finished_at >= _since),
      'dailies', (SELECT count(*) FROM games_runs WHERE user_id = _uid AND status = 'done' AND mode = 'daily' AND day >= _week)
    ));
$function$;
REVOKE ALL ON FUNCTION public.points_counts(uuid, date, timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_counts(uuid, date, timestamptz) TO service_role;

-- Points earned from playing since a moment (no level rewards, no gifts), most first.
CREATE OR REPLACE FUNCTION public.points_board(_since timestamptz)
 RETURNS TABLE (user_id uuid, earned bigint, week bigint)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT l.user_id,
    sum(l.amount) FILTER (WHERE COALESCE(l.ref_type, '') NOT IN ('points_level', 'admin_adjust'))
      + LEAST(COALESCE(sum(l.amount) FILTER (WHERE l.ref_type = 'admin_adjust'), 0), 46850),
    COALESCE(sum(l.amount) FILTER (WHERE COALESCE(l.ref_type, '') NOT IN ('points_level', 'admin_adjust') AND l.created_at >= _since), 0)
  FROM predict_ledger l WHERE l.amount > 0
  GROUP BY 1 HAVING sum(l.amount) FILTER (WHERE COALESCE(l.ref_type, '') NOT IN ('points_level', 'admin_adjust')) > 0
  ORDER BY 3 DESC, 2 DESC LIMIT 500;
$function$;
REVOKE ALL ON FUNCTION public.points_board(timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.points_board(timestamptz) TO service_role;

-- Level-only items for 31-100: never sold (active = false), given on reaching the level.
INSERT INTO public.shop_items (id, name, blurb, kind, cost, limit_scope, limit_count, duration, season_key, payload, sort, rarity, active) VALUES
  ('name_lv_hof','Marble Name','BB Level 33 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 33}',983,'legendary',false),
  ('banner_lv_vault','The Vault','BB Level 35 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 35}',985,'legendary',false),
  ('bubble_lv_marble','Marble Bubble','BB Level 37 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level": 37}',987,'legendary',false),
  ('frame_lv_icon','Icon Ring','BB Level 40 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 40}',990,'legendary',false),
  ('title_lv_icon','Title: Icon','BB Level 40 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 40}',990,'legendary',false),
  ('taunt_lv_icon','Taunt: Icon','BB Level 40 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level": 40, "emoji": "🗿", "line": "I''m on the poster."}',990,'legendary',false),
  ('banner_lv_icon','Icon Spotlight','BB Level 44 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 44}',994,'legendary',false),
  ('name_lv_icon','Ember Name','BB Level 47 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 47}',997,'legendary',false),
  ('frame_lv_immortal','Immortal Ring','BB Level 50 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 50}',1000,'legendary',false),
  ('title_lv_immortal','Title: Immortal','BB Level 50 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 50}',1000,'legendary',false),
  ('taunt_lv_immortal','Taunt: Halfway','BB Level 50 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level": 50, "emoji": "♾️", "line": "Level 50. Still warming up."}',1000,'legendary',false),
  ('banner_lv_immortal','Immortal Dawn','BB Level 55 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 55}',1005,'legendary',false),
  ('bubble_lv_immortal','Dawn Bubble','BB Level 57 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level": 57}',1007,'legendary',false),
  ('frame_lv_titan','Titan Ring','BB Level 60 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 60}',1010,'legendary',false),
  ('title_lv_titan','Title: Titan','BB Level 60 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 60}',1010,'legendary',false),
  ('name_lv_titan','Titanium Name','BB Level 65 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 65}',1015,'legendary',false),
  ('banner_lv_titan','Titan Forge','BB Level 70 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 70}',1020,'legendary',false),
  ('taunt_lv_titan','Taunt: Titan','BB Level 70 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level": 70, "emoji": "🌋", "line": "You brought a roster. I brought a volcano."}',1020,'legendary',false),
  ('frame_lv_mythic','Mythic Ring','BB Level 75 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 75}',1025,'legendary',false),
  ('title_lv_mythic','Title: Mythic','BB Level 75 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 75}',1025,'legendary',false),
  ('bubble_lv_mythic','Mythic Bubble','BB Level 77 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level": 77}',1027,'legendary',false),
  ('name_lv_mythic','Mythic Name','BB Level 80 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 80}',1030,'legendary',false),
  ('banner_lv_mythic','Mythic Tide','BB Level 85 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 85}',1035,'legendary',false),
  ('frame_lv_eternal','Eternal Ring','BB Level 90 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 90}',1040,'legendary',false),
  ('title_lv_eternal','Title: Eternal','BB Level 90 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 90}',1040,'legendary',false),
  ('bubble_lv_eternal','Eternal Bubble','BB Level 95 reward. Can''t be bought.','bubble',0,'user',1,'permanent','always','{"level": 95}',1045,'legendary',false),
  ('frame_lv_goat','GOAT Ring','BB Level 100 reward. Can''t be bought.','frame',0,'user',1,'permanent','always','{"level": 100}',1050,'legendary',false),
  ('title_lv_goat','Title: The GOAT','BB Level 100 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 100}',1050,'legendary',false),
  ('name_lv_goat','GOAT Name','BB Level 100 reward. Can''t be bought.','title',0,'user',1,'permanent','always','{"level": 100}',1050,'legendary',false),
  ('banner_lv_goat','GOAT Banner','BB Level 100 reward. Can''t be bought.','banner',0,'user',1,'permanent','always','{"level": 100}',1050,'legendary',false),
  ('taunt_lv_goat','Taunt: The GOAT','BB Level 100 reward. Can''t be bought.','taunt',0,'user',1,'permanent','always','{"level": 100, "emoji": "🐐", "line": "Level 100. There is no 101."}',1050,'legendary',false)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, blurb = EXCLUDED.blurb, kind = EXCLUDED.kind, payload = EXCLUDED.payload,
  sort = EXCLUDED.sort, rarity = EXCLUDED.rarity, active = false, cost = 0;
