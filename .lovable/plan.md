# A real baseball situation panel on the live game screen

Right now an MLB game page shows the score, a one-line situation string and the play feed. This adds a live "what's happening right now" panel like the one in your screenshot.

## Must-have (red circles)

A situation card that sits under the scoreboard on MLB games that are in progress:

1. **At-bat header** — count ("1 ball, 2 strikes"), outs, current batter with today's line and average, current pitcher with innings pitched, strikeouts and pitch count.
2. **Pitch sequence** — the pitches of the current at-bat, newest first, each numbered with result (Ball / Called strike / Swinging strike / Foul / In play), pitch type and velocity.
3. **Base diamond** — a small diamond showing which bases are occupied, with the runner on each base (headshot where available, otherwise initials).
4. **On deck / in the hole** — the next two hitters with headshot, today's line and average.

The card only appears for live baseball games. When the game ends or hasn't started, the screen looks exactly like it does today.

## Nice-to-have (blue circles)

5. **Pitch location plot** — a strike-zone box with each pitch of the at-bat plotted and numbered, colored by result. Included: the same feed already carries the coordinates.
6. **Situational splits strip** — three small cards for the batter (e.g. season AVG, AVG with runners in scoring position, OBP). Included if the batter's split stats come back from the feed on the first try; if they need a second slow lookup per batter, this one gets dropped rather than slowing the page.

Not included: the betting markets row, reactions/comments, and win-probability bar at the bottom of the screenshot.

## Refresh behaviour

The panel refreshes on its own every ~5 seconds while the game is live (its own small request, so it never waits on the play feed), and clears instantly when the half-inning changes.

## Technical notes

- New `src/lib/mlb-situation.server.ts` reading `statsapi.mlb.com/api/v1.1/game/{gamePk}/feed/live` — the same first-party source `fast-live.server.ts` already uses, so no new provider or key. It returns a normalized shape: count, outs, half-inning, batter/pitcher summaries, `bases: {first,second,third}`, `onDeck`, `inHole`, `pitches[]` (index, result, type, velocity, `x`/`z` coordinates), and optional batter splits from `feed.gameData` / boxscore season stats.
- Public server fn `getMlbSituation` in a new `src/lib/mlb-situation.functions.ts` (no auth; the whole Live section is public), plus a query wrapper in `src/lib/sports-scores-queries.ts` with a 5s `refetchInterval` gated on `status === "in"`.
- Feed id: the MLB gamePk. `sports_games` already stores the fast-feed id used by `fetchFastPlays`; the server fn resolves it from the stored game row, and returns `null` when the sport isn't MLB or no gamePk exists.
- New presentational components under `src/components/live/`: `mlb-situation.tsx` (card shell + at-bat header + splits strip), `base-diamond.tsx`, `pitch-list.tsx`, `strike-zone.tsx`. All use existing design tokens (`surface-2`, `border`, `primary`, `destructive`) — no hardcoded colors.
- Rendered in `src/routes/live.$gameId.tsx` between the scoreboard section and `PredictionPanel`, guarded by `sport === "mlb" && game.status === "in"`.
- No database changes: this is live-only state, read straight through and never stored.
