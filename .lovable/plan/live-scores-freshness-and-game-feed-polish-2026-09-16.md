# Live scores freshness and game-feed polish

## Goal
Make live scores visibly update while users are watching, correct MLB date/status behavior, improve play-by-play detail without adding slow requests, add manual refresh controls, and make crowded scoreboards prioritize active games.

## Confirmed problems
- The scheduled score job runs every minute and completes successfully, but the app can still show cached data while reopening or switching screens.
- Realtime updates can invalidate the wrong cache entry when the app automatically chooses a date, so newly written scores do not always reach the visible board.
- The first screen decides “today” in UTC while games are grouped by Eastern date. During US evening hours this can skip the active MLB slate and open tomorrow instead.
- MLB correctly receives inning status such as “Top 6th,” but the shared clock field is `0:00`; baseball should display the inning state instead of a clock.
- The current provider response already includes participants on many plays, but the app discards those athlete IDs and names.
- Finished games are already grouped after live and upcoming games, but favorite sorting can currently move a final game ahead of an active game.

## Implementation

### 1. Make score collection reliably live
- Split the scheduled refresh into short, independent passes rather than one long request that waits between passes.
- Keep the once-per-minute safety job, and let each invocation finish quickly so overlapping jobs cannot hold or delay fresh data.
- Refresh all active sport scoreboards in parallel, then refresh active-game play feeds with bounded concurrency and request timeouts.
- Keep writes idempotent and only publish changed game/play data where practical.
- Preserve database Realtime as the fastest delivery path, with polling as the fallback.
- Fix the visible-board cache key so an update for the server-selected date refreshes the board actually on screen.
- Refetch immediately when the app regains focus or returns from the background, and use faster polling while games are active or near their scheduled start.
- Prevent old cached results from replacing newer score data during sport/date switches.

### 2. Add real manual refresh controls
- Add a compact refresh icon to the main Scores screen and the individual Game Center.
- A tap will force a fresh provider sync for the selected sport/day or game, bypassing normal freshness throttles, then update the visible data.
- Show clear spinning, success, and failure states without blocking navigation.
- Rate-limit repeated taps briefly to avoid accidental request storms.

### 3. Correct dates, statuses, and game ordering
- Use one Eastern-time date helper for game storage, “today” selection, score collection, and date labels.
- When switching sports with no explicit date, open today if that sport has games today; otherwise open its next game day.
- For MLB, display provider inning detail such as `Top 6th`, `Mid 7th`, or `Final`; never display `0:00`.
- Sort each slate in this order:
  1. live games, with favorite-team live games first;
  2. a favorite team’s just-finished game;
  3. upcoming games, with favorites first;
  4. remaining completed games at the end.
- Keep finished games accessible without letting them crowd out active games.

### 4. Improve play-by-play detail without slowing refreshes
- Capture the primary athlete ID/name from the play payload already being downloaded; do not add a second request per play.
- Add nullable athlete fields to stored plays and expose them through the existing game-feed response.
- Show the responsible player’s sport-specific headshot when available, with a fast team/logo fallback when it is not.
- Enrich play rows with clearer play type, inning/quarter/period state, score context, and stronger visual treatment for scoring plays, turnovers, and the newest play.
- Keep image dimensions fixed, lazy-load older headshots, and prioritize text so failed/missing images never delay or break the feed.
- Ensure Realtime handles both newly inserted and updated plays so corrected provider details appear immediately.

### 5. Add the temporary CFB Top 25 filter
- Add an `All games / Top 25` control only for college football scores.
- Filter to games where either team is currently ranked in the stored Top 25 data.
- Do not save the choice; it resets to all games on a new visit, as requested.
- Show an informative empty state if the selected day has no Top 25 matchup.

## Database and safety details
- Add only nullable athlete metadata columns to `game_plays`; preserve existing rows and permissions.
- Keep score and play reads public, with provider writes restricted to server-side collection.
- Keep the current five-sport setup, standings, favorites, predictions, alerts, and fantasy scoring untouched.
- Do not add a PWA, video, betting workflow, or a new external data provider.

## Verification
- Compare several live MLB games against the provider over multiple refresh cycles and confirm score, inning, and play sequence continue moving.
- Verify reopening the native app and returning from the background immediately pulls current scores.
- Test the Eastern/UTC evening boundary so MLB opens today rather than tomorrow.
- Confirm no baseball `0:00` appears on score cards, Game Center, or play rows.
- Verify manual refresh on both the scoreboard and Game Center, including loading/error states.
- Verify live/upcoming/final ordering, including the chosen “live, then favorite final” behavior.
- Test the CFB Top 25 filter and reset behavior.
- Check phone widths from 360–430px for no overlap or horizontal page scrolling, then run build and runtime checks.

## 6. Fix the college football schedule (added)

Confirmed cause: the provider returns at most 25 college games per request, and for a whole month it only returns that first weekend. Stored college data therefore has only Sept 3–5, then jumps to Oct 1–3 and early November, which is why the app claims the next game is October 3 while games are being played this week.

- Stop building the college schedule from month-wide requests.
- Load college football by season week (and by individual day when a specific date is opened), which the provider serves correctly.
- Page through results so a full Saturday slate is stored instead of only the first 25 games.
- Backfill the current season week range so existing gaps are filled, and keep upcoming weeks refreshed on the normal cadence.
- Verify the date strip, calendar, “next game day” selection, and Top 25 filter all show this week's real college games.
- Apply the same page-through safeguard to any other sport that can exceed one page on a busy day.
