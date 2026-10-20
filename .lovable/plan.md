# Fantasy football week switches over Tuesday at midnight Eastern

## What's wrong today
The app already has its own clock that says a new week starts Tuesday at 12:00 AM Eastern. But Lab, player values, rank assist and the draft board skip that clock. They read the week from an outside feed (Sleeper), which doesn't flip until Wednesday. So right now (Tuesday) the app's clock says Week 7, while Lab and the values are still on Week 6. Rankings also wait for a separate 7 AM job.

## What changes
1. **One week for all of fantasy football.** Every feature uses the app's Tuesday-midnight clock: Lab, Fantasy HQ, projections, breakouts, rest-of-season ranks, trade values, matchup grades, Start/Sit, playoff schedules and the draft board. The outside feed can only move the week forward, never hold it back.
2. **Midnight switchover.** Right after 12:00 AM ET Tuesday, a switchover run does everything a new week needs, in this order:
   - Make sure Monday night's final stats are saved.
   - Pull next week's outside projections and rebuild our projections.
   - Recompute usage trends, matchup grades, breakouts, rest-of-season values and ranks, and auto-ranked boards.
   - Clear the saved Lab and Fantasy HQ boards, so the next person to open them sees the new week.
3. **Late Monday games.** If a Monday game is still going at midnight (overtime, a late second game), the run waits. It tries again every 10 minutes and switches over as soon as the last Monday game is final. Screens keep showing last week until then, so a week never shows half-finished.
4. **6 AM touch-up.** A second quiet pass around 6 AM ET re-runs values and ranks with any stat corrections and fresh outside projections. It doesn't change the week.
5. **Waivers stay exactly as they are.** Other sports keep their own schedules.
6. **Admin visibility.** Site Admin shows when the week last switched over, whether the 6 AM touch-up ran, and anything that failed, so you can check it each Tuesday.

## Technical details
- `src/lib/season-week.ts` becomes the only week source for NFL fantasy. Add `fantasyWeek()`: the app clock, held on the previous week until every game in that week is final (from `nfl_games`), and bumped up if the feed is ahead.
- Swap the direct `nfl_state` week reads in `lab.server.ts`, `player-value.server.ts`, `rank-assist.server.ts` and `draft-board.server.ts` (plus any others found while building) to `currentWeek()`/`fantasyWeek()`. Keep the cache times, but key the caches by week so they can't serve the old week after midnight.
- New hook `api/public/hooks/nfl-week-rollover.ts`, using the existing `requireJobToken` + `runJob` + lease pattern. It runs Tuesdays every 10 minutes from 04:00 to 07:00 UTC (this covers both daylight and standard time). It does nothing if the new week has already switched, or if Monday games aren't final yet. It records its result in the job log.
- Move the `weekly-player-rankings` cron into the rollover run. Reschedule it as the 6 AM ET touch-up (10:00 and 11:00 UTC Tuesday, guarded so it runs only once per week).
- No database table changes expected; the switchover marker uses the existing job log and lease records.
- Tests: a week boundary just before and after midnight ET in both daylight and standard time; the week is held while a Monday game is live; and the week never goes backwards if the feed is ahead.
