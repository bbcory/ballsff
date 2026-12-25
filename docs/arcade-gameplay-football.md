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

## Person against person
Against the computer the cues are its plan. Against a person they are **what he has really pressed**, so he can be read, and he can lie.

**The runner and the man in front of him.** Three things a defender can be doing, three answers:
| The defender | What the runner sees | Beaten by | Beats |
|---|---|---|---|
| pressed HIT: loads for a fifth of a second, then dives | ▲ LOW from the press | HURDLE (JUKE and SPIN help) | POWER |
| pressed WRAP: squares up for half a second, slower | WRAP | POWER (SPIN helps) | JUKE, HURDLE |
| pressed nothing | ■ SQUARE or ● SIDE, from where he really is | JUKE or POWER | HURDLE |

- **The runner's cue is his last press.** A move shows as CUT or POWER for as long as it lasts, about four tenths of a second.
- **Faking.** The defender can cancel a loaded HIT into a WRAP. The runner can press one move early and change it once. Both
  cost something: a defender who fakes has given up the HIT, a runner's second move is worth a third less.
- **Early or late.** Pressed early you can be read and answered. Pressed late you can't, but you are guessing too. That is the game.

**The quarterback and the man in coverage.** The gold line goes to whoever the passer is really pulling toward. He can look one man
off and throw to another; the defender can JUMP what he sees or wait. Holding a look longer makes the throw better and easier to read.

**Mashing loses.** Every press tires the next one. A tired move is worse than none (he stumbles into the tackle), and tired legs are
slow. A missed HIT is a man on the ground. One SWAT, PICK or CATCH too soon is free; hammering it
uses up your jump, or your timing, for that ball.

**Nobody wins by waiting.** Pressing nothing on offense is an ordinary tackle. On defense it is an arm tackle, worse than either real
one. A passer who holds the ball meets a free rusher in about three and a half seconds.

**Delay.** The far player's presses carry the moment he was looking at. At contact, and as a ball arrives, the down holds still for a
moment (it looks like the hit stopping the picture) so that press can get there, and it is judged against that moment. A press made
after contact doesn't count for either player.
- A contact holds 0.34 s at most, a landing ball 0.5 s. The length follows the line: its usual delay and how uneven it is, counting presses
  that came after the whistle too. A landing ball stops waiting as soon as the presses it waits for are in.
- The host's own picture runs late too, as late as the far player's line, 150 ms at most (`HOST_LATE_MOST`; 0.075 puts back how it was).
  Arcade matches only, nothing on a good line. His own man and buttons react at once. Set for testing, not Cory's final word. So every ball and every hit waits at least that long for his press.
- A turn of the stick goes out at once (at most every 60 ms), a held stick every 140 ms.
- A defender's phone is told when his own man is about to meet the runner. Without it the CUT / POWER cue never showed on the far phone
  (found Dec 25, 2026).

Whole matches between equals over the real messages, uneven delay, all delays EACH WAY.
No delay (the all-modes chat, 841 matches a line, give or take 3 points): far player wins 43%, against 50.5% with both on the real down.
With delay (226 matches a line, give or take 6):
| Each way | Host's picture late by at most | Far player wins |
|---|---|---|
| 75 ms | 75 ms, as it was | 38% |
| 75 ms | 117 ms | 43% |
| 75 ms | 150 ms (the whole trip), as it is set | 51% |
| 150 ms | 75 ms, as it was | 30% |
| 150 ms | 117 ms | 40% |
| 150 ms | 150 ms, as it is set | 37% |

Of the far player's presses, 97% of catches, 84% of swats and 88% of picks count at 75 ms each way, and 95%, 81% and 86% at 150.
Every press that was refused with the ball up had been made after the ball landed on his own screen, mostly on short throws.
**As it is set the first delay target is met (45 to 55%), the second (40%) not quite.** The earlier 51.7% and 43.3% came from a model that skipped
the far phone's copy of the down, so don't use them.

## The meter
Both sides have one, and it fills only by doing things: beating a tackler, a timed catch, a perfect ball, a big hit, a swat, a
sack, winning a block, jumping a route. Turnovers and touchdowns against you drain it. When it's full, **FIRE** lights up: tap
it before the snap or during the down. For that one down your side is on fire (offense: a step faster, moves and contested
catches work better; defense: blocks come off sooner, hits are heavier, reads quicker). Then it is empty again. The computer
has one too and uses it on third and fourth downs and near the goal line. About once every eight to twelve downs.

## Knockouts
The hardest hits look like knockouts: a man leveled, spun, folded, trucked. **Looks only.** One is picked after the result of the down is
set (`play/ko.ts`), from how the two men met, with no dice, so it can't change a yard, a fumble or a tackle (`ko.test.ts` plays the same
downs with every tackle a knockout and with nearly none, and they end the same). The phone running the down picks it and the other is told:
`ko:<name>:<hitter>:<man hit>:<second tackler or ->:<low or high>`.
- What earns one: a perfectly timed HIT with some speed in it, a clean hard truck by the runner, and of the other tackles only the hardest
  few. The bars are in `KO`; `scripts/gameday/ko-count.ts` counts them: about 8 in a whole
  franchise game (3 to 14), 3.6 to 3.8 in an online match between equals (0 to 11).
- What it does: one big word, a deep thud and an "ooooh", a short shake, dust and turf, the bench and the stands up. The picture is held a
  tenth of a second offline only. With motion turned down: no hold, no shake.
- The Replay button starts just before the hit, from low down. Any tap ends it.
- Never about anybody being hurt: funny and over the top.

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

**One or two after a touchdown (online matches with the option on).** A touchdown is 6. Then **Kick for 1**, which never misses, or call
a play from the 5 for 2. The defense is dug in on that down, as if it had seen the play once, and changing the play at the line doesn't
shake it. A defender who takes the ball all the way back gets the 2. If time runs out it's the kick. There is no try when the touchdown has
already won the match, and with house rules "no kicking" it is always a play for 2. In practice, solo, franchise and career, and with the
option off, a touchdown scores as it always has.

Measured with the modeled people (300 matches a line, give or take 3 points):
| | Won | Lead changes a match |
|---|---|---|
| good v masher | 97% | 0.21 |
| average v masher | 93% | 0.26 |
| good v average | 75% | 0.61 |
| good v good | 46% | 0.89 (0.41 before tries, in an earlier run) |
| average v average | 53% | 0.47 |

A two-point play was good 54% of the time between good players and 52% between average ones when tried often, so neither choice is a
gift. Average players still see few lead changes, because they rarely go for 2.
These matches have no delay. For delay see "Person against person".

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
