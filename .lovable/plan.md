# Make the matchup panel load first

## What's happening

When the app opens, the home screen starts everything at once: the matchup panel, standings, power ranks, composite ranks, player rankings, recap, trade alerts, breaking news, activity feed, trade archive, accuracy and My Team. That's a dozen requests fighting for the same connection, and the matchup panel is stuck in that queue even though it's the only thing on screen.

The matchup panel is also the most expensive request of the lot. To show your one game, the server currently builds the whole league's scoreboard: every team's roster, every player's live stats, projections and matchup grades — then writes a score snapshot and a win-chance history point before it answers. So the one thing you're looking at is the slowest thing to arrive.

## The fix

### 1. Your matchup gets its own fast request
Add a small server call that returns only your game: your team and your opponent, their totals, live projections, starters left. It reads the same stored data, just for two teams instead of ten or twelve. The panel uses this; the full league scoreboard keeps loading in the background for the rest of the page.

### 2. It starts loading with the tap, not after the screen draws
Start the matchup request in the route itself, so it's already in flight while the page renders instead of beginning after the first paint.

### 3. Nothing below the fold competes
Everything under the matchup panel only starts loading once it's about to scroll into view. Cards already collapsed by default won't fetch until opened. Result: on open, one request runs instead of twelve.

### 4. Last known numbers show instantly
Remember the last matchup numbers on the device and paint them immediately on open, with a quiet "updating" hint, then swap in the fresh numbers a moment later. No more blank "Loading your matchup…".

### 5. Take writing off the load path
The score snapshot and win-chance history entry stop blocking the response — they still happen, just after the numbers are sent back.

## Technical notes

- New `myMatchup` server fn in `engine.functions.ts` → `getMyMatchup(leagueId, week, teamId)` in `lineup.server.ts`: reuses `rosterWithPoints` restricted to the two team IDs, skips the league-wide lineup backfill (builds a lineup only if one of the two is missing), returns the same `Side` shape `EngineHero` already consumes plus `week/live/liveStale`.
- `myMatchupQuery` in `engine-queries.ts` with the existing live poll interval; `EngineHero` reads it and falls back to `scoreboardQuery` only if the matchup fn reports no game.
- `src/routes/_league/index.tsx` gets a `loader` with `queryClient.prefetchQuery` for week info, bundle and the new matchup query.
- New `<Deferred>` wrapper (IntersectionObserver, ~200px rootMargin) around every home panel below `EngineHero`; children don't mount — so their queries don't fire — until near view.
- `persistedMatchup` helper alongside `week-cache.ts` storing the last payload per league+week in `localStorage`, fed to the query as `placeholderData`.
- `weekScoreboard`: move `snapshotWeekScores` and `recordWinHistory` off the awaited path (fire-and-forget), keep the current-week guard.
- Short server-side memo (10s) on the per-league scoreboard/matchup build so concurrent viewers share one computation.

## Verification

Sign in to the test league on a phone-sized viewport with the network throttled, hard-reload the home screen and time until the matchup numbers are on screen; confirm only the matchup request fires on first paint and the lower panels fire on scroll.
