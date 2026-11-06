-- Automation: graded Lab prediction calls, app error capture, and four background jobs.

-- 1) Saved Breakout / Buy low / Sell high calls, graded later against real scoring.
CREATE TABLE IF NOT EXISTS public.forecast_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season integer NOT NULL,
  week integer NOT NULL,
  call text NOT NULL CHECK (call IN ('breakout', 'buy_low', 'sell_high')),
  depth text NOT NULL DEFAULT 'starter',
  player_id text NOT NULL,
  name text NOT NULL,
  pos text NOT NULL,
  team text,
  rating numeric NOT NULL DEFAULT 0,
  confidence numeric NOT NULL DEFAULT 0,
  rate_at_call numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season, week, call, player_id)
);
CREATE INDEX IF NOT EXISTS forecast_calls_season_week ON public.forecast_calls (season, week);

ALTER TABLE public.forecast_calls ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Signed-in users read forecast calls" ON public.forecast_calls;
CREATE POLICY "Signed-in users read forecast calls" ON public.forecast_calls
  FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.forecast_calls FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.forecast_calls FROM authenticated;
GRANT SELECT ON public.forecast_calls TO authenticated;
GRANT ALL ON public.forecast_calls TO service_role;

-- 2) Browser errors, grouped per day by message + screen. Written only by the server.
CREATE TABLE IF NOT EXISTS public.client_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  fingerprint text NOT NULL,
  message text NOT NULL,
  stack text,
  route text NOT NULL DEFAULT '',
  user_agent text,
  count integer NOT NULL DEFAULT 1,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day, fingerprint)
);
CREATE INDEX IF NOT EXISTS client_errors_last_seen ON public.client_errors (last_seen DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read client errors" ON public.client_errors;
CREATE POLICY "Admins read client errors" ON public.client_errors
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.client_errors FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.client_errors FROM authenticated;
GRANT SELECT ON public.client_errors TO authenticated;
GRANT ALL ON public.client_errors TO service_role;

-- Count a repeat, or add a new kind (at most 500 new kinds a day so it can't be flooded).
CREATE OR REPLACE FUNCTION public.record_client_error(
  p_day date, p_fingerprint text, p_message text, p_stack text, p_route text, p_user_agent text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.client_errors
     SET count = count + 1, last_seen = now()
   WHERE day = p_day AND fingerprint = p_fingerprint;
  IF FOUND THEN RETURN; END IF;
  IF (SELECT count(*) FROM public.client_errors WHERE day = p_day) >= 500 THEN RETURN; END IF;
  INSERT INTO public.client_errors (day, fingerprint, message, stack, route, user_agent)
  VALUES (p_day, p_fingerprint, left(p_message, 300), left(p_stack, 2000), left(p_route, 200), left(p_user_agent, 200))
  ON CONFLICT (day, fingerprint) DO UPDATE SET count = public.client_errors.count + 1, last_seen = now();
END;
$$;
REVOKE ALL ON FUNCTION public.record_client_error(date, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_client_error(date, text, text, text, text, text) TO service_role;

-- 3) Schedules (times are UTC).
-- Trade value boards: every 2 hours, rebuild any league board older than 3 hours.
SELECT cron.unschedule('value-board-warm') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'value-board-warm');
SELECT cron.schedule('value-board-warm', '17 */2 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/value-board-warm',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);

-- Projection drops: every 30 minutes Wednesday (UTC; Tuesday evening ET) through Monday.
SELECT cron.unschedule('projection-watch') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'projection-watch');
SELECT cron.schedule('projection-watch', '7,37 * * * 0,1,3,4,5,6', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/projection-watch',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);

-- Waiver picks: Tuesday evening ET (Wednesday 00:41 and 01:41 UTC); the second run finishes any leagues left over.
SELECT cron.unschedule('waiver-digest') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'waiver-digest');
SELECT cron.schedule('waiver-digest', '41 0,1 * * 3', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/waiver-digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);

-- App errors: daily summary to the site admin around 8 AM ET.
SELECT cron.unschedule('error-digest') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'error-digest');
SELECT cron.schedule('error-digest', '13 13 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/error-digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
