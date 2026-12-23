# Career · Football engine — handoff

Owner: the Football engine chat (Prompt 1). Branch `claude/career-nfl-engine`, merged to main one part at a time.

## Status

| Part | What | State |
| --- | --- | --- |
| 1 | Builder tables for QB, RB, WR, TE, EDGE, LB, CB, S | **Done** (Dec 23, 2026) |
| 2 | Playing as one player: QB, RB, WR, CB | Not started |
| 3 | Full game and Moments, handing back a `GameResult` | Not started |
| 4 | Badges (about 40, five rarities) working in the engine | Not started (`engine.badges` is `[]`) |
| 5 | Animation unlocks and sets | Not started (`engine.anims` is `[]`) |
| 6 | Playing as one player: TE, EDGE, LB, S | Not started |
| 7 | Growth and wear numbers, checked by simulated careers | First numbers in `growth.ts`; the check script is not written |

`src/components/career/nfl/engine/index.ts` still exports `GameScreen = null`.

## Part 1: the builder tables (`tables.ts`)

`engine.tables[pos]` is a `BuilderTable` for each of the eight positions. All eight are made by one function from
the `SPECS` list, so the rules are the same everywhere.

**For the builder screen (main chat).** Besides the contract's functions, three helpers are exported from
`src/lib/career/nfl/engine/tables.ts`. The contract leaves links to the screen; these do the sums so both sides agree:

- `floorsOf(table, build)` → every attribute's floor with links counted (raising `a` lifts `b`'s floor by `ratio`
  for each point `a` is above its own floor, never past `b`'s maximum).
- `spentOf(table, build)` → points spent. A point a link gave for free is not charged.
- `tidy(table, build)` → the same build made legal (whole numbers, each ceiling between its linked floor and the
  body's maximum). Call it after a body change: maximums move with the body.

Basketball's tables don't have to match these; if the shared screen wants one version for both sports, ask in
`REQUESTS.md` and I'll move them where you want.

**The numbers and why**

- **Scale.** Rebuild's own 25 to 99, and `overall` is Rebuild's own `ovrFrom`, so a created 85 means what a real 85 means.
- **Floor.** 47 to 57: 52, plus or minus 5 for how well the body suits the attribute.
- **Maximum.** 99 for anything that isn't about size (awareness, vision, poise). For the rest, 95 plus or minus 7 by
  body: the ideal body reaches 99, the worst about 88. Height, weight and arm each pull on an attribute by the
  `LEAN` table (speed hates weight, contested catch loves height and arm, press loves arm, and so on).
- **Cost.** One step costs `1 + ((rating − 50) / 10)² × 0.35` points: about 1.3 at 60, 2.4 at 70, 4.2 at 80, 6.6 at
  90, 9.4 at 99. Times how much the attribute counts toward the overall (`0.35 + 6.5 × its overall weight`, so
  flavor attributes are cheap), times the body (20% cheaper at the ideal body, 20% dearer at the worst), times the
  position's `scale`.
- **Pool.** 1000 points at every position. `scale` is tuned per position (`scripts/tune.ts`) so the best build the
  pool can buy is a 95 ceiling everywhere. The 48 starter builds land between 90 and 94, and within 4 of each
  other at a position. 99 is not reachable from the builder: that takes breakthroughs.
- **Links.** Speed lifts acceleration (0.4), acceleration lifts agility (0.3), plus three per position.
- **Archetype.** Each position has four or five facets (for a quarterback: pocket, arm, run, mind). The facet pushed
  hardest gives the name ("Gunslinger"); if a second is within 80% of it, the name has two parts ("Cerebral
  Gunslinger"); if everything is pushed about the same it's the position's plain name ("Complete Receiver").
- **Starts.** `start(build, age)`: a senior in high school (18) has half his athleticism and a fifth of his skill
  above the floor, which is a 56 to 63 overall for the starter builds; everything by 26 (the test drive).
- **Plays like.** `like-data.ts` is made from the Rebuild pack by `scripts/like.ts` (top 20 to 28 real players a
  position, with the app's own ratings). The match is on the shape of the ratings plus height and weight. Run the
  script again after a new pack.
- **Unlock markers.** `unlocks(k)` reads `UNLOCKS` in `tables.ts`, which is empty until Parts 4 and 5 fill it.

**Growth (first numbers, `growth.ts`).** Eleven growth groups (`phy`, `men`, `pass`, `arm`, `run`, `rec`, `blk`,
`rush`, `rund`, `cov`, `ball`), each a set of shares over attributes. `age()`: full speed through 23, slowing to 27,
steady to 30, a trickle after. The body starts to go at 27 for a running back, 29 for a quarterback, 28 for
everyone else, and loses 7 to 11 points by 34. These will move when the simulated-careers script exists (Part 7).

## Decisions worth knowing

- Receivers' route running (`rte`) is on the running back's table even though Rebuild's own running backs don't
  carry it: the game engine reads it for any player who runs a route.
- A few attributes on the defensive tables (`prf` on a linebacker, `bli` on a corner, `zon`/`bsk` on an edge) are
  ones Rebuild doesn't list for the position. They are harmless there and the game engine reads them.

## Commands

- Tests: `bunx vitest run src/lib/career`
- Tune the pool: `bun src/lib/career/nfl/engine/scripts/tune.ts`
- Remake "plays like": `bun src/lib/career/nfl/engine/scripts/like.ts`
