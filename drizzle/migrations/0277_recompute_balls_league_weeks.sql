-- Balls League (ESPN-linked basketball): recompute finished weeks with the fixed
-- daily scoring (a past day's saved lineup counts as it was; no after-the-fact
-- fills; dropped players' games still count for the team that started them).
-- Finished-week totals are rebuilt and saved again the next time standings,
-- playoffs or history are read (hoops.server.ts finishedWeeks). Shared screen
-- copies for the league are cleared so they rebuild from the new totals.
DELETE FROM public.hoops_team_weeks WHERE league_id = '85adefc6-f67a-4fef-98ae-2ee0fe32adba';
DELETE FROM public.fantasy_copies WHERE league_id = '85adefc6-f67a-4fef-98ae-2ee0fe32adba';
