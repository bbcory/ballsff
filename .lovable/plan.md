# Live scoring, a Roster tab, and reception scoring options

## What you'll get

1. **Live game day.** During games, every score on the site refreshes on its own every ~10-15 seconds. Player rows show whether each guy is yet to play, on the field right now (with quarter and clock), or done, plus how many of your starters are still to come.
2. **Live team projections.** Each team's projected total updates through the day: points already scored plus what's still expected from players who haven't finished, based on the weekly projections we already pull with the rest of the NFL data.
3. **A Roster tab in the bottom bar.** One tap to your own team: set your starters, move players to bench or IR, and drop players — no digging through menus.
4. **Reception scoring options.** Every league can pick points per catch: 0, 0.5, 1, 1.25, 1.5, or 2, with a separate tight-end value. Big Balls stays locked at 1.25 for tight ends (TE premium) and 1 for everyone else. New leagues default to 1 / 1 (standard PPR), not TE premium.

## Build status

The last build is clean — nothing to fix there. (The error you saw was a typecheck that was already corrected in the same pass.)

## Notes and defaults

- Live game clock and on-field status come from the NFL's public scoreboard feed. It's a read-only public data source, not a league account, so nothing is tied to ESPN anymore.
- Live points come from the same NFL stats feed we already use for everything else, refreshed every ~20 seconds while games are in progress and only every few minutes otherwise, so we don't hammer the feed.
- Changing reception scoring re-scores the current season's points for that league, since points are recalculated from the raw stat lines.
- Bottom bar becomes five tabs: Home, Scores, Roster, Chat, Players. Everything else stays in the League menu.

## Technical plan

**Migration `0010_live_game_state.sql`**
- `nfl_games`: season, week, external game id, home/away NFL team abbr, kickoff time, status (`pre` / `in` / `post`), quarter, clock, possession, home/away score, `updated_at`. Member-readable; service-role writes; unique on (season, week, external id).
- `league_settings.scoring_json` gains `rec` and `rec_te` (no schema change needed — JSON).

**`src/lib/nfl-live.server.ts`** (new)
- `syncGames(season, week)` pulls the public NFL scoreboard, upserts `nfl_games`; throttled to ~20s.
- `gameStateByTeam(season, week)` returns a map of NFL team → { status, quarter, clock, minutesRemaining, opponent, kickoff }.

**Scoring from league rules**
- Add `scorePlayer(statsJson, position, scoring)` in `src/lib/scoring.ts`, computing points from the cached `stats_json` using the league's rules including `rec` / `rec_te`.
- `rosterWithPoints` in `lineup.server.ts` switches from the precomputed `pts_ppr` / `proj_ppr` columns to `scorePlayer` over `stats_json`, so league scoring actually applies.
- Live projection per player: `final` → actual; `in progress` → `actual + preGameProjection * minutesRemaining / 60`; `pre` → projection. Team live projection sums starters. Returned alongside `points` and `projected` as `liveProjected`.
- `getScoreboard` and `getTeamWeek` include per-player `gameStatus`, `quarter`, `clock`, and team-level `yetToPlay` / `inPlay` counts.

**Refresh cadence**
- `ensureWeekData` window drops to 20s when any game for that week is `in` progress, stays at 5 minutes otherwise.
- `scoreboardQuery` / `teamWeekQuery` get `refetchInterval: 15_000` when the payload reports live games, otherwise `false`; `refetchOnWindowFocus: true`.

**Roster tab**
- New `src/routes/_league/roster.tsx`: my-team header (record, live score/projection), slot editor built on the existing `saveLineup`, drag-free select-based swaps, IR slots, and per-player Drop using `rosterAddDrop`. Free-agent add links to `/players`.
- `TABS` in `src/routes/_league/route.tsx` becomes Home / Scores / Roster / Chat / Players with `Shield` icon for Roster; `/lineup` redirects to `/roster`.

**Settings**
- `src/lib/league-settings.ts`: `ScoringRules` gains `rec_te`; `defaultScoring` sets both from the preset; preset `ppr` = 1/1.
- `settings-form.tsx`: two selects (Points per reception, Points per TE reception) with 0 / 0.5 / 1 / 1.25 / 1.5 / 2.
- One-time data update for Big Balls: `rec` 1, `rec_te` 1.25.
