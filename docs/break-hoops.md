# Trying to beat arcade basketball cheaply (Dec 25, 2026)
By the football gameplay chat, on copies of `fbe24f2` and `5928c6e`. Nothing in the basketball chat's folder was changed.
Script: `break-hoops.ts.txt` beside this file. Copy it to `scripts/gameday/break.ts` in a basketball checkout, then
`bun scripts/gameday/break.ts good 40 pump45+none,ord+jumpAll`. A trick is `offense habit + defense habit`; none of them reads a color or an arrow.
Against the chat's own "good" player unless it says otherwise. 40 games a line is about ±8 points; 20 games about ±11.

## Two tricks work
| Trick | wins | games | commit |
|---|---|---|---|
| Pump fake every 45 steps or so while driving on a curve, up at 5 ft, no defense at all | 38 to 43% | 40 | both |
| Ordinary offense, BLOCK 14 steps after anybody goes up | 33% | 40 | 5928c6e |
| Both together | **68%** (78% on fbe24f2) | 40 | 5928c6e |
| Both together, against "average" | 88% | 40 | fbe24f2 |

## Trick 1, the repeated fake: the cause is the tap, not the fake (found by the basketball gameplay chat)
My faker lets go after 5 steps. When a dunk happens to be on at that moment there is no fake: a dunk is released at once, and an early dunk
release costs nothing. So it was an instant dunk from about 8 ft, before anybody could jump: his man was in the air on 7% of those dunks,
against 82% on the plain drive. My dunk-only player released by the meter, so he could not show it.
Their fix, being tested: with arcade on a dunk is always thrown down at the top, however early he lets go.

What I had measured before that:
What it needs: fakes from 5 to 13 ft (38%; from 13 to 25 ft 5%), again and again (one a trip 0%), on a curve (straight at the rim 0%).
Ruled out, each by changing the rule or the player and running it again:
| Idea | Test | Result |
|---|---|---|
| Computer teammates bite on the fake | they never bite | still 38% |
| A free burst of speed in the wind-up | capped at the speed he had | 38% |
| Nobody can body him up while he "shoots" | contact counts until lift | 35%; with the speed cap 35% |
| Too many fakes | one lay-up fake a trip | 38% |
| It's the hesitation, not the fake | stops five steps instead | 5% |
| It's just going up earlier | up from 7, 9, 11, 13, 16 ft, no fakes | 0 to 10% |
| SHOOT is a free question: dunk if it's on, fake if not | drives until a dunk is on, never fakes | 0 to 8% |
He makes 35 to 39 dunks a game with it and 25 to 34 without.

My last lead (help defenders pulled off their spots, `ai.ts` shooter lines) was tested by them and ruled out: 43% both ways.

## Trick 2, jump at everything: it has a cheap answer
Fake every shot, wait 11 steps, shoot while he is still up. Ordinary offense against the jumper wins 10%; with that habit 68% (40 games).
So this looks like the test player not punishing him, not a hole in the rules. Faking at random doesn't do it: 18% and 48% for the jumper
at two settings, which is noise around no effect.

## What does not work (20 games each, 0 wins unless noted)
Straight at the rim, always curling, shooting at once, always the corner, one move then drive, move after move, constant passing, one pass and
shoot, milking the clock, milking then driving. Defense with ordinary offense: hands off, always leaning, a steal or a jump every two
seconds, switching all the time (0%), standing between (5%), hugging (5%), swatting at every move (10%).

## If long dunks are looked at anyway
The lead's suggestion: a dunk from further out needs a clear lane, a full run-up and the ratings for it, rather than a different number.
That is separate from trick 1's cause above.
