-- Content calendar: which sport a post covers and whether it's a fantasy or an app post.
ALTER TABLE public.content_calendar ADD COLUMN IF NOT EXISTS sport text NOT NULL DEFAULT 'nfl';
ALTER TABLE public.content_calendar ADD COLUMN IF NOT EXISTS lane text NOT NULL DEFAULT 'fantasy';

-- Big moments: huge individual nights become ready-to-approve posts. Every 10 minutes.
SELECT cron.unschedule('moment-watch') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'moment-watch');
SELECT cron.schedule('moment-watch', '3,13,23,33,43,53 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/moment-watch',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
