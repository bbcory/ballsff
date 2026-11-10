-- Featured league follows ESPN every 10 minutes: trades (graded), pickups/drops, changed lineups.
SELECT cron.unschedule('espn-sweep') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'espn-sweep');
SELECT cron.schedule('espn-sweep', '3,13,23,33,43,53 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/espn-sweep',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);
