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

## Next three steps (agreed with the lead)
Targets: good 55 to 65% against teams 5 to 8 and 70 to 80% against 1 to 4; average 40 to 50% in the middle and about 60%
against team 1; each step up a little harder. Dunks nobody answers must still go in: fewer free runs, not more misses.
1. Force him to the help, and the helper set BEFORE the drive. Check with `V=1` that the squad's dunks made a game fall
   (about 4.5 now against teams 7 and 8) while "them" stays.
2. The top teams run their best play every trip (their offense is about 1.05 a trip against a good defender, 1.3 against an average one).
3. Even out the ladder: Quick Hands gambles too much; Sunday Shift is too strong against a weak defender.

## Still open
- Fire and the block into the fence had not been seen on the page when this was written.
- Walking to the check waits for its move (Basketball animations).
- Second and third seat: tested, never played by hand. picture()/apply() for far phones: Park online uses HostLink over `.sim`.
