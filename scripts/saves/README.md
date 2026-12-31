# Old saves in a new version

LAUNCH.md, "Old saves": franchises and careers made by the version that is live must open in the one about to go out.

```
bash scripts/saves/run.sh <live commit> <new commit>            # all six parts
bash scripts/saves/run.sh <live commit> <new commit> career-nfl  # one part
```

Parts: `career-nfl`, `career-nba` (school, college, draft night, pro mid-season, pro summer, a game left at college and as a pro); `nfl`, `nba`, `mlb`,
`nhl` (a franchise mid-season, in the summer, and with a game left half played). On GitHub, one job a part, each job line `bash scripts/saves/run.sh …`.

Each `ROW` says: loads | nothing lost | one step further | resume. `DIFFERS` names what changed; `FAIL` says what broke.

What it does not do: it never draws a screen. It goes through the same code the screens use (the stores, their migrations, the game engines) on a
stand-in phone in memory (`shim.ts`), with made-up players.

## A half played game

`half-nfl`, `half-nba`, `half-franchise` (basketball), `half-nflf` (football franchise by hand: Jump In and called games), `half-park` (not among the six): the old code plays part of a game and finishes it, the new code finishes the same kept
game with the same thumb; every play and the score must be the same.
(`half-nflf` gives a kneel's yard back to the new code's team box first: since next-11 it comes off the team's rushing and total yards too, on purpose.) A rule that changes a game has to be marked in the kept game, set only when one starts.
