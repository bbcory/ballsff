# Weekly rankings, Stubs rewards, and a projection rework

## 1. Rankings that actually move every week

**Why they're frozen:** the "ESPN rank" column reads ESPN's *draft* board (preseason PPR draft rank), which never changes. The "engine rank" leans 45% on that same number, so it barely moves either.

**Fix:**
- Replace ESPN with Sleeper as the outside source. Sleeper publishes weekly projections and live ADP/ownership for free with no login. The outside rank becomes "Sleeper rank", built from Sleeper's rest-of-season projection plus that week's projection.
- Save a snapshot of every player's outside rank and engine rank each Tuesday (6am ET, alongside the existing weekly rankings job), so the board shows a weekly up/down arrow and "last updated" date.
- Re-weight the engine rank as the season goes: early weeks lean on Sleeper and our projection, and by mid-season actual points per game carry up to ~40%.
- Keep ESPN only where it's already used for Big Balls mirroring. Nothing changes there.

## 2. Stubs badges and points (capped)

Stubs can't be verified, so rewards stay small and capped:
- **Points:** a small amount per logged game, with a few extra for "I'm here now" check-ins made during the game's real time window. Hard caps of 1 rewarded game per day and 10 per week, and nothing for games logged older than the current season. Deleting a stub takes its points back.
- **Badges** (reusing the existing badge look): first stub, 10/25/50/100 games, 5 different stadiums, 3+ sports, a playoff game, a UFC title fight, "home team won" streaks, and a live check-in badge.
- Badges and points show on the Stubs home screen and on the profile, the same way other badges do.

## 3. Projection rework (we run low and trail Sleeper/ESPN)

**Diagnosis to confirm first:** score every completed 2026 week for our engine, Sleeper and ESPN on the same players, split by position and by how many points the player actually scored. Your sense that we run low is probably right: the model shrinks hard toward a preseason archetype (low TD rates, "prior strength" 3.5 games), and recency is short.

**Rework:**
- **Anchor on the market, then adjust.** Start each player's weekly line from a consensus of Sleeper's projection (and ESPN's where we can get it), then apply our own edges on top: matchup, implied team total from betting lines, injuries and teammates out, weather, and recent usage. That gives us a floor at least as good as the outside sites, and our adjustments only stick when they beat them.
- **Fix the low bias directly:** raise TD rates and per-position starting lines to real 2026 averages, shorten how long the preseason prior holds on, and drop the hard caps on upside so big games aren't flattened.
- **Weekly learning (already partly built):** each Tuesday the engine checks how far off it ran by position compared with the outside sites, and only keeps a change when it would have beaten them over recent weeks.
- **Scorecard:** the admin accuracy panel shows us vs Sleeper vs ESPN for every completed week, startable players and all players, with a season trend line.

## Order of work
1. Projection accuracy check across all completed weeks (shows the real gap before changing anything).
2. Sleeper rank source plus weekly snapshots and movement arrows.
3. Projection rework, then re-run the scorecard to confirm we're level or ahead.
4. Stubs badges and capped points.

## Technical notes
- `rank-assist.server.ts` and `weekly-rankings.server.ts` stop using `fetchEspnPlayerCatalog`'s `draftRanksByRankType`. Pull Sleeper projections (`api.sleeper.app/projections/nfl/{season}/{week}?season_type=regular`) and ROS by summing remaining weeks. New table `player_rank_snapshots(season, week, player_id, source_rank, engine_rank)` with grants and RLS, written by the existing Tuesday hook.
- Projection model: add a `marketAnchor` stage before context in `projection-model.ts`. Learned params gain `anchorWeight` per position. The model stays pure, and backtests replay with stored Sleeper projections (`player_projections`).
- Stubs: award through `predict_award`-style ledger RPC with a daily/weekly cap check in SQL, keyed by attendance id so deletes reverse it. New badge slugs go in `badge_catalog`, granted via `grant_badge`.
