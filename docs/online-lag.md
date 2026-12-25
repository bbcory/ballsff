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
