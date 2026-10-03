CREATE TABLE public.scored_plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL, competition text NOT NULL DEFAULT '', game_id text NOT NULL, sequence bigint NOT NULL,
  game_date date NOT NULL, season integer, athlete_id text NOT NULL, athlete_name text NOT NULL DEFAULT '',
  team_code text NOT NULL DEFAULT '', opponent_code text NOT NULL DEFAULT '', text text NOT NULL DEFAULT '',
  period_label text NOT NULL DEFAULT '', clock text NOT NULL DEFAULT '', home_score integer, away_score integer,
  play_score numeric(3,1) NOT NULL, stakes_label text NOT NULL DEFAULT '', is_postseason boolean NOT NULL DEFAULT false,
  tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, competition, game_id, sequence)
);
CREATE INDEX scored_plays_athlete_idx ON public.scored_plays (sport, athlete_id, play_score DESC);
CREATE INDEX scored_plays_date_idx ON public.scored_plays (game_date, play_score DESC);
GRANT SELECT ON public.scored_plays TO anon, authenticated;
GRANT ALL ON public.scored_plays TO service_role;
ALTER TABLE public.scored_plays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Scored plays are public" ON public.scored_plays FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.signature_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL, competition text NOT NULL DEFAULT '', game_id text NOT NULL, athlete_id text NOT NULL,
  athlete_name text NOT NULL DEFAULT '', team_code text NOT NULL DEFAULT '', opponent_code text NOT NULL DEFAULT '',
  game_date date NOT NULL, season integer, title text NOT NULL, summary text NOT NULL DEFAULT '',
  stat_line text NOT NULL DEFAULT '', moment_score numeric(3,1) NOT NULL, stakes_label text NOT NULL DEFAULT '',
  is_postseason boolean NOT NULL DEFAULT false, tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, competition, game_id, athlete_id)
);
CREATE INDEX signature_games_athlete_idx ON public.signature_games (sport, athlete_id, moment_score DESC);
GRANT SELECT ON public.signature_games TO anon, authenticated;
GRANT ALL ON public.signature_games TO service_role;
ALTER TABLE public.signature_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signature games are public" ON public.signature_games FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.graded_games (
  sport text NOT NULL, competition text NOT NULL DEFAULT '', game_id text NOT NULL,
  play_count integer NOT NULL DEFAULT 0, graded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, competition, game_id)
);
GRANT SELECT ON public.graded_games TO anon, authenticated;
GRANT ALL ON public.graded_games TO service_role;
ALTER TABLE public.graded_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Graded games are public" ON public.graded_games FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.player_moment_backfill (
  sport text NOT NULL, athlete_id text NOT NULL, queue jsonb NOT NULL DEFAULT '[]', total integer NOT NULL DEFAULT 0,
  done integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'pending', lease_until timestamptz,
  listed_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (sport, athlete_id)
);
GRANT SELECT ON public.player_moment_backfill TO anon, authenticated;
GRANT ALL ON public.player_moment_backfill TO service_role;
ALTER TABLE public.player_moment_backfill ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Backfill progress is public" ON public.player_moment_backfill FOR SELECT TO anon, authenticated USING (true);