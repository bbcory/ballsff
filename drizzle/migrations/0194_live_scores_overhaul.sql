/* Live Scores overhaul for soccer, UFC, NASCAR, F1, golf and tennis. Idempotent.

   1. event_snapshots: one stored copy per provider read (event boards, event
      details, standings, fighter profiles). Every server instance reads the
      stored copy first and only one claims the upstream refresh, so viewer
      count never multiplies provider load. Finished events keep their final
      copy, which doubles as results history.
   2. sport_games.events / home_form / away_form: soccer goal scorers, cards
      and recent form straight off the scoreboard feed.
   3. refresh-events: a once-a-minute job that keeps event boards (and live
      event details) fresh with nobody watching, so live badges and alerts
      don't wait for a viewer. */

CREATE TABLE IF NOT EXISTS public.event_snapshots (
  key text PRIMARY KEY,
  sport text NOT NULL,
  kind text NOT NULL,
  competition text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT '',
  live_count integer NOT NULL DEFAULT 0,
  rows integer NOT NULL DEFAULT 0,
  payload jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  ok_at timestamptz
);
CREATE INDEX IF NOT EXISTS event_snapshots_live_idx ON public.event_snapshots (kind, live_count) WHERE live_count > 0;
CREATE INDEX IF NOT EXISTS event_snapshots_sport_kind_idx ON public.event_snapshots (sport, kind, fetched_at DESC);
ALTER TABLE public.event_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_snapshots FROM anon, authenticated;
GRANT SELECT ON public.event_snapshots TO anon, authenticated;
GRANT ALL ON public.event_snapshots TO service_role;
DROP POLICY IF EXISTS "Event snapshots are public" ON public.event_snapshots;
CREATE POLICY "Event snapshots are public" ON public.event_snapshots FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.sport_games ADD COLUMN IF NOT EXISTS events jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.sport_games ADD COLUMN IF NOT EXISTS home_form text NOT NULL DEFAULT '';
ALTER TABLE public.sport_games ADD COLUMN IF NOT EXISTS away_form text NOT NULL DEFAULT '';

SELECT cron.unschedule('refresh-events') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-events');
SELECT cron.schedule('refresh-events', '* * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-events',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);
