-- Record Watch: every 10 minutes (it exits at once when no NFL game is live),
-- alert leagues when an all-time record, personal best or long streak is about to fall.
SELECT cron.unschedule('record-watch') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'record-watch');
SELECT cron.schedule('record-watch', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/record-watch',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);
