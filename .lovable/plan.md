# Basketball depth + postseason coverage

Three things: make basketball games feel as live as football does, add men's and women's college basketball as full sports of their own, and build a postseason layer (March Madness first) that every sport plugs into.

## 1. Basketball live depth (NBA first)

The NBA panel keeps its current NBA feed; the new pieces are built on the shared feed so college gets them for free.

- **Live court + shot map.** A half-court graphic under the scoreboard. Every shot from the play feed is a dot placed where it was taken: filled for makes, hollow for misses, brighter for the most recent few, with the last shot pulsing. Tap to switch between the two teams, or see both at once with team colors. Includes a small "last shot" caption (player, distance, result).
- **Richer play rows.** Each play line gains a compact chip row: shot distance and type, who assisted, the running score margin, and a run marker when one team has scored several in a row. Scoring plays stay visually distinct.
- **On-court, fouls, bonus.** A slim strip showing who is on the floor for each team right now with points and fouls, plus bonus state, team fouls and timeouts. Players in foul trouble are flagged. Where the feed doesn't publish who is on the floor, it falls back to the current leaders view.
- **Clutch flag.** Final minutes of a close game get a small "clutch" marker on the game card and detail header.

Verification uses completed games from last season since the season hasn't started.

## 2. College basketball as full sports

Men's and women's college basketball each become their own sport, treated exactly like CFB is today — separate tab, separate everything:

- Scoreboard with rankings shown on ranked teams, conference filter, and the same live/upcoming/final ordering
- Team profiles with full detail: schedule, roster, standings, stats, news, follow button
- Player profiles, follows and news alerts
- Standings by conference
- Stat leaders across the same category set
- BB Score support with its own scoring curve tuned to college pace, so these players appear in Top 5, the daily rankings page and Daily Five
- Play-by-play, shot map and everything from section 1

## 3. March Madness

A dedicated tournament section that turns on when the field is announced:

- Full 68-team bracket, both men's and women's, zoomable and swipeable by region, live-updating as games finish
- Selection Sunday state, First Four, seeds, regions, and a running "still alive" view
- Bracket pick game: users fill out their own bracket before tip-off of the first game, scored round by round, with a public leaderboard and per-league leaderboards for your fantasy leagues
- Upset alerts and Cinderella tracking as push notifications
- Bubble/bracketology view before the field is set, driven by the ranking and record data we already pull

## 4. Postseason for every sport

One shared bracket/series engine, then a per-sport skin:

- **NFL** — playoff picture, seeding, clinching scenarios, bracket, Super Bowl hub
- **CFB** — College Football Playoff bracket, bowl slate, rankings week by week
- **NBA** — play-in, playoff bracket, series views with game-by-game results
- **NHL** — Stanley Cup bracket and series views
- **MLB** — Wild Card through World Series bracket and series views
- Every sport gets a "Postseason" entry on its live home, plus champion notifications

Each sport's hub also gets its signature moments handled: opening day/night, trade deadline noise via the news feed, and title-game hype cards.

## Build order

1. Basketball live depth (court map, play rows, on-court strip)
2. Men's and women's college basketball as full sports
3. Shared bracket engine + March Madness with the pick game
4. Postseason hubs for NFL, CFB, NBA, NHL, MLB

## Technical notes

- New sport keys `ncaam` and `ncaaw` added to `src/lib/sports-config.ts`, ESPN paths `basketball/mens-college-basketball` and `basketball/womens-college-basketball`; all existing per-sport switches (`sports-scores.server.ts`, `sports-teams.server.ts`, `live-situation.server.ts`, `play-highlights.ts`, `bb-score.ts`, standings/stats/team/player routes) extended, using the `ncaaf` branches as the template for rankings and conference handling.
- Shot coordinates: `game_plays` already has `coord_x`/`coord_y` from migration 0049; basketball coordinates are currently skipped in `syncPlays` and will be normalized to half-court percentages there, plus `shot_made`, `shot_distance`, `assist_text`, `score_margin` columns in a new migration.
- New `src/components/live/court-map.tsx` alongside `field-map.tsx`, same prop style; `situation.tsx` Basketball branch renders it; `play-row.tsx` gains the basketball chips.
- `basketballSituation` in `live-situation.server.ts` stays on `cdn.nba.com` for NBA and gains an ESPN-based path for the two college sports.
- Bracket engine: new tables for tournaments, rounds, matchups and user bracket entries with public read policies and per-user write policies; synced from ESPN bracket/standings endpoints through the existing `refresh-scores` hook. All ESPN calls go through `espn-http.server.ts`.
- BB Score curves for `ncaam`/`ncaaw` added to `BB_CURVES` with college-specific anchors; weights stay owner-only in Admin Settings.
