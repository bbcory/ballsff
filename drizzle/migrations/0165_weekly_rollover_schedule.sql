-- Weekly turnover runs on its own, every week, for every league.
-- NFL: the switchover job checks every 10 minutes and runs exactly once per week, as soon as
-- the app's fantasy week flips (12:00 AM ET Tuesday, held until the week's last game is final).
-- The 6 AM ET touch-up is checked hourly and also runs once per week. Both are idempotent, so
-- these schedules are safe alongside any existing ones.
SELECT cron.unschedule('nfl-week-rollover') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nfl-week-rollover');
SELECT cron.schedule('nfl-week-rollover', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/nfl-week-rollover',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{"mode":"rollover"}'::jsonb,
    timeout_milliseconds := 300000
  );
$$);

SELECT cron.unschedule('nfl-week-touchup') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nfl-week-touchup');
SELECT cron.schedule('nfl-week-touchup', '20 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/nfl-week-rollover',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{"mode":"touchup"}'::jsonb,
    timeout_milliseconds := 300000
  );
$$);
-- Daily-sport leagues (NBA, NHL, MLB, college) are queued by the existing every-5-minutes
-- league-weekly job at 12:00 AM ET the day after each matchup week ends.
