# Make the live feed closer to real time

Today the board lands roughly 20-30 seconds behind real life. That delay is the sum of three waits stacked on top of each other:

1. The sports data source itself is a few seconds behind the broadcast (nothing we can do there).
2. Our collector pulls new data every ~5 seconds, and each pull does all five leagues plus three dates before it saves.
3. Your screen asks for the saved data every 6-8 seconds.

Worst case those add up to ~20s+. The plan below cuts our own two layers down to a couple of seconds so the only delay left is the source's.

## What changes

### 1. Cheaper, faster collector passes
- First pass each minute covers everything (all leagues, yesterday/today/tomorrow) as it does now.
- Every pass after that only re-pulls the leagues and dates that actually have a game in progress. Idle leagues and the neighbouring days are skipped.
- Because each pass is much lighter, the gap between passes drops from 5 seconds to about 2.
- Result: new scores and plays reach our database within a few seconds instead of up to 10.

### 2. The open screen updates the instant data lands
- Score changes and new plays already push straight to the screen the moment they save. The scoreboard push currently triggers a re-fetch round trip; it will apply the new score directly instead, so it paints immediately.
- Polling stays as a safety net but tightens: about 4 seconds on the scoreboard, 3 seconds inside a game.

### 3. Priority refresh for the game you're watching
- When a game page is open, that single game (score plus play-by-play) gets its own quick pull every few seconds, independent of the league-wide collector.
- This is the biggest win for play-by-play, which is the part that feels most behind.

### 4. Guardrails so nothing breaks
- Background tabs stay paused (no polling when the app isn't in front).
- The failed-host cooldown and mirror fallback stay exactly as they are.
- Per-pass time budget stays inside the scheduled job's window, so a slow source can't cause a timeout.
- If a pass takes too long, the next one is skipped rather than piling up.

## Expected result

Roughly 3-8 seconds behind live instead of 20-30, with the remainder being the data source's own lag.

## Technical notes

- `src/routes/api/public/hooks/refresh-scores.ts`: after pass 1, narrow `dates`/`SPORT_KEYS` to leagues reporting `live > 0`; inter-pass wait 5000ms to 2000ms; keep the 42s overall guard and early exit when nothing is live.
- `src/lib/sports-scores.server.ts`: allow `collectLiveSports` to take a per-sport date subset; skip writes when nothing changed (already partly done) to keep passes light.
- `src/lib/live-realtime.ts`: `useScoreboardRealtime` applies the changed row into the cached scoreboard via `setQueryData` instead of `invalidateQueries`.
- `src/lib/sports-scores-queries.ts`: live `refetchInterval` 8000 to 4000 (scoreboard) and 6000 to 3000 (game); idle intervals unchanged.
- `src/routes/live.$gameId.tsx`: while `status === "in"`, call the existing force-refresh path scoped to that one game on a ~4s timer, deduped so a slow call doesn't overlap.
- No schema changes, no new provider, no PWA/service worker.

Note: the scheduled collector runs against the published app, so this only takes effect after the next publish.
