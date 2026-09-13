# Live game tracking on every player row

Make the app read like ESPN's live matchup: you can tell at a glance who is on the field right now, what they have done so far today, what the real NFL score and clock are, and when their team is threatening to score.

## What you will see

**Player is playing right now**
- A live indicator (pulsing dot) and a lifted, highlighted row so active players stand out from players who have finished or have not started.
- Real game context on the row: `CIN 17-14 · Q3 4:12`.
- Finished players read `Final`, players yet to play read the kickoff time and opponent (`@ TB 4:25p`), bye reads `BYE`.

**Position-aware stat line**
One compact line per player, showing only stats that matter for that position:
- QB: pass yds / pass TD / INT, plus rush yds and rush TD when nonzero
- RB: carries, rush yds, rush TD, plus receptions and rec yds when nonzero
- WR / TE: receptions, rec yds, rec TD, plus rush yds when nonzero
- K: FG made/attempted, XP made
- D/ST: points allowed, sacks, turnovers, defensive TD
Zero-stat categories are dropped so the line never pads with `0`.

**Red zone**
When a player's team has the ball inside the opponent's 20, every player from that team glows red with a small "RZ" tag. The live feed reports red zone at the team level, not per player, which matches how ESPN shows it.

**Refresh**
Everything refreshes on a 20-second cycle while any game of the week is in progress, and falls back to a slow cycle when nothing is live. Points, stat lines, game clock, scores, live projections and red-zone state all move together.

**Where it applies**
Matchup screen, My Team / roster, the scoreboard list, and the home matchup card — anywhere a player is listed.

## Technical detail

**Data layer**
- Migration `0015_live_game_situation.sql`: add `is_red_zone boolean`, `down_distance text`, `possession_text text`, `short_detail text` to `nfl_games`.
- `src/lib/nfl-live.server.ts`: capture `competitions[0].situation.isRedZone`, `downDistanceText`, `possessionText` and `status.type.shortDetail` from the scoreboard feed; drop the sync throttle from 20s to 15s so a 20s client poll always sees fresh rows. Extend `TeamGameState` with `isRedZone`, `homeScore`, `awayScore`, `homeTeam`, `awayTeam`, `downDistance`.
- `src/lib/lineup.server.ts`: extend `PlayerRow` with `homeScore`, `awayScore`, `gameTeams`, `isRedZone` (true only when that player's team holds possession in the red zone), `statLine: string` and `statParts: Array<{label,value}>`. Build the stat line from the already-cached `player_stats.stats_json` via a new position-aware formatter.

**Formatter**
- New `src/lib/stat-line.ts` (client-safe, pure): `formatStatLine(stats, position)` returning ordered, nonzero-filtered parts. Shared by matchup rows, roster rows and the player card so one rule governs everywhere.

**UI**
- New `src/components/league/live-player-row.tsx` wrapping avatar, name, slot, live dot, red-zone tag, stat line, game-context line and points. Used by `scores.$week.$home.tsx`, `roster.tsx`, `scores.index.tsx` and the home matchup card so the treatment is identical in all four places.
- `src/lib/grade-tone.ts` gains live/red-zone tone helpers so colors stay centralized (no hardcoded color utilities).
- Layout stays inside 360px: stat line truncates with ellipsis before the points column ever shifts.

**Polling**
- `src/lib/engine-queries.ts`: change the live interval from 12s to 20s, keep 120s idle, and add the same `livePoll` to the roster and player-detail queries so every surface updates on one cadence.

**Verification**
Typecheck and build, then an authenticated browser pass at 360px and 402px confirming: live rows render the dot and stat line, a finished game reads Final, no horizontal overflow, and the row refreshes without full-page flicker.
