-- The existing refresh-news cron only runs on game days, but NFL injury
-- designations (practice reports, Friday "Out" tags) land Wednesday to Saturday.
-- This runs the same poll every 2 minutes, every day. The job's lease
-- (runJob "refresh-news") stops it from overlapping the game-day schedule.
SELECT cron.unschedule('refresh-news-all-week') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-news-all-week');
SELECT cron.schedule('refresh-news-all-week', '*/2 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-news',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 58000
  );
$$);
