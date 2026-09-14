# Fix live scoring, speed, and the home/matchup screens

## What the audit found

- **The live game feed is frozen.** Your stored game info hasn't changed since yesterday 20:54, so four games are still recorded as "in progress" with red zone on, even though the real scoreboard shows 15 finals and one game yet to kick off. Player stats and projections *are* refreshing normally (14:30 today) — only the game clock/score feed is failing, and the failure is silently ignored.
- **That one bug causes three of your complaints.** Your roster shows ~170 live projection because "unfinished" games keep adding expected remaining points to finished players. Your opponent shows 152 scored but 149 projected for the same reason. And players show as on the field / in the red zone.
- **Slowness is separate.** Every time you open a matchup or switch weeks, the app downloads and rewrites about 3,200 player rows before showing anything. Switching to week 2 or 3 does a fresh full download, which is why it hangs.
- **Home screen losses are real.** The old standings/power-ranks toggle card and the composite position rankings card were left behind when the home screen moved onto the new league engine. The matchup card was rebuilt plainly: no logos, badge, trend arrow, record, or starters-remaining.

## What I'll fix

### 1. Live game tracking (the important one)
- Add a second free source for game score/clock/red zone so one blocked source can't freeze everything, and try the backup automatically when the primary fails.
- Add a background refresh that runs every ~15 seconds while games are being played, so pages never wait on it.
- Stop trusting stale data: if the stored game info is older than ~2 minutes, no pulsing dot, no red zone, no "remaining points" padding. The row shows what was actually scored, with a small greyed "scores delayed" note.
- Record sync failures instead of swallowing them, and show a quiet banner on Matchup/Roster when live data is delayed.
- Screens keep refreshing on the 20-second cycle we agreed on during games.

### 2. Projections that make sense
- Team live projection = points already scored for finished players, plus expected remaining only for genuinely in-progress games. Starters only, never bench (this part is already starters-only; the inflation came from the frozen feed).
- Live projection can never fall below points already scored.

### 3. Speed
- Pages read stored data immediately; the background job keeps it fresh. No full 3,200-row download while you wait.
- Past/other weeks load from stored data instantly, with a one-time fetch only if that week was never stored.
- Add a manual refresh control on Matchup and Roster.

### 4. Home screen restorations
- **Standings card**: Standings / Power toggle back inside one card, showing the most recently posted power rankings, mapped to your current teams.
- **Composite position rankings**: card back on home, reading the latest edition you publish, updating as soon as you post a new one.
- **Matchup card**: team logos, championship badge, live projection with an up/down arrow versus the last value, record, and how many starters are still to play.

## Technical detail

- `src/lib/nfl-live.server.ts`: add a fallback provider behind the same `GameState` shape; return an explicit error result; write a `synced_at`/health row; treat rows older than `STALE_MS` (120s) as unknown status in `gameStateByTeam` (status forced to `post` for scoring purposes, `isRedZone` false, plus a `stale` flag).
- New `src/routes/api/public/hooks/refresh-live.ts` + `pg_cron` schedule (~15s window via a short internal loop per invocation, invoked each minute) writing `nfl_games`, `player_stats`, `player_projections` for the current week. Route validates a shared secret.
- `src/lib/lineup.server.ts`: `ensureWeekData` becomes read-mostly — it triggers a sync only when data is missing, never blocks on a full week refresh; `liveProjected = max(points, points + projected * remainingShare)` and remaining share is 0 whenever game state is stale.
- Expose `stale` / `lastSyncedAt` through `teamWeek` and `weekScoreboard` payloads; surface in `live-player-meta.tsx` and a small banner.
- Home: rebuild `EngineStandings` with a Standings/Power tab reading `power_ranking_weeks`/`power_ranking_entries` joined through a legacy-team → `teams_v2` name map; restore a composite card using `positional_ranking_editions`/`entries` with `computeComposite`; extend `EngineHero` `Side` with logo, badge (`team_badges`), delta arrow (previous value held in query cache), record from standings, and `yetToPlay`.

## Verification

Confirm in the database that game rows update within a minute, that all week-1 games read final, and that roster/matchup projections drop to real totals; then an authenticated 402px pass over Home, Matchup, and Roster including a week switch timed for speed.
