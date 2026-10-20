# Speed pass: Lab, Fantasy and HQ

## What I found
The screens themselves aren't the main problem. The database is kept busy by background updates that rewrite the same data again and again, so every screen waits in line behind them.

- **Live plays:** about 208,000 stored plays have been rewritten **36 million times**. Every refresh resaves every play of every game, even plays that haven't changed. This is the single biggest load on the database.
- **Player game scores** (BB Score) were rewritten about 5 million times, **games** about 4 million and **weekly projections** about 5 million — mostly unchanged rows saved again.
- **Weekly player history** (used for matchup grades, Lab and HQ) is read about 130,000 times, at around 50 ms each, because the whole table is read again for every screen.
- **Offseason jobs still run all day:** baseball fantasy refreshes every 5 minutes in October, and its roster-percentage job is crashing from running out of memory.
- **Old job logs** take up 72 MB.
- **Lab and HQ:** like HQ before today's fix, several Lab tools load data one page at a time and rebuild the same values on every visit.
- The database is healthy (memory at 74%, connections low), so a bigger server isn't needed. Cutting the wasted work is the right fix.

## Safe changes (no visible difference, only faster)
1. **Only save plays, scores, games and projections that actually changed.** Same data and same live update rhythm, but roughly 90% fewer writes.
2. **Share each set of weekly history and matchup grades** across visitors for a few minutes instead of re-reading them for every screen. Add the matching database lookup indexes.
3. **Load Lab data in parallel** (the same fix that cut HQ from about 23 s to 7 s), and cache the shared player-value board for a few minutes so Lab tools don't each rebuild it.
4. **Clean up old job logs** automatically after 3 days.
5. **Remove leftovers** that aren't used anywhere (dead code and duplicate helpers). I'll list them before deleting anything that looks user-facing.

## Changes that need your OK (they change what runs)
A. **Pause baseball fantasy refreshes while there are no baseball games**, and resume automatically when games return. The same goes for any sport with no games that day. Nothing you see changes, because there's nothing live to update.
B. **Slow fantasy live refreshes when no football game is on:** every 2 minutes during games, every 15 minutes otherwise.
C. **The HQ and Lab value board refreshes every 5 minutes instead of on every visit.** Numbers may be up to 5 minutes old. The new Update values button still forces an update right away.

I won't remove any feature, screen or data source.

## How I'll check it
- Time the Lab tools, HQ, Fantasy matchup and Players screens before and after, and report the numbers.
- Re-run the database slow list and write counts afterwards.
- Run the full test suite after each step.

## Technical notes
- Diff-before-upsert on `game_plays`, `player_game_scores`, `sport_games`, `player_projections` and `player_projections_app`, comparing a content hash and skipping unchanged rows.
- Memoize `loadWeekRows` and `buildLabBoard`/`loadPlayerValues` per isolate with a short TTL plus inflight dedupe; keep each server call to 6 or fewer concurrent outbound requests.
- Purge `cron.job_run_details` older than 3 days through a scheduled SQL job.
- Sport-aware early exit in the `refresh-*-fantasy` hooks when the sport has no games today (A), and a time-aware skip in `refresh-fantasy-live` (B).
