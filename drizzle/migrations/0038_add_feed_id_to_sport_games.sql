ALTER TABLE public.sport_games ADD COLUMN IF NOT EXISTS feed_id text;
CREATE INDEX IF NOT EXISTS sport_games_feed_id_idx ON public.sport_games (sport, feed_id);