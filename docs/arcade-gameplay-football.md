# Arcade football: how it plays

Cory, Dec 25, 2026: "gameplay for football is solid but it could def use a lot of work", and "a lot of our gameplay mechanics
could be reworked to match this new arcade style … that would also just make the game more fun in general".

It is one option on a down, `PlayOptions.arcade`, off unless a screen passes it. Off, a down is exactly what it was
(`bun scripts/gameday/same.ts` prints a fingerprint of 2,094 downs; it must not change). Passing (aim, rings, promises, ball
speeds), the routes and the 63 plays are untouched.

## The idea
Every down should ask you something you can read, on both sides, and answer you at once.
**Read, then time it.** Three rules hold everywhere:
1. The game shows you what is coming (a word and a shape over the man).
2. The right button beats it. The wrong one is worse than none.
3. Later is better. Pressing just before contact is perfect; early is good; mashing wears off.

Ratings decide how much a right, well-timed press is worth, so a star still feels like a star and a slow back is still slow.

## With the ball
The nearest free tackler shows how he is coming about half a second before he arrives.
| Shown | What he is doing | Beats him | Helps |
|---|---|---|---|
| ▲ LOW | diving at the legs | HURDLE | spin, juke |
| ■ SQUARE | broken down in front of you | JUKE | spin, power |
| ● SIDE | coming across or from behind | POWER (a stiff arm) | spin |

- The same shape is on the button that beats it. SPIN helps against everything and is never the best.
- Perfect timing: he whiffs, you keep your speed and get a burst. Good: you get through and lose a step.
- Hurdling a man who is standing up is how you get flipped, and can lose the ball.
- Each move makes the next one weaker for a couple of seconds, the same move again weaker still, and each costs a step.
- POWER into a man who is square lowers the shoulder: a big back can, a small one can't.
- DIVE takes the hurdle's button near the goal line; a quarterback who has taken off gets SLIDE. A flick down still does both.

## Passing
Unchanged, plus two things.
- **DODGE** shows up when a free rusher is about to hit your quarterback. Timed, the rusher flies by. The second one in a down is worth half.
- **The catch**: three buttons. GO UP wins it in a crowd but you come down where you are, RUN takes it in stride when you're open,
  CATCH (or a tap anywhere) is the safe one. Press as the ring closes.

## Defense
You start as the middle linebacker unless you have chosen someone else: he is in every play. Nothing switches you by itself
(Cory: "i don't like the auto switch"); SWITCH glows when a teammate is clearly closer to the ball.
- **Before the throw**, in coverage: a gold line shows who the quarterback is looking at. JUMP breaks on that route. Right, and
  you are sitting on it when the ball comes. Wrong, and you left somebody open. Once every couple of seconds.
- **Blocked**: read how the blocker is set (back on his heels, overset outside, square and leaning) and pick BULL, INSIDE or
  SPEED. The right one gets you off in a beat, the wrong one costs you. Works for a lineman rushing the passer and for a linebacker on a run.
- **Ball in the air**: your man goes to the spot by himself unless you steer him away. SWAT or PICK as the ring closes.
- **The hit**: a runner about to meet you shows CUT or POWER. WRAP beats a cut, HIT beats power. A timed HIT on the right man
  puts him on his back and can jar the ball loose; a HIT on a man who cuts is a whiff, and you're on the ground.

## The meter
Both sides have one, and it fills only by doing things: beating a tackler, a timed catch, a perfect ball, a big hit, a swat, a
sack, winning a block, jumping a route. Turnovers and touchdowns against you drain it. When it's full, **FIRE** lights up: tap
it before the snap or during the down. For that one down your side is on fire (offense: a step faster, moves and contested
catches work better; defense: blocks come off sooner, hits are heavier, reads quicker). Then it is empty again. The computer
has one too and uses it on third and fourth downs and near the goal line. About once every eight to twelve downs.

## Between downs
After a result the next call comes up by itself in under two seconds (a tap goes at once, a replay or a change of possession waits).
In a career game, when nothing the person can do matters any more (the ball is out of his hands and far away), the rest of the
down runs at one and a half speed.

## For whoever changes this next
- Every number is in `src/lib/rebuild/play/arcade.ts` (`ARC`, `EARN`, `FIRE`, `BEATS`). `PlaySim.arc` guards every branch in `sim.ts`.
- Off must stay bit for bit the same: run `same.ts` before and after touching `sim.ts`. No new dice outside `arc`, not even a thrown-away one.
- What a tackler shows (`Ent.how`, `sim.duel`) is what he does. He never changes his mind.
- Later is better for every press, and too early is ignored or weak. `makeMove` tires, so a mashed button stays worse than reading
  (`arcade.test.ts`, with the scripted people in `thumbs.ts`).
- Meters live outside the down: `save.call.heat` (franchise), `CareerSession.arcade`, `MatchState.heat` (online). A result carries
  them (`PlayResult.heat`), in arcade only.
- Numbers: `scripts/gameday/arcade-bench.ts` (downs), `arcade-season.ts` (whole games), `arcade-play.html` (play it, no backend).

## Moves this could use
The stage gets these events. Hurdle and stiff arm already use moves in the pack; for the rest an older move stands in.
Contact comes at the end of each press window, so a pose has to read within its first 0.12 s.
| Event | Who | Name | Seconds | Must show |
|---|---|---|---|---|
| `hurdle` | runner | arcHurdle | 0.45 | up and over a man at knee height, half today's height, stays in the picture |
| `stiff` | runner | arcStiff L/R | 0.42 | long straight arm to the side he comes from, still running |
| `beat:<move>:<runner>:<tackler>:2` | tackler | arcWhiff low, square, side | 1.2 | misses badly and stays down |
| `dodge` | quarterback | arcDodge L/R | 0.34 | quick sidestep, ball tight, eyes up |
| `beat:dodge:<quarterback>:<rusher>:<1 or 2>` | rusher | arcWhiffQb | 1.1 | flies past |
| `bighit:<tackler>:<runner>` | both | arcHit (pair) | 0.9 | shoulder through him, feet leave the grass, lands on his back |
| `bighit` after a hurdle | both | arcFlip (pair) | 0.9 | tackler stands up under him and flips him |
| `wrap` | your defender | arcWrap | 0.55 | feet wide, arms out, ready |
| `ent.how` low or square | tackler | arcLow, arcSquare | 0.6 | the tell: dropping his pads, or upright with arms wide. The two must look different from the game's camera |
| `sim.cue` cut or power | runner | arcCueCut, arcCuePower | 0.5 | shoulders swaying high, or pads down and ball tucked |

## Online and ranked
The option travels with the match (`MatchRules.arcade`, false unless set) and both meters live in the match state, so both
phones always play the same rules. It is off there. Turning it on is Cory's decision.
