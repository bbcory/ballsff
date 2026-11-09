-- Lab audit (Nov 8, 2026): MyFantasyLeague imports, private ESPN leagues in the
-- Lab, Friend polls / Lab alerts notification switches, and the Lab alerts job.

-- 1. MyFantasyLeague as a Lab league source.
ALTER TABLE public.lab_teams DROP CONSTRAINT IF EXISTS lab_teams_provider_check;
ALTER TABLE public.lab_teams ADD CONSTRAINT lab_teams_provider_check
  CHECK (provider IN ('sleeper', 'espn', 'manual', 'app', 'mfl'));

-- 2. ESPN login cookies for private ESPN leagues added in the Lab. Server-only
--    (service role), same rule as league_espn_credentials; deleted with the league.
CREATE TABLE IF NOT EXISTS public.lab_espn_credentials (
  lab_team_id uuid PRIMARY KEY REFERENCES public.lab_teams(id) ON DELETE CASCADE,
  swid text NOT NULL,
  espn_s2 text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.lab_espn_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lab_espn_credentials FROM anon, authenticated;
GRANT ALL ON public.lab_espn_credentials TO service_role;

-- 3. Notification switches: friend polls had been riding on Direct messages.
ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS friend_polls boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS lab_alerts boolean NOT NULL DEFAULT true;

-- 4. One row per alert sent, so each alert goes out once. Server-only.
CREATE TABLE IF NOT EXISTS public.lab_alert_log (
  user_id uuid NOT NULL,
  alert_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, alert_key)
);
ALTER TABLE public.lab_alert_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lab_alert_log FROM anon, authenticated;
GRANT ALL ON public.lab_alert_log TO service_role;
CREATE INDEX IF NOT EXISTS lab_alert_log_sent_at ON public.lab_alert_log (sent_at);

-- 5. Lab alerts for outside leagues every 20 minutes.
SELECT cron.unschedule('lab-alerts') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'lab-alerts');
SELECT cron.schedule('lab-alerts', '7,27,47 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/lab-alerts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 110000
  );
$$);
