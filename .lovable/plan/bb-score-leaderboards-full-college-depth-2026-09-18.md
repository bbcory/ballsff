# BB Score Leaderboards + Full College Depth

Two pieces: an all-time/season/hot-streak BB Score leaderboard, and complete profile, roster and stat-leader coverage for college football and college basketball.

## 1. BB Score Leaderboards

New screen at `/live/leaderboard`, linked from the Scores nav and from the existing Top BB Scores strip.

Controls across the top, one row, no clutter:

- **Sport tabs** — NFL, CFB, NBA, CBB, WCBB, MLB, NHL (each sport has its own board and its own scale).
- **Time range** — Season (default), Last 7 days, Last 30 days, Last 90 days, All time.
- **Board type toggle** — Single games (highest one-game scores) or Player average (a player's average BB Score, with a minimum-games floor per sport so one lucky night can't top the board).

Each row shows rank, player, team, score, and the date/opponent, tapping through to that game or player profile. Position filter and search carry over from the existing grades screen. Results are paged in chunks so the list stays fast on a phone.

### History depth

Grades are only stored for games we have harvested, so right now history is thin. A one-time backfill will harvest the last three seasons for all seven sports (NFL, CFB, NBA, men's and women's college basketball, MLB, NHL). That is a large job — roughly 35,000 games — so it runs in the background, oldest-to-newest, a batch at a time, with a progress readout on your Site Admin screen (games done, games remaining, per-sport status, pause/resume). The leaderboard is usable immediately and fills in deeper as the backfill progresses.

## 2. College football + basketball depth

Turn on the full profile treatment for CFB, men's CBB and women's CBB, matching the pro sports:

- **Team profiles** — record, standings position, next game, news, injuries.
- **Full rosters** — every player, but built for a phone: a search box, position filter, and sort (name, class/year, number, key stat), rendered as a virtualised list so a 100+ player roster scrolls smoothly.
- **Stat leaders** — per-team and league-wide leaders by category, same category switcher the pro sports use.
- **Player profiles** — bio, headshot, season stats, game log, next game, news, follow/notify button.
- **Conference standings** — already grouped by conference, extended to both basketball sports.

## Technical notes

- New `bb_score_leaderboard` read path over `player_game_scores`, with indexes on `(sport, game_date desc, bb_score desc)` and `(sport, athlete_id)`; the average board is a grouped aggregate with a `having count(*) >= min` floor stored per sport.
- Backfill: new server route `/api/public/hooks/backfill-grades` plus a `bb_backfill_state` table (sport, cursor date, status, counts) so each invocation processes a bounded batch and can be resumed. Uses existing `harvestGame` and `espn-http.server.ts`; no new external sources.
- `sportHasDeepTeamStats` stops excluding `ncaaf`/`ncaam`/`ncaaw`; roster and athlete endpoints for those sports go through the same ESPN common v3 paths as the pro sports.
- Roster list virtualised (`@tanstack/react-virtual`) with client-side search/sort to keep large college rosters responsive.
