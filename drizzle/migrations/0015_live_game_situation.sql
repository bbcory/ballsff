ALTER TABLE public.nfl_games ADD COLUMN IF NOT EXISTS is_red_zone boolean NOT NULL DEFAULT false;
ALTER TABLE public.nfl_games ADD COLUMN IF NOT EXISTS down_distance text NOT NULL DEFAULT '';
ALTER TABLE public.nfl_games ADD COLUMN IF NOT EXISTS possession_text text NOT NULL DEFAULT '';
ALTER TABLE public.nfl_games ADD COLUMN IF NOT EXISTS short_detail text NOT NULL DEFAULT '';