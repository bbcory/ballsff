-- Batch 2: per-league weekly queue + schedules for the draft clock, weekly queue and waivers.

-- One row per league per week per mode ('rollover', 'touchup', 'finalize'). Server-only.
CREATE TABLE IF NOT EXISTS public.league_weekly_jobs (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  season integer NOT NULL,
  week integer NOT NULL,
  mode text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  errors text[] NOT NULL DEFAULT '{}',
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, season, week, mode)
);
CREATE INDEX IF NOT EXISTS league_weekly_jobs_status_idx ON public.league_weekly_jobs (status, season, week);
ALTER TABLE public.league_weekly_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.league_weekly_jobs FROM anon, authenticated;
GRANT ALL ON public.league_weekly_jobs TO service_role;
CREATE POLICY "Site admins read weekly jobs" ON public.league_weekly_jobs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
GRANT SELECT ON public.league_weekly_jobs TO authenticated;

-- Draft clock: autopick expired picks even when nobody has the draft room open.
SELECT cron.unschedule('draft-clock') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'draft-clock');
SELECT cron.schedule('draft-clock', '* * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/draft-clock',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);

-- Per-league weekly work (rollover queue, Friday finalize after stat corrections).
SELECT cron.unschedule('league-weekly') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'league-weekly');
SELECT cron.schedule('league-weekly', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/league-weekly',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);

-- Waivers now work in time-limited chunks, so run every 15 minutes instead of hourly.
SELECT cron.unschedule('process-waivers-hourly') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-waivers-hourly');
SELECT cron.unschedule('process-waivers') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-waivers');
SELECT cron.schedule('process-waivers', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/process-waivers',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);
