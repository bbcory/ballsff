# Park game: working notes (for whoever carries it on)

Plain-words doc: docs/park-game.md (rules, teams, the measured table). This page is what that one doesn't say.

## Where things are
- `src/lib/park/game/rules.ts`: the court's rules and everything sim.ts calls (`Park` state, `parkAfter` game end and loser's out,
  `parkUnturn` one basket, `parkIn` the check, `parkSteer` once a step: cleared?, the cage, extra people's sticks, style, the
  race after a fence block; `parkAir`, `parkSlam`, `parkBoard`).
- `brain.ts`: the computer for three. `parkOffense` (spots, cuts, movement when a man stands with it), `parkBall` (take-back, the
  set, `sees` = open man / cutter / go-to man / back to the person, then the arcade game's `cpuArcade`, then `waits` = shot
  choice and kick-outs, `release` = the thumb), `parkDefense` (scheme, deny and double the hot man, help on a drive, `rotate`).
- `teams.ts`: eight teams; `LEVEL(level)` turns a level into a Brain, each team overrides what makes it itself; `MATES` is the
  person's teammates; `testSquad()`.
- `game.ts`: `ParkGame`, people as seats, save/load, replay. `thumbs.ts`: `ParkThumb`, the scripted person (seat 0 only).
- Scripts: `scripts/park/play.ts` (win rates; `V=1` prints shots by kind), `trace.ts` (one game line by line), `worth.ts`,
  the test page `play.tsx` on port 5292 (5291 is the lead's server for Cory: never stop it).
- Shared files touched, all behind `this.park` / `s.park`: sim.ts (18 one-line hooks), court3d.ts (one condition),
  practice.tsx (board, hidden shot clock). The lead changed play.tsx on arcade-full (a `show()` that starts the page): keep it.

## How to check
- Short runs (under 10 s) directly: `bun scripts/park/play.ts all good 8 1`. Anything longer: `light.sh` for one simulation
  (4 minutes at most, so one skill per job), `heavy.sh` for test folders and the typecheck. Never while PAUSE is there.
- 8 games a cell is noise (plus or minus 35). Trust points a trip more than wins at that size; decide on 40 games.

## What the numbers taught
- A person's timed release is worth about 13 points of make chance, so his three is worth 1.3 to 1.45 whoever guards him.
  Defense in this engine cannot touch that. Hence `Brain.touch` (approved by the lead, three conditions: never better than
  the good test player, fixed for the game, said on the team's card).
- The computer's good shots are at the rim and open threes; a mid-range jumper is worth about 0.8. `waits` vetoes poor jumpers.
- The scripted "average" player shoots nearly as well as "good". They differ on defense. The dunk rule (nobody answers = good)
  is what pulled them 25 points apart.
- A hands-off person (never presses) loses about 4 to 22: the mates do not carry him.

## Tried, and it did nothing measurable
- A defender set in the lane on the ball's side who stays down (12-game checks, levels 5 to 8). Possibly because the set man
  is pushed or changes side and so is not "still" for 20 steps when the dunk arrives; not investigated.
- Doubling and denying the man who scores most of their baskets: it moves a few shots to the mates, not enough.
- Tighter pick-up beyond the arc while the ball is taken back: small.

## Balance: where it rests (Dec 25, late)
- The lead stopped the balance work on the teams. What sets the difficulty is the squad's own rating, `PARK_PAR` in squad.ts
  (the teams' men are about 85): at 85 good wins 76 to 96%, at 79 it is 92, 61, 49, 50 against teams 1, 4, 5, 8, at 75 it is
  83, 55, 35. About four and a half points of wins for a point of rating against the upper teams. It is at 81.
- Measured and taken out again, each over 100 games on teams 1, 4, 5, 8: the teams letting go of shots better (nothing for
  good); sitting on what a man keeps scoring with (hurt average, not good: he just scores the other way); going away from the
  defender who keeps stopping them (dropped by the lead whatever it did: it takes the ball out of the good player's hands);
  help when a man is broken down (the scripted player shoots in 0.6 s, a helper needs 0.9).
- Kept as plain fixes: a man standing in the lane at take-off stops a dunk (he used to be shoved and never counted), and every
  team guards the line. No more bodies in the lane than that: Cory wants dunks.
- Do NOT edit rules.ts, brain.ts, teams.ts or squad.ts while a measurement runs: each team is a new process and reads the files then.
- 40 games a cell is noise as big as what is being looked for. Use `park-100`-style runs: 100 games, teams 1, 4, 5, 8.

## Other chats that read this code
- Basketball animations (court3d.ts) reads `park.check` (`given`, `top`, `by`, `spots`), `park.still` and the `check` event
  (`T` is 60 to 72 steps). Keep those names.
- Park menu and outfits looks clothes up by player id: the stand-in is "you", a career player has his own id, the teammates
  are always "mate1" and "mate2".
- Park online owns the seats part of game.ts, `persons1` / `parkPin` in rules.ts and one line in sim.ts `pin()` (people on both teams).
- Career mode testing owns the Park page, src/components/park/play.tsx. `parkPicks()` and `parkSquadFor(slot | null)` are for it.

## Late on Dec 25
- The squad is at 81 and the lead has closed the balance until Cory speaks: good 92, 66, 58, 66 and average 86, 47, 37, 39
  against teams 1, 4, 5, 8 (100 games a cell).
- Every whistle is followed by the check now (a bump on the floor used to line the men up and go on). Found by calling a
  foul by hand on the page: sit down and look at things, it finds what tests don't.
- Several people in a squad: they take turns at the check (`park.tops`), and a computer teammate throws it to any person who
  called and is open (`park.calls`, read from the game's `call` events, so it needs nothing from the seats code). A person's
  call to another PERSON shows nowhere yet: Park online is asked to light it on the passer's phone.
- The slide: by a team on fire, or by anybody whose last move before the fall was timed with a freeze of 24 or more (`SLIDE.beat`); the `down` event says `slide: true`. 12 of 25 falls in 48 games, so once in four games: there is only half a fall a game. (My first count, "22 of 23", told slides by speed and an ordinary fall is fast too: wrong.) Was: about once in
  two games, which is nearly every fall, since there is only about half a fall a game.
- On fire a dunk is a basket or a block, never a plain miss (`parkSlam` answers before it looks at who jumped).
- My tools cannot hold a stick or swipe on a page, and cannot screenshot two courts at once. For "by hand" with two seats use
  a rules-level script with every seat pressing, and say so.

## The Old Gym, measured lightly (Dec 26)
- The other five have every rating moved by `GYM.lift` (5), and by one more or less from game to game (`GYM.vary`, five steps
  by the seed), fixed before the game. 40 games a cell: lift 4 good 85, average 48; lift 5 good 70, average 43; lift 6 good
  58, average 33. Kept 5. (Plus or minus 15 at 40 games.)
- Is the person left running along: no, with a scripted person who calls for it. He touches the ball on 86% of his side's
  trips, has it about a quarter of the time his side has it, takes half its shots, and his longest wait is about 7 seconds
  a game (8.3 the worst in 12 games). Not known: a person who never calls.

## Still open
- The Old Gym: five on five, the WHOLE floor, nothing taken back, to 21, pickup, no whistles for little things; the person is
  put on a team, two of his four being men from Park teams he has beaten. First version playable before anything is measured.
  The three-man brain does not stretch to five; the arcade game's own five-man play with `flow` is the place to start.
- The table at 81, and correcting the number if it is off.
- Three builds as different as can be (a shooter, a dunker, a big man) against team 4, and what each scored on, once the page has the pick.
- Looking at, on the court: the exchange that starts a game, the walk after a whistle, the slide, off the glass on fire, the flat block into the fence.
- A person's thumb for off the glass on fire (agree with Basketball gameplay).
- The Old Gym's five on five, if the lead says so: the three-man brain does not stretch to five by itself.

## Park football: the computer's teams (Dec 26, 2026)

`src/lib/park/football/brain/`, mine. No screen uses it, nothing in `rebuild/play` or in Football's files was changed, and the number of men comes from the rules everywhere.

- `men.ts`: a team's `kind` and `lean` as ratings. One step of a lean is `STEP` (2) points on the ratings behind that word (`BEHIND`).
- `mind.ts`: the level (how soon it sees, how well it reads, whether it remembers what worked) and the style (what its card promises), and its calls between downs.
- `passer.ts`: the team with the ball. Only the down's own doors: look at a man, throw, throw it away, slip the rusher.
- `free.ts`: the team without the ball: its free man, through the doors a person's thumb has.
- `game.ts`, `scripts/park/football-brain.ts`: one team against one modeled person, for measuring.

**First measurement, 40 games a team, a modeled person with plain equal men.** How often the person won:

| | 1 Night Class | 2 Last Bus | 3 Moving Day | 4 Crosswalk | 5 Cold Storage | 6 Double Parked | 7 Short Fuse | 8 Keyholders |
|---|---|---|---|---|---|---|---|---|
| average person | 98% | 50% | 85% | 33% | 73% | 73% | 30% | 48% |
| good person | 95% | 55% | 93% | 65% | 93% | 93% | 63% | 83% |

Games last 7 to 10 minutes. **It is not a ladder yet.** What a team does decides more than how well it thinks: throwing short and early (Crosswalk), sending the rusher every time it is allowed (Short Fuse) and speed going deep (Last Bus) each beat an average person, at any level. Nothing was tuned toward a ladder; that is the next job, and it has to come from the thinking and the styles, never from better odds.

**Second pass, 80 games a team (Dec 26).** The teams are measured in the order they really are (`LADDER` in `brain/mind.ts`; the teams file still has the first guess), and one rule of the passer changed: a team whose whole game is the quick throw doesn't wait for a better look (with the wait, Crosswalk lost 93 of 100 to an average person; without, it wins 71).

| | 1 Night Class | 2 Moving Day | 3 Cold Storage | 4 Double Parked | 5 Last Bus | 6 Crosswalk | 7 Short Fuse | 8 Keyholders |
|---|---|---|---|---|---|---|---|---|
| average person wins | 95% | 85% | 70% | 60% | 43% | 29% | 23% | 41% |
| good person wins | 96% | 94% | 95% | 83% | 58% | 48% | 64% | 79% |

Wanted: average about 85 down to 35, good about 95 down to 60. Close for 1 to 5. Crosswalk and Short Fuse are harder than the last team because the quick throw and the blitz are the two strongest things in the format; that is for the rules (Football gameplay), not for the teams. Left there on purpose: five or seven a side and one man all game are not chosen yet, and either changes every number. One run again: `bun scripts/park/football-brain.ts all average 80`.

**Third pass, 100 games a team (Dec 26).** The down has one new optional field, `think` (agreed with Football gameplay): a computer side's head, called first in every step; left out, the same seed is the same down (tested). An impatient team now throws once it has made up its mind, covered by then or not, and clings to the play's first man.

| | 1 Night Class | 2 Moving Day | 3 Cold Storage | 4 Double Parked | 5 Last Bus | 6 Crosswalk | 7 Short Fuse | 8 Keyholders |
|---|---|---|---|---|---|---|---|---|
| average person wins | 95% | 85% | 74% | 61% | 40% | 25% | 22% | 46% |
| good person wins | 95% | 95% | 94% | 84% | 62% | 47% | 63% | 79% |

- **The blitz keeps its promise.** A good person is sacked on 4% of downs by Short Fuse (an average one on 10%), scores on 70% of drives and wins 63 in 100.
- **The quick throw is the rules'.** Against a defender who never rushes and sits under the short throws (`sit`, the script's fifth word), Crosswalk still scores on 65% of drives. Making its passer careless did not bring it down.
- **Speed.** An average person scores on 42% of drives against Last Bus and 67% against Night Class, at 2 points a step.
