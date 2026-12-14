-- BB Sports scheduled jobs, as they ran on Lovable Cloud on Dec 14, 2026 (from Lovable's own report).
-- The database export does not carry these (the cron schema is protected), so they are re-created here.
-- __BASE__ is replaced with the address the jobs should call. Run through the "Move: database task" GitHub job;
-- never by hand against the live database. set = "all" or "night" (the game-night test set: scores and
-- fantasy points only; nothing that posts to Discord or X, sends pushes, spends AI credit or rolls the week).

-- [all] cleanup-nightly
select cron.schedule('cleanup-nightly', '17 9 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/cleanup-nightly', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [all] content-plan
select cron.schedule('content-plan', '11,41 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/content-plan', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [all] discord-auto
select cron.schedule('discord-auto', '* * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/discord-auto', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] draft-clock
select cron.schedule('draft-clock', '* * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/draft-clock', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] error-digest
select cron.schedule('error-digest', '13 13 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/error-digest', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 60000);$job$);
-- [all] espn-sweep
select cron.schedule('espn-sweep', '3,13,23,33,43,53 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/espn-sweep', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [all] gameday-injuries-late
select cron.schedule('gameday-injuries-late', '* 0-4 * * 1,2,5', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-news', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] gameday-injuries-prime
select cron.schedule('gameday-injuries-prime', '* 21-23 * * 1,4', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-news', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] gameday-injuries-sun
select cron.schedule('gameday-injuries-sun', '* 15-23 * * 0', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-news', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] health-alerts
select cron.schedule('health-alerts', '*/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/health-alerts', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] lab-alerts
select cron.schedule('lab-alerts', '7,27,47 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/lab-alerts', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [all] league-weekly
select cron.schedule('league-weekly', '*/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/league-weekly', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [night] moment-watch
select cron.schedule('moment-watch', '3,13,23,33,43,53 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/moment-watch', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 60000);$job$);
-- [all] nfl-week-rollover
select cron.schedule('nfl-week-rollover', '*/10 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/nfl-week-rollover', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{"mode":"rollover"}'::jsonb, timeout_milliseconds := 300000);$job$);
-- [all] nfl-week-touchup
select cron.schedule('nfl-week-touchup', '20 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/nfl-week-rollover', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{"mode":"touchup"}'::jsonb, timeout_milliseconds := 300000);$job$);
-- [all] process-waivers
select cron.schedule('process-waivers', '*/15 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/process-waivers', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [all] projection-watch
select cron.schedule('projection-watch', '7,37 * * * 0,1,3,4,5,6', $job$select net.http_post(url := '__BASE__/api/public/hooks/projection-watch', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [night] purge-job-logs
select cron.schedule('purge-job-logs', '17 4 * * *', $job$delete from cron.job_run_details where end_time < now() - interval '3 days';$job$);
-- [all] rebuild-projections-daily
select cron.schedule('rebuild-projections-daily', '30 11 * * *', $job$select net.http_post(url:='__BASE__/api/public/hooks/rebuild-projections', headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body:='{}'::jsonb, timeout_milliseconds:=280000);$job$);
-- [all] record-watch
select cron.schedule('record-watch', '*/10 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/record-watch', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [night] refresh-events
select cron.schedule('refresh-events', '* * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-events', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [night] refresh-fantasy-live
select cron.schedule('refresh-fantasy-live', '*/2 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-live', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 30000);$job$);
-- [night] refresh-grading
select cron.schedule('refresh-grading', '2-57/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-grading', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-hoops-intel
select cron.schedule('refresh-hoops-intel', '7,27,47 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-hoops-intel', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [all] refresh-live-alerts
select cron.schedule('refresh-live-alerts', '1-58/3 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-alerts', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 30000);$job$);
-- [night] refresh-live-scores
select cron.schedule('refresh-live-scores', '* * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-scores', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 30000);$job$);
-- [all] refresh-mlb-fantasy
select cron.schedule('refresh-mlb-fantasy', '3-59/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-daily-sport?sport=mlb', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-mlb-players
select cron.schedule('refresh-mlb-players', '35 9 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-daily-sport?sport=mlb&players=1', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [night] refresh-nba-fantasy
select cron.schedule('refresh-nba-fantasy', '*/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-nba', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-nba-players
select cron.schedule('refresh-nba-players', '15 9 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-nba?players=1', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-ncaaf-fantasy
select cron.schedule('refresh-ncaaf-fantasy', '20 * * * 4,5,6,0', $job$select net.http_post(url:='__BASE__/api/public/hooks/refresh-daily-sport?sport=ncaaf', headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body:='{}'::jsonb, timeout_milliseconds:=55000);$job$);
-- [all] refresh-ncaaf-players
select cron.schedule('refresh-ncaaf-players', '45 9 * * 1', $job$select net.http_post(url:='__BASE__/api/public/hooks/refresh-daily-sport?sport=ncaaf&players=1', headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body:='{}'::jsonb, timeout_milliseconds:=55000);$job$);
-- [all] refresh-news-all-week
select cron.schedule('refresh-news-all-week', '* * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-news', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 58000);$job$);
-- [night] refresh-nhl-fantasy
select cron.schedule('refresh-nhl-fantasy', '1-59/5 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-daily-sport?sport=nhl', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-nhl-players
select cron.schedule('refresh-nhl-players', '25 9 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-daily-sport?sport=nhl&players=1', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-pff-ncaa
select cron.schedule('refresh-pff-ncaa', '24 10 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-pff?league=ncaa&weeks=3', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 290000);$job$);
-- [all] refresh-pff-nfl
select cron.schedule('refresh-pff-nfl', '*/10 11-12 * * 2,3', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-pff?league=nfl&weeks=2', headers := jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body := '{}'::jsonb, timeout_milliseconds := 290000);$job$);
-- [all] refresh-prospects
select cron.schedule('refresh-prospects', '6,16,26,36,46,56 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-prospects', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 110000);$job$);
-- [all] refresh-qb-splits
select cron.schedule('refresh-qb-splits', '*/10 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-qb-splits', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [all] refresh-reminders
select cron.schedule('refresh-reminders', '7-52/15 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-reminders', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-standings
select cron.schedule('refresh-standings', '5 5 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-standings', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] refresh-ufc-rankings
select cron.schedule('refresh-ufc-rankings', '15 */4 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/refresh-ufc-rankings', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
-- [all] social-publish
select cron.schedule('social-publish', '*/2 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/social-publish', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 60000);$job$);
-- [all] value-board-warm
select cron.schedule('value-board-warm', '17 */2 * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/value-board-warm', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [all] waiver-digest
select cron.schedule('waiver-digest', '41 0,1 * * 3', $job$select net.http_post(url := '__BASE__/api/public/hooks/waiver-digest', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 115000);$job$);
-- [all] weekly-player-rankings
select cron.schedule('weekly-player-rankings', '5 10,11 * * 2', $job$select net.http_post(url:='__BASE__/api/public/hooks/nfl-week-rollover', headers:=jsonb_build_object('Content-Type','application/json','x-job-token',(select value from public.job_config where key='job_token')), body:='{"mode":"touchup"}'::jsonb) as request_id;$job$);
-- [night] win-history-tick
select cron.schedule('win-history-tick', '*/10 * * * *', $job$select net.http_post(url := '__BASE__/api/public/hooks/win-history-tick', headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-token', (select value from public.job_config where key = 'job_token')), body := '{}'::jsonb, timeout_milliseconds := 55000);$job$);
