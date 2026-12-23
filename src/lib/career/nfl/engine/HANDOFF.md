# Career · Football engine — handoff

Owner: the Football engine chat (Prompt 1). Branch `claude/career-nfl-engine`, merged to main one part at a time.

## Status

| Part | What | State |
| --- | --- | --- |
| 1 | Builder tables for QB, RB, WR, TE, EDGE, LB, CB, S | **Done** (Dec 23, 2026) |
| 2 | Playing as one player: QB, RB, WR, CB | **First version done** (Dec 23, 2026). Audibles for a trusted quarterback added the same day. |
| 3 | Full game and Moments, handing back a `GameResult` | **Done** (Dec 23, 2026). |
| 4 | Badges (about 40, five rarities) working in the engine | **Done** (Dec 23, 2026): 35 skill badges and 13 signature abilities. |
| 5 | Animation unlocks and sets | **Done** (Dec 23, 2026): 33 sets in 10 slots, each looked at as a strip of frames. No hurdle (the engine has none). |
| 6 | Playing as one player: TE, EDGE, LB, S | **Done** (Dec 23, 2026): all four checked on screen and in tests. |
| 7 | Growth and wear numbers, checked by simulated careers | **Done** (Dec 23, 2026): 1,000 careers × 2 ways of playing × 48 starter builds, every check inside the PLAN.md targets. |

`src/components/career/nfl/engine/index.ts` exports a working `GameScreen` (it loads the field only when a game opens).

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

## Parts 2 and 3: a game as one player

**How to start a career game.** Render `GameScreen` from `src/components/career/nfl/engine` with a `GameAsk`
(`mode` "full" or "moments"). `us.roster` and `them.roster` are Rebuild `Player[]`. The career player does not have
to be in `us.roster`: he is added (or replaced, by id) at today's ratings from `ask.player.now`. `onDone` gets the
`GameResult`; `onQuit` means nothing counts. Without a screen (tests, scripts):
`new CareerSession(ask)`, then loop `beat = s.next()`, play `beat.down` (by hand, or `autoDown(beat.down, skill, rng)`),
`s.done(report)`, and `s.result()` at the end.

**Who keeps the game.** The league's own engine (`rebuild/sim.ts` `Game`), exactly as Jump In does it. It stops
before each snap; if the career player is on the field and the mode says he plays it, the down is played in the
game engine (`down.ts` `CareerDown` around `PlaySim`) and handed back as that snap's result. Every other snap the
league engine plays itself: that is the fast-forward, and it is why the score, his stat line and the box score
always agree. His stat line is read from the league's book and renamed to the contract's keys (`statsOf`), plus
`snaps`, `drop`, `prs` and `allow`, which the league doesn't keep.

**The pieces**

- `me.ts`: the career player as a Rebuild `Player`, and his team's lineup with him in it and without him. On the
  field he takes the spot his rating earns among the starters, or the last starting spot.
- `down.ts`: one down as one player. It moves everyone the person isn't (`cpuQuarterback` when he is a back or
  receiver, the whole offense when he is a defender, the ball carrier when it isn't him), watches, and grades.
- `session.ts`: the whole game, Full or Moments, and the `GameResult`.
- `auto.ts`: a scripted thumb (`skill` 0 to 1), for tests and the simulated-careers script.
- `src/components/career/nfl/engine/game.tsx`: the screen. It is Jump In's `PlayField` with its `career` prop on.

**Engine add-ons (all off unless a career game turns them on)**

- `rebuild/play/sim.ts`: `takeOff(id)`, `moveMe(dx, dy)`, `cut()`, `nextBreak()`, `userOff`. A back or receiver's
  feet belong to the person while the stick is held; let go and he runs the play. `cut()` pressed inside
  `CUT_GOOD` (0.32 s) of a break is worth +0.45 in the break battle, inside `CUT_PERFECT` (0.14 s) +0.9 and a
  faster exit; not pressed, −0.15. Running into a defender who matters is a block. `botRun` is now exported.
- `rebuild/gameday/play-field.tsx`: the `career` prop (`me`, `job`, `step`). Camera on him, a stick for his feet,
  a CUT button, auto-snap once `ready`, run controls only when the ball is his, no switching defenders.
- `stage3d.ts` / `overlay3d.ts` / `draw.ts`: `Overlay.me` (his ring and a pointer) and `Overlay.cut` (the gold
  mark where the next break is, with a ring closing on it).

**The grade is about him.** Each down gets a score from about −3 to +3 and one line of plain words:

- Quarterback: the read (was the man open when it left), the result, air yards. A sack inside 3.6 seconds is on
  the protection and scores 0; holding it longer is on him. A pick into coverage is −3.
- Back or receiver: getting open, cuts, catches, yards after, blocks held. Open and not thrown to is a plus. A
  drop only counts against him when he was open. Hit in the backfield before he could move scores 0.
- Defender: his man or his zone. Thrown away from tight coverage is a plus; catches allowed cost more the longer
  they go; tackles, sacks, breakups and picks are his.
- Game grade = 70 + 24 x (average score − the job's par). Par is what the scripted thumb averages: 0.75 for a
  quarterback, 0.65 for a back or receiver, 0.12 for a defender. So an ordinary game is a 70 at every position and
  about 0.6 a play better is an A. Snaps that were simulated are graded from the stat line.

**Numbers and why**

- `TUNE.clock = 20`: after each snap played by hand, 20 more seconds come off the clock (not inside the last
  2:30 of a half). A hand-played down gains more than the league's simulated snap, so a played game has about 48
  snaps a side instead of 65. That keeps stat lines near what the league's book gives the same player, and a full
  game takes about ten minutes. With the scripted thumb and a 92-overall 25-year-old: QB 33 for 38, about 380 yards
  (still high: the game engine's offense is generous, the same as in Jump In); RB 20 carries for 138; WR 10 for 131
  on 11 targets; CB 4.5 tackles, 3 breakups.
- Targets are capped by `fed()`: a receiver's fair share of throws is 20% plus 0.12% per point of `chem` (10% for
  a back, 16% for a tight end). Past 115% of it the quarterback goes through his other reads first.
- `chem` 85+ makes him the first look, 55 to 85 the second. `chem` 70+ earns a throw on a contested (yellow) ring.
- `trust` gives a quarterback choices: under 35 the play is sent in, 35 to 65 he picks from two, above that from three.
- Moments: 4, 5 or 6 by seed, each up to three snaps: the opening drive, third and 2 to 10, the red zone, the last
  two minutes of a half, a one-score fourth quarter. Spread across the game.
- A backup plays `role.share` of his unit's drives (picked per drive from the seed).
- Wear per game: 0.07 a hit plus 0.008 a snap, capped at 10. A 20-carry back is about 2.3, a quarterback 0.5.
- Injury: a roll from the hits he took, at most 6% a game, 1 to 4 weeks. Never from the story.
- `GameResult.moments` uses `game.big` for a late score or a pick; `td`, `long`, `sack`, `ff` are extra keys.
- `GameResult` also carries `feats` (things he did, counted: `rec.catch`, `run.broken`, `def.pd`…). `badgeXp` is
  worked out from them; the contract doesn't list `feats`, so read it as optional.

## Part 4: badges (`badges.ts`)

`engine.badges` = 35 skill badges + 13 signature abilities. Character badges are the core's.

- **One badge, one number.** Each skill badge is a "perk": one number the game engine reads (`PlaySim.pk`). `PERKS`
  in `badges.ts` says in a line what each one is; each rarity's `text` says the exact value ("+3.5 points on a
  juke"). Values run from small (Bronze) to about four times that (Legend): a Legend juke is +8.5 points of missed
  tackle, a Legend Pocket Poise keeps 45% of the accuracy pressure takes away.
- **Requirements.** The gating rating at 68 / 76 / 84 / 90 / 95, a second rating 10 under that, and a body for a
  few (Truck Stick Gold needs 215 lb, Mine Elite needs 6'1", Jam Elite needs 31.5" arms).
- **Earned by doing it.** `xpFrom(pos, feats)`: every badge lists the things that fill it (a contested catch is 3
  toward Mine, a forced fumble 8 toward Hit Stick). Rarities at 15 / 50 / 120 / 260 / 500. Loadout cost 1 to 5.
- **Sim games.** `engine.simBadgeXp(pos, stats)` gives about 60% of the same progress from a stat line.
- **In a game.** The career player's equipped badges (`perksOf`) and every real player's best five from his ratings
  (`perksOfReal`, players 74 overall and up) go to the engine as `PlayOptions.perks`. When one of his own badges
  decides something the engine says `perk:<key>:<id>`, the screen flashes the badge's name over him, and
  `GameResult.fired` counts it for the list after the game.
- **Signature abilities.** The 13 from `rebuild/play/stars.ts` that fit these positions, ids `sig-<ability>`. He picks
  one (`player.sig`). It charges from his good plays (`HEAT_PER_POINT` = 0.2 a point of play score, about five good
  plays), then it is on for 2 / 3 / 4 / 5 / 6 snaps by rarity and starts again from empty. Progress for every
  signature badge at his position comes from good (0.5) and great (1.5) plays.
- **Real players.** `badgesOf(pos, ratings, body)` gives every badge their ratings reach, up to Elite. Legend is
  only for careers.
- **Builder markers.** `table.unlocks(k)` now lists Bronze, Gold and Legend of each badge gated by that rating.

Engine add-ons for this (inert without `perks` / `abilities`): `PlayOptions.perks`, `PlayOptions.abilities`,
`pk`, `fire` in `rebuild/play/sim.ts`; `PERK_TAGS` in `rebuild/gameday/draw.ts`.

## Part 5: animation sets (`anims.ts`)

`engine.anims` = 33 sets in 10 slots. A set changes how a move looks, never what it does.

| Slot | Sets (rating that opens it) |
| --- | --- |
| `juke` | Side step · Jab step (elu 72) · Dead leg (elu 82, agi 76) · Hesitation (elu 90, agi 84) |
| `spin` | Spin · Tight spin (agi 80) · Jump spin (agi 90, elu 84, 225 lb or less) |
| `power` | Lower the shoulder · Stiff arm (str 78) |
| `dive` | Dive · Over the top (agi 80, spd 78) |
| `catch` | Two hands · One hand (cth 86) · High point (cit 84, 6'1" and up) · Toe drag (agi 82, cth 80) |
| `throw` | Over the top · Quick release (ths 80) · Sidearm (tor 84) · Full windup (thp 90) |
| `rush` | Rip · Swim (prf 78) · Bull rush (prp 80, str 78) · Spin move (prf 88, agi 80) |
| `tackle` | Diving tackle · Wrap up (tak 76) · Big hit (tak 84, str 78) |
| `cover` | One hand · Two hands (bsk 80) |
| `td` (free) | Spike · Flex · Dance · Point to the sky · Salute |

- Ids are `<slot>-<version>` (`juke-dead`); the plain one in each slot is `<slot>-plain` and needs nothing.
  `player.anims[slot] = id`. `animsOf(player)` gives the engine what he has picked and still has the ratings for.
- Each set also carries `positions` (who it is for). The contract's `AnimSet` has no such field: the Player screen
  should hide sets whose `positions` leave his out (asked in REQUESTS.md).
- The engine: `Stage.anims` (player id → slot → version) set through PlayField's `career.anims`; `Rig.start(kind,
  seconds, dir, version)`; `Rig.catchStyle`. Pass-rush moves are new for everyone: a rusher who beats his blocker
  now shows a rip (or his own move) at that moment.
- How the sets were looked at: `scripts/clips.md`.
- Not built: hurdles, press-at-the-line and break-on-the-ball sets (the plan lists them). The engine has no hurdle,
  and the press is decided in one instant with nothing to draw yet.
- `table.unlocks(k)` now also lists the sets a rating opens.

## Part 6: tight end, edge, linebacker, safety

Same game screen and the same down wrapper as the first four. What each one does on a snap:

- **TE**: a receiver's controls (his own stick, CUT on the break, CATCH) on pass plays he has a route on; on runs
  and when kept in he blocks and is graded on the block (`blk` growth).
- **EDGE**: lined up on the edge with "Beat your blocker": Jump In's own rusher controls. Pressures, sacks and
  run stops are graded; `rush` and `rund` grow.
- **LB / S**: Jump In's defender controls in his zone or on his man, SWAT and PICK on the throw. `cov`, `rund`,
  `ball` grow, and `rush` when he is sent.
- Checked on screen (two snaps each, screenshots looked at) and by `session.test.ts` (a Moments game each).
- An edge rusher is only offered SWAT / PICK when the pass is coming down within 5 yards of him.

## Part 7: growth and wear (`growth.ts`, `scripts/careers.ts`)

What grows what:

- Every snap he plays pays a little into the groups of his job (`down.ts`), and what he does on it pays more:
  completions pay `pass` (deep ones and throws on the move pay `arm`), carries `run`, catches and open routes
  `rec`, held blocks `blk`, pressures and sacks `rush`, tackles and stops `rund`, tight coverage `cov`, hands on the
  ball `ball`. Anything at full speed pays `phy`; the right read pays `men`.
- The game's total is then multiplied by two things in `session.ts`:
  - `playQuality(grade)`: a grade of 85 or better keeps all of it, a 70 keeps 45%, a bad game 25%.
  - `GAIN[pos][group]`: the size of each group for the position, worked out by the script.
- The core then applies age (`growth.age`): full speed through 23, sliding to 60% at 27, 45% at 30, 20% late.
- **The body** (speed, acceleration, agility, strength) fades by the `FADE` table: a running back from 28 (2 a year,
  10 down at 32, then 3 a year after 34), WR / CB / EDGE / LB / S from 31 (2, 2.5, 3, 3, then 3.5), tight end from 32,
  quarterback from 32 (his legs; his arm and reads hold). From that age games stop paying `phy`.
  **In a real career this only shows once two other files change** (REQUESTS.md, with the exact lines): the core's
  `birthday` has to lower the ceiling with the rating, and the world's Sim has to use `simGrowth`. Without them
  training buys the fade straight back and every position holds its peak to 35.
- **Sim games**: `engine.simGrowth(pos, age, grade, share)` hands a simulated game the growth of a played one
  (`PER_GAME` in `growth.ts` × quality × `GAIN`). The world's Sim has to call it (asked in REQUESTS.md); until it
  does, simmed careers grow on the world's own scale, which is much faster than these numbers.
- **Wear** per game = hits taken × 0.07 + snaps × 0.008, capped at 10. Measured per game: QB 0.5, RB 2.4, WR 1.1,
  TE 1.0, EDGE 0.6, LB 0.9, CB 0.6, S 0.8. Injury chance per game = hits × 0.16% × (1 + his wear / 60), never over 6%.

The check (`bun src/lib/career/nfl/engine/scripts/careers.ts check 1000`): for each of the 48 starter builds,
1,000 careers played well (grade 85 ± 7) and 1,000 played average (70 ± 7), high school to 35, growth and birthdays
through the core's own `growFrom`, `place` and `birthday`. Result on Dec 23, 2026, all 144 checks inside the targets:

| Target in PLAN.md | Result |
| --- | --- |
| Well played reaches its ceilings around 26 | Within a point of ceiling overall at 26 for 42 builds, 25 for 2, 27 for 4 |
| Average played is about 85% of the way at 26 | 80% to 90% by build, middle 85% |
| Well-built, well-played peak 90–95 | 90 to 94 (99 needs breakthroughs) |
| No build's median peak more than 2 from the others at its position | Biggest gap at a position: 1.5 from the middle |
| Body 6–12 down by 34 | RB 12, WR / CB / EDGE / LB / S 11, TE 9, QB 6 |

What the script assumes, because it is not mine to decide:

- Training: one training point a week in season and six each offseason, put where he is furthest from his
  ceiling, the same for a good and an average player. If the world hands out many more than that, careers finish
  earlier: rerun `solve` (it prints a new `GAIN`) after changing the number at the top of `career()`.
- Training points never go into speed, acceleration, agility or strength once the body has started to go. The
  core's `place` does allow that today, and a player who spent every point there could hold most of the fade
  off. Asked of Main in REQUESTS.md.
- The scripted thumb plays about a 68 whatever skill it is given, so "well played" is modeled as the grade, not
  by playing thousands of real games. `measure` (slow, real games) rewrites `scripts/measured.json`, which holds
  what one real game hands out per position; `solve` and the check read it.
- Rerun `measure` → `solve` → check after changing what a down pays (`down.ts`), the group shares, or the core's
  cost of a point (`need` in `career/math.ts`).

## Fine-tuning, Dec 23, 2026

- **Hand-played stat lines.** `TUNE.ease` is now −1 for a quarterback, back or receiver (0 for a defender) and
  receivers' fair share of throws (`fed`) is smaller. Scripted thumb, starters rated 87 to 89, per game: QB 28/36 for
  290 (was 31/36 for 333), RB 20 for 94 (was 21 for 115), WR 8 catches (was 9.5), TE 8 for 90 (was 10 for 108). Scores
  went from about 33-18 to about 24-20. `PAR` was moved so an ordinary game is still about a 70, and `GAIN` was
  measured and solved again.
- **At the line.** A quarterback's coach trust opens the tools of Jump In's own bar (`TRUST_AT` in `session.ts`):
  flip 35, audible 45, motion 55, hot routes 65, protection 75. Below 35 he runs what is sent in.
- `autoDown` allows 40 seconds a down (an 89-yard interception return took 18 and tripped the old limit; only
  scripts and tests used it).

## Decisions worth knowing

- Receivers' route running (`rte`) is on the running back's table even though Rebuild's own running backs don't
  carry it: the game engine reads it for any player who runs a route.
- A few attributes on the defensive tables (`prf` on a linebacker, `bli` on a corner, `zon`/`bsk` on an edge) are
  ones Rebuild doesn't list for the position. They are harmless there and the game engine reads them.

- Fourth downs, kicks and timeouts are the coach's. The career player is never asked.
- The camera and controls for a quarterback and for a defender are Jump In's own; only backs and receivers got new
  controls. A defender can't switch players.

## Commands

- Tests: `bunx vitest run src/lib/career`
- Growth check: `bun src/lib/career/nfl/engine/scripts/careers.ts check 1000` (`measure`, then `solve`, to remake the numbers)
- Tune the pool: `bun src/lib/career/nfl/engine/scripts/tune.ts`
- Remake "plays like": `bun src/lib/career/nfl/engine/scripts/like.ts`
