-- Batch 5 / R2: every 5 minutes, push the site admin when a scheduled job fails or stops,
-- or live scores stop updating during games.
SELECT cron.unschedule('health-alerts') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'health-alerts');
SELECT cron.schedule('health-alerts', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/health-alerts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);
