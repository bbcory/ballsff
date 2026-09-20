# Rebuild player lines from expected production

## What's wrong today

The player lines on a game screen are not projections at all. They are pulled from ESPN's "leaders" block for that game and divided by games played, which produces two bad outcomes:

- Whoever happened to lead a stat last week becomes the line holder, so a quarterback shows up as the team's rushing-yards line (Cleveland: Deshaun Watson, rushing yards 30).
- Early in a season, one big game divided by one or two games played makes absurd numbers (Jordan Love, passing yards 387).

We already store every player's per-game stat line, with position, in our own database. That is a far better base than ESPN's leader block.

## What it becomes

For each game, a small set of lines — at most four, two per team — each on the right player for the stat:

- Football: quarterback passing yards, lead running back rushing yards, top receiver receiving yards. A quarterback can never hold a rushing line, a receiver can never hold a passing line.
- Basketball: points for the team's top two scorers.
- Hockey: shots on goal for the top skater.
- Baseball: strikeouts for the listed pitcher, hits for the top batter.

The number itself becomes an expectation rather than a raw average:

- Recency-weighted average of that player's last games (most recent games count more), not a single game and not a flat season divide.
- Requires enough real games; players with one or two appearances are skipped rather than extrapolated.
- Clamped to sane ranges per stat (for example passing yards stay within a realistic band, rushing yards for a back within another), so no 387-yard line can ever post.
- Rounded to a half number, with the subtitle saying what it's based on ("last 6 games") instead of "season pace".

Anyone without enough history simply doesn't get a line — fewer, better lines beats a full board of nonsense.

## Technical detail

- New shared module `src/lib/player-lines.server.ts`: reads `player_game_scores` (position, stat_line, game_date) for the two team codes in a game over a recent window, groups by athlete, applies recency weights, picks the stat by position (not by who led), applies per-stat floors/ceilings and minimum-games rules, and returns at most one line per player and per stat category per team.
- `src/lib/predictions.server.ts` (`listMarkets`): drops the ESPN `summary.leaders` fetch and the `gamesPlayed`/season-pace math; calls the new module. Winner and total markets are unchanged. `propKey` format `player:<athleteId>:<statKey>` stays the same so existing picks and grading keep working.
- `src/lib/predict.server.ts` (`starProps` / `syncSlate`): uses the same module so the Predict board and the game screen agree on the player and the number. `propStat` position guessing is removed.
- Grading is untouched — the same box-score stat keys are settled.
- Stale markets already posted with bad lines: refreshed on the next slate sync; existing pending picks on them are left alone and will still settle against the real stat.

## Out of scope

Live in-game props, winner/total markets, and the points economy are unchanged.
