-- Injury news every minute, every day (was every 2 minutes off game days). "Ruled out" and
-- "placed on IR" headlines now set a player's status as soon as they're seen, so a faster poll
-- means faster status changes and faster alerts. runJob's lease keeps runs from overlapping.
SELECT cron.unschedule('refresh-news-all-week') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-news-all-week');
SELECT cron.schedule('refresh-news-all-week', '* * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-news',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 58000
  );
$$);
