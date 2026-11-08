-- Injury report + news poll every minute (also runs the 3-hourly Sleeper player sync).
-- Only scheduled if no existing cron job already calls refresh-news.
DO $outer$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE command LIKE '%hooks/refresh-news%') THEN
    PERFORM cron.schedule('refresh-news', '* * * * *', $job$
      select net.http_post(
        url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-news',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
        body := '{}'::jsonb,
        timeout_milliseconds := 58000
      );
    $job$);
  END IF;
END
$outer$;
