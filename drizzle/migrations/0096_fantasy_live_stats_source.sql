ALTER TABLE public.nfl_players ADD COLUMN IF NOT EXISTS espn_id text;
CREATE INDEX IF NOT EXISTS nfl_players_espn_id_idx ON public.nfl_players (espn_id);
ALTER TABLE public.player_stats ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'official';