/* Automatic Discord posts. discord_posts records every post the app makes on
   its own, keyed so each one goes out exactly once (a row is claimed before
   sending and removed again if Discord refuses, so it retries next run).
   Service role only. discord-auto runs every minute and posts only what's
   due: Sunday Sweat alerts and recap, Tuesday waivers, Wednesday rankings,
   Thursday start/sit, big pack pulls and new What's New items. Idempotent. */

CREATE TABLE IF NOT EXISTS public.discord_posts (
  key text PRIMARY KEY,
  channel text NOT NULL,
  message_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS discord_posts_channel_idx ON public.discord_posts (channel, created_at DESC);
ALTER TABLE public.discord_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discord_posts FROM anon, authenticated;
GRANT ALL ON public.discord_posts TO service_role;

SELECT cron.unschedule('discord-auto') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'discord-auto');
SELECT cron.schedule('discord-auto', '* * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/discord-auto',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);
