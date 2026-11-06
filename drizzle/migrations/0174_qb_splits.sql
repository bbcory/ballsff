-- QB splits: NFL offensive game lines (QB/RB/WR/TE) for the current season and the
-- four before it, from nflverse weekly player stats. One row per player per game,
-- matched by gsis id → ESPN id. Read on the server to show how a player produced
-- with each quarterback; written only by the refresh-qb-splits job.

CREATE TABLE IF NOT EXISTS public.nfl_game_lines (
  game_id text NOT NULL,
  gsis_id text NOT NULL,
  season integer NOT NULL,
  week integer NOT NULL,
  postseason boolean NOT NULL DEFAULT false,
  team text NOT NULL,
  opponent text NOT NULL DEFAULT '',
  team_game text NOT NULL,
  espn_id text,
  name text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, gsis_id)
);
CREATE INDEX IF NOT EXISTS nfl_game_lines_espn_idx ON public.nfl_game_lines (espn_id, season);
CREATE INDEX IF NOT EXISTS nfl_game_lines_gsis_idx ON public.nfl_game_lines (gsis_id, season);
CREATE INDEX IF NOT EXISTS nfl_game_lines_team_game_idx ON public.nfl_game_lines (team_game);
CREATE INDEX IF NOT EXISTS nfl_game_lines_season_idx ON public.nfl_game_lines (season);

GRANT SELECT ON public.nfl_game_lines TO authenticated;
GRANT ALL ON public.nfl_game_lines TO service_role;
ALTER TABLE public.nfl_game_lines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Signed-in users read NFL game lines" ON public.nfl_game_lines;
CREATE POLICY "Signed-in users read NFL game lines" ON public.nfl_game_lines FOR SELECT TO authenticated USING (true);

-- Hourly at :23. The job does nothing unless a past season is still missing
-- (backfills one per run) or the current season is over 20 hours old, so after
-- the first few runs it pulls one ~8 MB file a day.
SELECT cron.unschedule('refresh-qb-splits') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-qb-splits');
SELECT cron.schedule('refresh-qb-splits', '23 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-qb-splits',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);
