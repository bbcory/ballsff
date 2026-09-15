# Weekly rollover, deeper recaps, and one-tap adds

Three changes: the league moves to the next week by itself every Tuesday at midnight Eastern, a full auto-written recap lands at that same moment, and the Players tab opens on free agents with a plus button that adds them.

## 1. The week flips every Tuesday at 12:00 AM ET

Right now the app takes its week straight from the NFL data feed, and that feed is still showing Week 1 this morning — that's why nothing moved.

The app will decide the week itself:

- Week 1 starts at the season's opening Tuesday. Every following Tuesday at 12:00 AM Eastern the week number goes up by one, capped at the league's configured number of weeks plus playoffs.
- If the outside feed is ever ahead of us, we take the higher number — we never show a week behind real life.
- Everything that reads "the current week" uses this one source, so Home, Scores, My Team, waivers, transactions and projections all shift together at the same instant.

What the user sees at midnight Tuesday: Home shows next week's matchup with fresh projections, last week's results move to finished, and lineups unlock for the new week.

## 2. Auto recap, posted at the same midnight

A recap is written for the week that just ended, from our own league data, the first time anyone opens the app after the rollover (so no waiting on a background job). It's saved once per league per week, so everyone reads the same thing.

Contents:

- **Every matchup** — final score, each side's top scorer, the closest game and the biggest blowout, plus who beat their projection by the most.
- **Awards and superlatives** — team of the week, best and worst start/sit call, points left on the bench, biggest bust versus projection, luckiest and unluckiest team (best score that still lost).
- **Standings and playoff picture** — updated records, points for/against, who moved up or down, current seeding, who's in and who's on the outside.
- **Waivers, trades and the week ahead** — claims awarded, adds/drops, trades completed, then next week's matchups with projected scores and the headline game.

Placement: a short card on Home ("Week 1 recap is in") that opens a full recap page. Commissioner-written recaps stay exactly as they are and appear alongside the auto ones, so you can still add your own notes.

## 3. Players tab: free agents first, plus button to add

- The tab opens on **Free agents**. The All / Rostered tabs are still there, one tap away.
- Each free agent row gets a **+** button, sized for a thumb and separate from the name (which still opens the news/stats/schedule popup).
- Tapping **+** with room on your roster adds the player right there, with a confirmation toast and an undo-friendly transaction log entry.
- Tapping **+** with a full roster takes you to My Team with a banner: "Drop someone to add [Player]." Pick a player to drop, confirm, and the add completes in the same step. A cancel link clears the pending add.
- Blocked cases (player on waivers, weekly acquisition limit hit, locked game) explain themselves in plain language instead of failing silently.

## Technical notes

- New `src/lib/season-week.ts`: pure `weekForDate(seasonStart, now)` using an America/New_York Tuesday 00:00 boundary, unit-tested. `currentWeek()` in `src/lib/lineup.server.ts` becomes `max(derivedWeek, feedWeek)` and keeps caching through `nfl_state`.
- Season anchor stored per league in `league_settings.schedule_json` (`season_start_date`), defaulting to the current season's opening Tuesday so nothing breaks for existing leagues.
- Migration: add nullable `source` and `body_json` columns to `weekly_recaps` so auto recaps and commissioner posts live in one table; unique index on `(league_id, season, week, source)` to stop duplicates.
- New `src/lib/recap.server.ts` builds the recap from `team_week_scores`, `lineup_slots`, `schedule_matchups`, `league_transactions`, `league_trades` and the projection engine; `recap.functions.ts` exposes a read-or-generate server function used by the Home card and the new `/recap` and `/recap/$season/$week` routes.
- Players tab: default `avail` state to `"free"`; add-button calls existing `rosterAddDrop`. Roster-full detection compares roster size to league roster slots before calling, and stores `{leagueId, playerId}` in `sessionStorage` for the My Team prompt, cleared on completion or cancel.
