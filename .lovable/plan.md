# Live "what's happening now" panels for every league

Today a live game screen shows the score, a one-line situation string and the play feed. This adds a rich, sport-specific situation card under the scoreboard — baseball first, then football, basketball and hockey — and turns that same card into a game summary once the game goes final.

## Baseball (the screenshot)

Must-have:
1. **At-bat header** — count ("1 ball, 2 strikes"), outs, batter with today's line and average, pitcher with innings, strikeouts and pitch count.
2. **Pitch sequence** — pitches of the current at-bat, newest first, numbered, with result, pitch type and velocity.
3. **Base diamond** — which bases are occupied, with the runner on each base (headshot, initials fallback).
4. **On deck / in the hole** — next two hitters with today's line and average.

Also included:
5. **Pitch location plot** — strike-zone box with each pitch plotted, numbered and colored by result.
6. **Batter splits strip** — season AVG, AVG with runners in scoring position, OBP (dropped only if it needs an extra slow lookup per batter).

## Football (NFL and college)

- Possession header: who has the ball, down and distance, ball spot, red-zone flag, 2-minute warning flag.
- Field-position bar: a horizontal field with the ball marker and first-down marker.
- Current drive: plays, yards, time elapsed, how it started.
- Key players this game: quarterback line, leading rusher and receiver for the team with the ball.
- Timeouts left for both teams.

## Basketball

- Run tracker: current scoring run and who's on it, plus last-5-possessions swing.
- Quarter scoring strip and lead-change / largest-lead line.
- Hot hand: top scorer per team with live line, plus who's heating up in this quarter.
- Bonus / team-foul state per team and players in foul trouble.

## Hockey

- Strength state: even strength, power play or penalty kill, with time left on the penalty and who's serving it.
- Goalies: the goalie in net for each team with saves, shots against and save percentage.
- Shots on goal by period and current shot clock pressure.
- Empty net and pulled-goalie flag.

## When the game is final

The panel swaps to a game summary instead of disappearing: final line, scoring by period/inning/quarter, team leaders for that sport, and the single biggest moment of the game (pulled from the highlight detection already in the app).

## Headshots

Player headshots appear wherever the feed provides them, with initials as fallback.

## Refresh

The panel refreshes on its own about every 5 seconds while a game is live, as its own small request so it never waits on the play feed. It clears immediately on an inning/period change and stops polling when the game ends.

## Technical notes

- New `src/lib/live-situation.server.ts` with one adapter per league, following the existing `fast-live.server.ts` pattern (first-party feeds, no new keys):
  - MLB: `statsapi.mlb.com/api/v1.1/game/{gamePk}/feed/live` — count, outs, matchup, linescore offense (batter/onDeck/inHole, base runners), `playEvents` pitches with `pitchData.coordinates`.
  - NHL: `api-web.nhle.com/v1/gamecenter/{id}/play-by-play` and `/right-rail` — situation code, penalties, goalies, shots by period.
  - NBA: `cdn.nba.com/static/json/liveData/boxscore/boxscore_{gameId}.json` plus the existing scoreboard — leaders, team fouls, period scores; run tracking computed from stored plays.
  - NFL / NCAAF: existing ESPN summary already fetched by `sports-scores.server.ts` — `situation` (down/distance, yardLine, possession, isRedZone), `drives.current`, `leaders`, timeouts.
- Each adapter returns a normalized `SituationCard` discriminated union keyed by sport, so the UI has one entry point and the shape stays typed.
- Public server fn `getLiveSituation` in `src/lib/live-situation.functions.ts` (Live section is public, no auth), with a query wrapper in `src/lib/sports-scores-queries.ts` using a 5s `refetchInterval` gated on `status === "in"` and a one-shot fetch for `post`.
- Feed ids resolve from the stored `sports_games` row the same way `fetchFastPlays` does; the fn returns `null` when no usable id exists so the screen falls back to today's layout.
- New components under `src/components/live/situation/`: `index.tsx` (dispatcher + shared card shell), `mlb.tsx`, `football.tsx`, `basketball.tsx`, `hockey.tsx`, plus small shared pieces `base-diamond.tsx`, `strike-zone.tsx`, `field-bar.tsx`, `player-chip.tsx`, `final-summary.tsx`. Design tokens only — no hardcoded colors.
- Rendered in `src/routes/live.$gameId.tsx` between the scoreboard section and `PredictionPanel`.
- No database changes: live state is read through and never stored; the final summary reads stored plays and box score that already exist.

## Build order

1. Baseball panel end to end (feed adapter, server fn, components, wiring).
2. Football (NFL + college share one component).
3. Basketball, then hockey.
4. Final-game summary variant for all four.
