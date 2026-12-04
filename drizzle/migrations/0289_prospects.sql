-- Rookie Research Center, phase 1: storage. One row per prospect with his saved college
-- stats and game log, a daily rank history, and (football) his college charting season.
-- All three are read only through server functions, so they are service-role only.
CREATE TABLE IF NOT EXISTS public.prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL,
  draft_year integer NOT NULL,
  espn_id text NOT NULL,
  athlete_id text,
  name text NOT NULL,
  position text NOT NULL DEFAULT '',
  school text NOT NULL DEFAULT '',
  board_rank integer,
  on_board boolean NOT NULL DEFAULT true,
  info jsonb NOT NULL DEFAULT '{}'::jsonb,
  bio jsonb NOT NULL DEFAULT '{}'::jsonb,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  game_log jsonb NOT NULL DEFAULT '{}'::jsonb,
  stats_at timestamptz,
  tried_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sport, draft_year, espn_id)
);
CREATE INDEX IF NOT EXISTS prospects_class_idx ON public.prospects (sport, draft_year, board_rank);
CREATE INDEX IF NOT EXISTS prospects_tried_idx ON public.prospects (tried_at NULLS FIRST);
ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospects FROM anon, authenticated;
GRANT ALL ON public.prospects TO service_role;

CREATE TABLE IF NOT EXISTS public.prospect_rank_history (
  prospect_id uuid NOT NULL REFERENCES public.prospects(id) ON DELETE CASCADE,
  day date NOT NULL,
  board_rank integer,
  mock_pick integer,
  mock_team text,
  PRIMARY KEY (prospect_id, day)
);
CREATE INDEX IF NOT EXISTS prospect_rank_history_day_idx ON public.prospect_rank_history (day);
ALTER TABLE public.prospect_rank_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospect_rank_history FROM anon, authenticated;
GRANT ALL ON public.prospect_rank_history TO service_role;

-- College charting season per prospect. Behind the scenes only: never sent to a screen.
CREATE TABLE IF NOT EXISTS public.prospect_pff (
  prospect_id uuid NOT NULL REFERENCES public.prospects(id) ON DELETE CASCADE,
  season integer NOT NULL,
  pff_id bigint NOT NULL,
  matched_by text NOT NULL,
  games integer NOT NULL DEFAULT 0,
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (prospect_id, season)
);
ALTER TABLE public.prospect_pff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospect_pff FROM anon, authenticated;
GRANT ALL ON public.prospect_pff TO service_role;

-- Upkeep every 10 minutes: a few prospects' college pages per run, and once a day the
-- board sync, the rank snapshot and the charting link.
SELECT cron.unschedule('refresh-prospects') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-prospects');
SELECT cron.schedule('refresh-prospects', '6,16,26,36,46,56 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-prospects',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);

-- College charting had the code path but no schedule. Daily, three weeks a run until caught up.
SELECT cron.unschedule('refresh-pff-ncaa') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-pff-ncaa');
SELECT cron.schedule('refresh-pff-ncaa', '24 10 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-pff?league=ncaa&weeks=3',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 290000
  );
$$);
