# Make the live feed actually fast (better sources, not just faster polling)

You're right: ESPN is the bottleneck. Apps like Real don't feel instant because they poll harder — they feel instant because they pull from each league's own live feed (or a paid real-time provider), which is seconds ahead of ESPN.

Current delay is the sum of:
1. ESPN's own lag behind the broadcast — usually 15-25 seconds. This is the bulk of it.
2. Our collector pulling every ~5 seconds.
3. Your screen asking for saved data every 6-8 seconds.

Fixing 2 and 3 alone only buys a few seconds. Fixing 1 is the real win.

## Part A: Better sources per league

Three of the five leagues publish their own live feeds, free and public, and they are the same feeds the league's official app uses — typically 3-8 seconds behind the broadcast instead of 20-30.

| League | New primary source | Typical lag | Fallback |
|---|---|---|---|
| MLB | League's official stats feed (pitch-by-pitch) | ~3-5s | ESPN |
| NHL | League's official live feed | ~3-6s | ESPN |
| NBA | League's official live scoreboard + play-by-play | ~4-8s | ESPN |
| NFL | No free official feed exists — stays ESPN | ~15-25s | mirrors (already in place) |
| College football | No free official feed — stays ESPN | ~15-25s | conference sweep (already in place) |

Approach: each league gets an adapter that normalises its feed into the shape we already store, so nothing downstream changes. If a league feed fails or returns nothing, we fall straight back to ESPN, exactly like the mirror fallback we already have. No data model change, no visual change — the same board, just fresher.

For NFL and college football, a genuinely faster feed means a paid provider (SportsDataIO, Sportradar) — roughly $50-500/month depending on tier. I'd leave both on ESPN for now and you can decide later whether NFL speed is worth a subscription. Everything else in this plan still improves them.

## Part B: Tighten our own two layers

### Cheaper, faster collector passes
- First pass each minute covers everything; later passes only re-pull leagues and dates with a game in progress.
- Because each pass is lighter, the gap drops from 5 seconds to about 2.

### The open screen updates the instant data lands
- Score changes already push to the screen; the scoreboard push will apply the new score directly rather than triggering a round trip, so it paints immediately.
- Polling stays as a safety net, tightened to ~4s on the scoreboard and ~3s inside a game.

### Priority refresh for the game you're watching
- When a game page is open, that one game (score plus play-by-play) gets its own quick pull every few seconds, independent of the league-wide collector.

### Guardrails
- Background tabs stay paused; failed-host cooldown and mirror fallback stay as-is.
- Per-pass time budget stays inside the scheduled job's window; a slow pass is skipped rather than piling up.

## Expected result

- MLB, NHL, NBA: roughly 4-8 seconds behind live, down from 20-30.
- NFL, college football: roughly 15-20 seconds, limited by the source itself.

## Technical notes

- New `src/lib/feeds/` adapters: `mlb.ts` (statsapi.mlb.com schedule + live/feed diffPatch), `nhl.ts` (api-web.nhle.com score + play-by-play), `nba.ts` (cdn.nba.com liveData scoreboard + playbyplay). Each exports the same `fetchEvents`/`fetchPlays` contract `sports-scores.server.ts` already consumes, mapping ids, statuses, periods and scoring flags into our existing `sport_games` / `game_plays` shapes.
- Cross-source id mapping: store the league-feed game id alongside `external_id` (ESPN id) so a fallback mid-game doesn't duplicate rows; match on date plus team abbreviations when the league id is unknown.
- `sports-scores.server.ts`: source selection per sport with ESPN as fallback on null/empty; keep `HOST_FAILED` cooldown behaviour for the new hosts too.
- `refresh-scores.ts`: after pass 1 narrow dates/sports to live ones; inter-pass wait 5000ms to 2000ms; keep the 42s guard.
- `live-realtime.ts`: `useScoreboardRealtime` applies the changed row via `setQueryData` instead of `invalidateQueries`.
- `sports-scores-queries.ts`: live intervals 8000 to 4000 (scoreboard), 6000 to 3000 (game).
- `live.$gameId.tsx`: while status is in-progress, a deduped ~4s force refresh scoped to that game.
- No schema rewrite (one nullable id column), no PWA, no video, no betting.

Note: the scheduled collector runs against the published app, so this takes effect after the next publish.
