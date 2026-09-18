ALTER TABLE public.game_plays
  ADD COLUMN IF NOT EXISTS shooting_play boolean,
  ADD COLUMN IF NOT EXISTS shot_made boolean,
  ADD COLUMN IF NOT EXISTS shot_distance real,
  ADD COLUMN IF NOT EXISTS score_value smallint,
  ADD COLUMN IF NOT EXISTS assist_name text;