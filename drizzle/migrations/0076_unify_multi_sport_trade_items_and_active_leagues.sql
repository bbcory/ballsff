ALTER TABLE public.league_trade_items
  ADD COLUMN IF NOT EXISTS player_key text,
  ADD COLUMN IF NOT EXISTS pick_key uuid,
  ADD COLUMN IF NOT EXISTS asset_sport text NOT NULL DEFAULT 'nfl';

UPDATE public.league_trade_items
SET player_key = player_id::text
WHERE player_key IS NULL AND player_id IS NOT NULL;

UPDATE public.league_trade_items
SET pick_key = pick_id
WHERE pick_key IS NULL AND pick_id IS NOT NULL;

ALTER TABLE public.league_trade_items
  ADD CONSTRAINT league_trade_items_asset_sport_check
  CHECK (asset_sport IN ('nfl', 'nba', 'mlb', 'ncaaf', 'nhl')) NOT VALID;

CREATE INDEX IF NOT EXISTS league_trade_items_player_key_idx
  ON public.league_trade_items (league_id, player_key);

CREATE INDEX IF NOT EXISTS league_trade_items_pick_key_idx
  ON public.league_trade_items (league_id, pick_key);

COMMENT ON COLUMN public.league_trade_items.player_id IS 'DEPRECATED: NFL compatibility column; use player_key for shared multi-sport trade assets.';
COMMENT ON COLUMN public.league_trade_items.pick_id IS 'DEPRECATED: NFL compatibility column; use pick_key plus asset_sport for shared multi-sport draft picks.';

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS last_active_nfl_league_id uuid REFERENCES public.leagues(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_active_nba_league_id uuid REFERENCES public.leagues(id) ON DELETE SET NULL;

UPDATE public.user_preferences p
SET last_active_nfl_league_id = p.last_active_league_id
FROM public.leagues l
WHERE p.last_active_league_id = l.id
  AND l.sport = 'nfl'
  AND p.last_active_nfl_league_id IS NULL;

UPDATE public.user_preferences p
SET last_active_nba_league_id = p.last_active_league_id
FROM public.leagues l
WHERE p.last_active_league_id = l.id
  AND l.sport = 'nba'
  AND p.last_active_nba_league_id IS NULL;

CREATE INDEX IF NOT EXISTS user_preferences_last_active_nfl_idx
  ON public.user_preferences (last_active_nfl_league_id);

CREATE INDEX IF NOT EXISTS user_preferences_last_active_nba_idx
  ON public.user_preferences (last_active_nba_league_id);