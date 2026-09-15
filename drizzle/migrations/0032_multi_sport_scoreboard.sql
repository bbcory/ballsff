CREATE TABLE public.sport_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sport TEXT NOT NULL,
  external_id TEXT NOT NULL,
  game_date DATE NOT NULL,
  start_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pre',
  status_detail TEXT NOT NULL DEFAULT '',
  period INTEGER NOT NULL DEFAULT 0,
  period_label TEXT NOT NULL DEFAULT '',
  clock TEXT NOT NULL DEFAULT '',
  situation TEXT NOT NULL DEFAULT '',
  possession TEXT NOT NULL DEFAULT '',
  is_red_zone BOOLEAN NOT NULL DEFAULT false,
  home_code TEXT NOT NULL DEFAULT '',
  home_name TEXT NOT NULL DEFAULT '',
  home_logo TEXT NOT NULL DEFAULT '',
  home_color TEXT NOT NULL DEFAULT '',
  home_record TEXT NOT NULL DEFAULT '',
  home_rank INTEGER,
  home_score INTEGER NOT NULL DEFAULT 0,
  away_code TEXT NOT NULL DEFAULT '',
  away_name TEXT NOT NULL DEFAULT '',
  away_logo TEXT NOT NULL DEFAULT '',
  away_color TEXT NOT NULL DEFAULT '',
  away_record TEXT NOT NULL DEFAULT '',
  away_rank INTEGER,
  away_score INTEGER NOT NULL DEFAULT 0,
  spread TEXT NOT NULL DEFAULT '',
  over_under TEXT NOT NULL DEFAULT '',
  broadcast TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (sport, external_id)
);

CREATE INDEX sport_games_sport_date_idx ON public.sport_games (sport, game_date);
CREATE INDEX sport_games_status_idx ON public.sport_games (sport, status);

GRANT SELECT ON public.sport_games TO anon;
GRANT SELECT ON public.sport_games TO authenticated;
GRANT ALL ON public.sport_games TO service_role;

ALTER TABLE public.sport_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cached sport games are public" ON public.sport_games
  FOR SELECT USING (true);

ALTER TABLE public.game_plays ADD COLUMN IF NOT EXISTS period_label TEXT NOT NULL DEFAULT '';

ALTER PUBLICATION supabase_realtime ADD TABLE public.sport_games;
