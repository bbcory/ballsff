-- Basketball extras:
-- 1. League limits: weekly acquisitions cap and weekly games-played cap (null = no limit).
-- 2. hoops_alert_log: one row per sent basketball alert (injury change, late scratch,
--    minutes shift) so the same alert never goes out twice.
-- 3. ESPN fantasy intel every 20 minutes (was 2 hours) so late scratches reach owners
--    before tip. Runs only write rows whose injury or positions changed.

ALTER TABLE public.hoops_leagues ADD COLUMN IF NOT EXISTS max_adds_week integer;
ALTER TABLE public.hoops_leagues ADD COLUMN IF NOT EXISTS max_games_week integer;

CREATE TABLE IF NOT EXISTS public.hoops_alert_log (
  key text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hoops_alert_log TO service_role;
ALTER TABLE public.hoops_alert_log ENABLE ROW LEVEL SECURITY;
-- No client policies: server-only bookkeeping.

SELECT cron.unschedule('refresh-hoops-intel') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-hoops-intel');
SELECT cron.schedule('refresh-hoops-intel', '7,27,47 * * * *', $$
  select net.http_post(
    url := 'https://project--a623f38c-023a-4cbc-ac69-a0069916a8a5.lovable.app/api/public/hooks/refresh-hoops-intel',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 115000
  );
$$);

-- Basketball badges (granted by badges.server.ts from hoops_team_weeks + hoops_matchups).
INSERT INTO public.badge_catalog (slug, name, description, tier, source, icon, goal, hint, sort_order) VALUES
('hb_win','Bucket','Win your first basketball matchup.','common','fantasy','trophy',1,'Win a basketball week',90),
('hb_high','Top Scorer','Post the highest score in your basketball league for a week.','rare','fantasy','flame',1,'Week''s top score',91),
('hb_streak3','Heat Check','Win three basketball matchups in a row.','rare','fantasy','zap',1,'3-week win streak',92),
('hb_1500','Fifteen Hundred','Score 1,500 points in a basketball week.','epic','fantasy','flame',1,'1,500 in a week',93),
('hb_blowout','Blowout','Win a basketball matchup by 400 or more.','epic','fantasy','zap',1,'Win by 400+',94)
ON CONFLICT (slug) DO NOTHING;
