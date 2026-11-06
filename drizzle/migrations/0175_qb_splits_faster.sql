-- QB splits import: check every 10 minutes instead of hourly. Each run loads the
-- current season (when over 20 hours old) and every missing past season that fits
-- in about a minute, so all five seasons are in shortly after publishing. Runs with
-- nothing to do exit after two small reads.
SELECT cron.unschedule('refresh-qb-splits') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-qb-splits');
SELECT cron.schedule('refresh-qb-splits', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-qb-splits',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);
