# Speed up the app

Two different problems are causing what you feel:

1. **Screens take a second or two to load their numbers.** Opening a matchup or lineup screen kicks off live-data refresh work *inside the request* — the app fetches from the NFL feed, rebuilds every team's lineup, and writes thousands of projection/stat rows before it answers. The database stats confirm it: the single most expensive thing in the whole backend is repeated bulk writes of player projections (14,000+ calls) and stats, plus 30,000+ player lookups. Users are waiting on a data refresh job.
2. **Tabs lag when switching.** Nothing is preloaded, and each screen throws away its cached data quickly, so every tab switch starts from an empty screen and refetches.

## What I'll change

### A. Stop making people wait on data refresh
- Move the live refresh off the page-load path. Screens read whatever is currently cached and return immediately; the refresh runs on its own schedule in the background.
- Keep the existing scheduled refresh hook as the thing that actually pulls new numbers, and add a short cooldown so a burst of visitors can't trigger the same refresh dozens of times at once.
- Only write projection/stat rows that actually changed, instead of re-writing the whole league's worth every time.
- Stop rebuilding every team's lineup on each scoreboard request; build a missing lineup only when it is genuinely missing.
- Result during games: numbers still update on the same ~12–20 second rhythm, because the polling stays — the page just no longer does the fetching itself.

### B. Make tab switching feel instant
- Preload the screen behind a tab when the user touches it, so the next screen is already fetching before the tap completes.
- Keep already-loaded screens in memory much longer (30 minutes) so going Home → Scores → Home shows the previous data immediately and refreshes quietly behind it.
- Give each tab's screen a route-level warm-up so its data starts loading with the navigation, not after the screen renders.
- Show the last known numbers with a subtle refreshing hint instead of a blank loading state.

### C. Trim the heavy reads
- Add database indexes for the lookups that run most often (player lookups by feed ID, weekly stats by season/week).
- Load only the current season's weekly rows instead of the whole season table on screens that need one week.
- Cache the shared per-week data (projections, matchup grades) briefly on the server so ten people looking at the same week share one computation.

## Technical notes

- Router: `defaultPreload: "intent"`, `defaultPreloadDelay` ~50ms; QueryClient defaults `gcTime: 30min`, `refetchOnWindowFocus` kept only for live queries.
- `ensureFreshLive()` in `src/lib/lineup.server.ts` becomes non-blocking with a timestamp-based cooldown; the cron hook `api/public/hooks/refresh-live` remains the writer.
- `weekScoreboard` drops the `Promise.all(teamIds.map(ensureLineup))` fan-out in favour of a single existence check.
- Upserts to `player_projections` / `player_stats` diff against cached rows before writing.
- Route-level `loader` with `queryClient.prefetchQuery` added for `/scores`, `/roster`, `/players`, `/chat`, and `/`.
- Indexes via migration on `nfl_players(external_id)`, `nfl_player_weeks(season, week)`, `player_stats(season, week)` where not already present.
- No schema or scoring-logic changes; live update cadence stays as it is today.
