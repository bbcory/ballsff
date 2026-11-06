-- Basketball fantasy overhaul.
-- 1. fantasy_players.intel: ESPN fantasy intel per player (true eligible positions are
--    written to `positions`; ownership, ADP, ESPN season projection, last 7/15/30 splits,
--    ESPN player-rater ranks live here). Written only by the refresh-hoops-intel job.
-- 2. hoops_team_weeks: scored copy of each team's finished weeks so standings, playoffs
--    and history don't re-score the whole season on every page open.
-- 3. Cron for the intel job (every 2 hours; ESPN updates injuries/ownership through the day).

ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS intel jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.fantasy_players ADD COLUMN IF NOT EXISTS intel_at timestamptz;

CREATE TABLE IF NOT EXISTS public.hoops_team_weeks (
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams_v2(id) ON DELETE CASCADE,
  week integer NOT NULL,
  points numeric(8,2) NOT NULL DEFAULT 0,
  totals jsonb NOT NULL DEFAULT '{}'::jsonb,
  games integer NOT NULL DEFAULT 0,
  -- Rebuilt when a box score for that week changes after the week closed.
  stamp text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, team_id, week)
);
GRANT SELECT ON public.hoops_team_weeks TO authenticated;
GRANT ALL ON public.hoops_team_weeks TO service_role;
ALTER TABLE public.hoops_team_weeks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "League members read team weeks" ON public.hoops_team_weeks;
CREATE POLICY "League members read team weeks" ON public.hoops_team_weeks FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.league_members m WHERE m.league_id = hoops_team_weeks.league_id AND m.user_id = auth.uid() AND m.status = 'active'));

SELECT cron.unschedule('refresh-hoops-intel') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-hoops-intel');
SELECT cron.schedule('refresh-hoops-intel', '37 */2 * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-hoops-intel',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);
