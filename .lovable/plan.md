# Live Scores, rebuilt so it actually works

## What I found (confirmed, not guessed)

- **Nothing is updating.** The stored games were last touched at 3:10pm ET today. Right now there are 15 MLB games in progress upstream, and our database still lists all 15 as "not started". The refresher runs every minute but each run tries to do everything — NFL fantasy stats, projections, alerts, then all five leagues one at a time, re-pulling play-by-play for finished games — so it runs past its time limit and gets cut off before the scores are written.
- **College football and hockey have zero games stored.** The schedule loader asks the feed for a whole month at once, and that request is rejected outright (I tested it: single days return games, month ranges return an error). Single-day requests for both leagues return games fine.
- So the calendar, the "first day with a game" logic, and the league switcher are all reading from an index that was never filled for those two leagues.

## Phase 1 — Make the scoreboard real

**Live for real**
- Split the refresher into two jobs: one small fast job that only pulls scores, and a separate slower one for fantasy stats/projections. The score job pulls all five leagues at once rather than in a line, skips finished games, and only pulls play-by-play for games actually in progress.
- Scores refresh every ~10 seconds while games are live, and everything on screen moves without opening a game: scores, clock, period, bases/possession. The scoreboard subscribes to updates so boxes repaint the moment a score changes, with a quiet poll as backup.

**Dates per sport**
- Rebuild the schedule index day-by-day instead of month-at-once, which fixes college football and hockey.
- Opening a league lands on its first day with a game. Never "today" when today is empty. The date strip only shows real game days for that league, and the calendar only lights up days that have games.

**Speed**
- Each league's board is prefetched and cached, so switching leagues is instant instead of a fresh round trip.

**The boxes**
- Denser layout: no dead space, more games per screen, and more per box — records or line before the game, live score plus period/clock and situation during, final score and a scoring-summary line after.
- Preseason / playoff tagging fixed for every league (the NBA preseason games included) by reading the season type off each game, plus a backfill for rows already stored.
- Sliding is free-scrolling and smooth — no snapping to rows.

**Alive and detailed**
- Score changes flash on the box, live games get a pulsing indicator and accent colour from the team, a "N live now" strip up top, and last-play text on live games.
- Pregame games no longer open to a blank screen: matchup header, records, recent form, head-to-head, betting line, venue/TV, probable starters (starting pitchers for baseball, goalies for hockey, quarterbacks for football) and injury notes where the feed has them.
- Live game screen: big scoreboard, highlighted latest play, streaming feed, scoring summary, team stats.

**Favourites and order**
- Star a team in any league. That team's next/current game pins to the front of that league's board, and starred teams show up on your profile.
- Drag to reorder the league row; the order saves to your account and applies only to you.

**Standings**
- A Standings tab per league, rebuilt nightly at midnight and on demand: wins/losses (plus OT losses and points for hockey, run differential/streak for baseball, division and conference records for basketball and football), games back, streak, last 10.
- College football: Top 25 first with a conference picker underneath for full conference tables.

## Phase 2 — Predictions

- Before each game locks at kickoff: pick the winner, pick against the spread, pick the over/under, and a small set of player props per game where the feed supplies them.
- Picks grade automatically when the game finishes.
- Accuracy tracked per category, per league, and overall, shown on a reworked profile that covers both sides of the app (fantasy teams plus your sports picks, favourite teams, streaks).
- Public leaderboard ranking everyone's accuracy, filterable by league and timeframe.

## Technical detail

- **Collector:** `src/routes/api/public/hooks/refresh-live.ts` splits into `refresh-scores` (fast, all sports in parallel, live games only, internal ~10s passes inside one invocation) and the existing fantasy refresh on a slower cron. Play sync limited to `status = 'in'` games plus a single final pass. Two pg_cron jobs replace the current one; both hit the stable project URL.
- **Schedule index:** `syncMonth` replaced with per-day fetches (`dates=YYYYMMDD`), batched and cached in `sport_month_sync`, since ESPN rejects range queries on these endpoints. College football keeps `groups=80`; FBS-only.
- **Schema:** `user_sport_prefs` (user, favourite teams per sport, league order), `sport_standings` (sport, season, team code/name/logo, conference, division, W/L/OTL/PCT/GB/streak/last10/conf+div record, rank, updated_at), `game_predictions` (user, sport, game, pick type, selection, line, result, graded_at) and `prediction_stats` rollup. Every new public table gets GRANTs plus RLS: standings public-read, prefs and predictions owner-scoped, leaderboard served by an aggregate read.
- **Standings source:** ESPN `standings` endpoint per league (`/apis/v2/sports/{path}/standings` with group traversal for CFB conferences), nightly cron at midnight ET, cached in `sport_standings`.
- **Realtime:** extend the existing `game_plays` channel to `sport_games` row updates so board boxes repaint on change; polling falls back to 15s live / 60s idle.
- **UI:** `live.index.tsx` gains sub-tabs (Scores | Standings), free scroll (`overflow-x-auto`, no scroll-snap), prefetch on league hover/tap, and `score-box.tsx` is redesigned denser. Pregame game center gets a new section built off the ESPN `summary` payload.
- Semantic tokens only; no PWA, no video, no betting placement, no change to fantasy scoring.
