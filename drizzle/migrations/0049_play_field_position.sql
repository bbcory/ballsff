ALTER TABLE public.game_plays
  ADD COLUMN IF NOT EXISTS down_distance text,
  ADD COLUMN IF NOT EXISTS yard_line text,
  ADD COLUMN IF NOT EXISTS start_pct real,
  ADD COLUMN IF NOT EXISTS end_pct real,
  ADD COLUMN IF NOT EXISTS coord_x real,
  ADD COLUMN IF NOT EXISTS coord_y real;