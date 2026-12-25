# Are timed buttons fair on the far phone? Today's rules, measured Dec 25, 2026

`bun scripts/gameday/lag.ts nba|nfl` (through the queue). The real engines and the real messages of both sports, no browser. The same bot,
with the same teams, plays on both phones and sees only its own phone's picture. "Near" is the phone that runs the game, "far" the other.
Delay is **each way**, added to every message. Not included: the time the screen and the thumb take, and a real person learning to press early.

## Football: the timed catch (500 downs a line; 485 on the last)
| Delay each way | Lost | Phone | Press was perfect | Press did nothing | Caught | Yards a down |
|---|---|---|---|---|---|---|
| none | 0 | near | 99% | 0% | 94% | 13.7 |
| 0 ms | 0 | far | 98% | 0% | 93% | 13.3 |
| 50 ms | 0 | far | 51% | 49% | 90% | 13.2 |
| 120 ms | 0 | far | 0% | 100% | 87% | 11.8 |
| 250 ms | 0 | far | 0% | 100% | 80% | 10.9 |
| 120 ms | 3% | far | 1% | 99% | 87% | 11.9 |

Why: the press goes without the moment he saw, so it is judged when it arrives (`play/net.ts` acceptInput, `play/sim.ts` grab). By then
the ball has landed. Fewer catches and yards are not all the button: with delay the bot also throws on an older picture.
With 3% lost, 15 downs of 500 never began because the snap itself was lost; in the real game the snap clock starts those.

## Basketball: whole games (40 a line, 39 on the first)
| Delay each way | Lost | Phone | Release good or better | Late | Points | Wins |
|---|---|---|---|---|---|---|
| 0 ms | 0 | near / far | 100% / 100% | 0% / 0% | 8.9 / 8.4 | 21 / 18 |
| 50 ms | 0 | near / far | 100% / 100% | 0% / 0% | 10.4 / 9.4 | 25 / 15 |
| 120 ms | 0 | near / far | 100% / 89% | 0% / 11% | 11.1 / 7.7 | 31 / 9 |
| 250 ms | 0 | near / far | 100% / 0% | 0% / 99% | 10.2 / 1.9 | 40 / 0 |
| 120 ms | 3% | near / far | 100% / 84% | 0% / 16% | 10.3 / 8.4 | 27 / 13 |

- **Release:** carries the step he saw, but the host only believes it 20 steps (a third of a second) back (`sim.ts` release). The way there,
  the way back and the wait to send (up to 130 ms) add up to more than that at 250 ms, and sometimes at 120.
- **Steal:** judged on arrival. The far player's reach was "on time" 2% of the time with no delay and 0% from 50 ms on; the near
  player's 6 to 11%. The bot reacts in about 270 ms, so few are on time either way: read this as a direction, not a size.
- **Contest:** judged on arrival, and it goes wrong for both. The far player's jump bothered 53% of shots with no delay, 65% at 50 ms, 24% at
  120 and none at 250. The near player's went from 26% to 3%, 1% and 0%. Likely because a far player's shot hangs until his release
  arrives, so a jump timed to what the near player sees is over by then. Not proven.
- 25 wins to 15 at 50 ms could be luck with 40 games. 31 to 9 and 40 to 0 are not.

## What it means
Up to about 150 ms must not change who wins. If that is the round trip, today is close but unproven in basketball, and football's catch
already fails half the time at 50 ms each way (100 round trip). If it is each way, both fail.

## What would fix it (gameplay owners; ranked keeps today's rules until Cory says yes)
1. Football: send how long the ball had left on his screen with the catch, and judge that, within a limit. The same for swat and pick.
2. Basketball: send the step he saw (the far phone already knows it, `sim.n`) with steal and contest, and judge them there, within a limit.
3. Basketball: a longer limit on the release than 20 steps. A longer limit is also more room to cheat, so it needs a number, not "any".

## The new rules
Target: nothing measurable up to 75 ms each way; at 150 each way still playable (far player wins at least 40%, no press ignored).

**Football, `fd488b2`** (400 downs a line, 386 on the last; the hold set from the round trip as that branch does it). Far phone's catch:

| Delay each way | Lost | Perfect | Did nothing | Caught | Yards a down |
|---|---|---|---|---|---|
| near phone | 0 | 98% | 0% | 94% | 12.8 |
| 0 ms | 0 | 98% | 0% | 93% | 12.3 |
| 50 ms | 0 | 97% | 1% | 93% | 12.9 |
| 75 ms | 0 | 97% | 1% | 93% | 13.0 |
| 120 ms | 0 | 96% | 2% | 95% | 13.3 |
| 150 ms | 0 | 96% | 2% | 92% | 13.0 |
| 250 ms | 0 | 18% | 82% | 83% | 12.0 |
| 120 ms | 3% | 95% | 4% | 94% | 12.8 |

The catch meets the target at 75. At 150 it is as good as with no delay but for 2 presses in 100. At 250 it fails, past what the hold allows.
Only the catch and the passing game are measured here: not tackles, dodges or who wins a match.

**Basketball, `9e8b24d`** (`lag-hoops.ts`: whole games, that branch's own "good" player on both phones, real rosters, the same team on
both sides, the far phone always away as in the app; the same 312 seeds on every line):

| Delay each way | Lost | Far player wins | Points near / far | Release good, near / far | Late | Blocks near / far | Steals near / far |
|---|---|---|---|---|---|---|---|
| 0 ms | 0 | 49% ±6 | 95.5 / 94.8 | 63% / 64% | 0% / 0% | 7.4 / 7.5 | 13.3 / 14.7 |
| 75 ms | 0 | 46% ±6 | 89.1 / 87.6 | 65% / 61% | 0% / 0% | 8.0 / 7.2 | 13.3 / 14.0 |
| 150 ms | 0 | 43% ±5 | 88.1 / 85.0 | 67% / 60% | 1% / 1% | 6.8 / 4.6 | 13.3 / 13.4 |
| 250 ms | 0 | 22% ±5 | 86.6 / 74.9 | 63% / 69% | 1% / 1% | 5.7 / 3.2 | 12.4 / 12.8 |
| 75 ms | 3% | 46% ±6 | 90.6 / 87.4 | 65% / 61% | 0% / 0% | 7.8 / 6.3 | 13.0 / 13.4 |

Against the same games with no delay, the far player's margin moves by −0.8 points (±2.6) at 75 ms, −2.4 (±2.6) at 150, −11.0 (±2.6) at 250,
and −2.6 (±2.5) at 75 with 3% lost.

- 75 ms: no effect found. An effect smaller than about 3 points a game would not have shown.
- 150 ms: 43% meets the 40% line, but only just (38 to 48%). What is left is mostly blocks: a third fewer for the far player.
- 250 ms: not fair, and past the target.
- Today's rules, for comparison: 9 wins of 40 at 120 ms, none of 40 at 250.
- Not counted: whether single presses are ever ignored. About 9 messages a second down and 2 up.

## Arcade football on a rough line, `a2667a7`
`lag-foot.ts`: whole matches between two equal "good" people, through the real messages. A picture every 125 ms and at once for a new cue, sticks
every 140 ms, each button sent once. Delay 60 to 140% of the figure, one message in twenty another 150 ms late. 595 matches a line, about
24,000 downs. Lost here: pictures and presses, never the match's own messages.

**Presses that counted** (far / near phone):

| Delay each way | Lost | Catch | Swat | Pick |
|---|---|---|---|---|
| 0 | 0 | 99% / 99% | 91% / 92% | 94% / 96% |
| 75 ms | 0 | 92% / 87% | 80% / 88% | 86% / 91% |
| 75 ms | 2% | 90% / 87% | 81% / 90% | 77% / 89% |
| 150 ms | 0 | 84% / 87% | 70% / 87% | 75% / 90% |
| 150 ms | 2% | 83% / 87% | 66% / 86% | 67% / 85% |

Nearly all the rest came after the ball was down. The near phone's catch drops as soon as its own picture runs late.

**Who wins.** With no delay at all, one difference at a time (544 matches each, ±4):

| | Far person wins |
|---|---|
| Both on the down itself, no line (should be 50%) | 56% |
| He plays on the far phone's copy, a picture and his stick every step | 44% |
| And his stick goes every 140 ms | 36% |
| And a picture every 125 ms, as it is | 37% |
| And he is told who is down, blocked or on whom | 36% |

- The stick every 140 ms costs about 8 points of winning. The picture every 125 ms costs nothing that shows.
- Playing on the copy at all costs about 11 (±6, the same matches compared). **A large part is likely a fault in the game, found by the football
  chat:** a defender's copy is never told that his man is about to meet the runner (`sim.duel` is only sent to the offense, `play/net.ts`). So
  his CUT / POWER cue is never drawn, and the modeled defender never presses WRAP or HIT there. The host on defense loses it too while his
  picture runs late. All win rates here for `a2667a7` carry that fault; measure again on the commit that fixes it.
- The control is 56%, not 50%: this test leans a few points toward the far seat. Read the steps, not the single numbers.
- On the rough line the far person wins 41% at 75 ms and 35% at 150 (40% and 33% with 2% lost), against 37% with no line trouble. So the
  delay itself costs 2 to 4 points at 150 ms; the rest is there before any delay.

**Sticking and jumping.** No down failed to end. A lost snap had to be pressed again on 1 down in 100. The end of a down never reached the far
screen 7 to 12 times in 24,500 (the app's score message comes after it). Longest gap between pictures 0.58 s. The near phone's own man jumps
over 0.9 yards about 40 times in 100 downs, mostly at the whistle (7 with no delay).

## Two real pages, arcade football, `a5dae25`
75 ms each way, uneven, 2% of every kind of message lost (`modes.ts online 1 nfl casual ms=75 lost=0.02`, `ARCADE_RULES=1`).

- **With React's strict mode on** (it froze on the first down before): a whole match, 22 downs, 6-14, the same on both pages, no errors. The fix works.
- **Without it, as players get it:** 26 downs in four minutes, both pages agree throughout, no errors. It ran out of time, not finished.
- **A lost call or a lost "down" stops the match for 26 to 31 seconds.** Both phones say "Called. Waiting on them". Lost calls 1 and 3, lost downs 0 and 1:
  exactly 1 and 4 such waits. The call is sent once; the host waits out the 20 second pick clock and four more. A lost "down" is waited out by the
  snap clock, and that phone sits the down out. The match goes on by itself each time. Today's rules send them the same way.
- The real line only loses messages when a phone drops off, so this is how a short drop would feel.

## What being the far phone costs with no delay, `a5dae25`
841 matches a line in mirrored pairs (seats and dice swapped), the presses on the game's own clock. The control is even now, so these can be read
as they stand.

| | Far person wins | Step from the line above |
|---|---|---|
| Both on the down itself, no line | 50.5% ±2.7 | |
| He plays on the copy, a picture and his stick every step | 46.2% ±3.4 | −4.2 ±4.6 |
| And his stick as the app now sends it | 46.0% ±3.2 | −0.3 ±3.9 |
| And a picture every 125 ms, as it is | 43.4% ±3.4 | −2.6 ±4.6 |

- All of it together: −7.1 points (±4.5), about one point of score a match. On `a2667a7` it was −19 (±5), with a control that leaned.
- The stick no longer costs anything that shows. Neither of the two other steps is sure by itself; together they are.
- One difference left in the presses: the far person's swats are refused 7 to 8 times in 100 and his picks 3 to 10, the near one's once.

## `9ffc31b`: the rough line, and the stall
**Rough line.** 440 matches a line in mirrored pairs, about 16,500 downs each. The host's picture runs about 130 ms late.

| Delay each way | Lost | Far person wins | Catch far / near | Swat | Pick |
|---|---|---|---|---|---|
| 0 | 0 | 41.7% ±4.3 | 100% / 99% | 100% / 99% | – / 100% |
| 75 ms | 0 | 36.7% ±4.5 | 98% / 99% | 97% / 92% | 97% / 96% |
| 75 ms | 2% | 38.8% ±4.6 | 96% / 99% | 92% / 90% | 91% / 94% |
| 150 ms | 0 | 36.2% ±4.3 | 96% / 99% | 93% / 93% | 96% / 92% |
| 150 ms | 2% | 33.2% ±4.6 | 94% / 99% | 90% / 92% | 89% / 93% |

- **Neither target is met.** Presses are close to even now. What is left is mostly there before any delay: the delay itself takes 5 points (±6).
- The football chat first had 51% at 75 ms. That came from a test that sent steering and buttons on separate lines, which the real one doesn't.
- No down got stuck. The near phone's man jumps 4 times in 100 downs now (40 before).

**The stall**, two real pages, 75 ms, 2% of every message lost: **passes.**

| Rules | Lost calls, downs, states | Longest from snap to snap | |
|---|---|---|---|
| Arcade | 1, 1, 1 | 8 s | 21 downs, to the end, 12-0 on both |
| Today's | 1, 0, 1 | 9 s | 39 downs, 0-0 in overtime when time ran out |

**Harsher:** one in five calls, downs, states and hellos lost, the rest as above.

| Rules | Lost | Longest from snap to snap | |
|---|---|---|---|
| Today's | 12 calls, 10 downs, 1 state | 10 s | 25 downs, to the end, 0-7 on both |
| Arcade | not counted: the check was cut off before it said | under 21 s (not every snap was logged) | to the end, 8-0 on both |

No errors were seen. One lost call used to cost 26 to 31 seconds. Not tested: a phone with this against one still on the version before.
