# Arcade basketball: how it plays

Everything here is one option on the game (`SimOptions.arcade`, rules in `src/lib/rebuild/nba/play/arcade.ts`). Left out,
the old game plays step for step as it did (`same.test.ts`). Practice, solo, franchise and career games pass it when the
arcade switch is on. Online and ranked never do yet.

## What was wrong
Cory: "on defense i was just standing there waiting 15 seconds for the cpu to put up a shot." Measured, that is what the game
did. The numbers are at the bottom.

## The one idea
**The computer always shows you what it is about to do, and there is always an answer.** Before a dribble move, a pass or a
shot he winds up. The button that answers it turns **green** (coming), then **gold** (now), the same colors as your own
release. Pressing on gold is worth a lot. Pressing early, or at nothing, gets you beaten. Sometimes he is faking: then it
stays green and never turns gold.

## Defense
| You see | You do | What you get | Get it wrong |
|---|---|---|---|
| An arrow on the floor: he is about to go that way | Push the stick the same way | You wall him off: SHUT DOWN. He is stuck for a moment and the ball is showing | Push the other way and he breaks your ankles. Do nothing and ratings settle it |
| STEAL turns gold as he winds up, or once he is shut down | STEAL | Strip it, and you are off on a break | Too soon: he blows by you |
| "PASS COMING", STEAL turns gold | STEAL | You jump the pass, and go the other way | Too soon: he keeps it and your man cuts behind you |
| A shot going up near you, BLOCK turns gold | BLOCK | A hand in his face, or it is sent back, even one that was going in | Too soon: he was only showing it, or you are on the way down |
| The ball coming off the rim, BLOCK (JUMP) turns gold | JUMP | You go up first in the crowd | Someone else does |

- You can go for a shot from almost ten feet away and for a pass from over seven. Help is a button press, not a jog.
- **Career, off the ball:** TAKE BALL. You leave your man, a teammate takes him, and you guard the ball. Whoever you guard,
  the computer goes to him more often early in a trip, so there is a pass to read or a man to stop.
- Hands off, the computer still plays your man for you. It is an ordinary defender. It never reads him the way you can.

## Offense
- 12 seconds to shoot, 8 after an offensive rebound. The computer attacks within about two seconds of having it.
- A steal leaves the man who lost it standing. You are quicker on the break and two teammates run with you.
- Dunks from further out, lay-ups and dunks hang, and lobs are there more often.
- A well-timed dribble move freezes your man longer.
- Whistles: no reaching fouls for the person, fewer on shots. Free throws and dead balls take about half as long.

## HEAT
Each team has a bar under its score. Steals, blocks, dunks, threes, stops and rebounds fill it. Full = **on fire** for 15
seconds: a little quicker, a better touch, better hands. A steal or a block against a team that is on fire puts most of it out.
A team that is behind fills it up to twice as fast. That is the comeback, and it has to be earned: nothing is given.

## What keeps one trick from winning
- Mashing STEAL or BLOCK leaves you leaning, and he goes by you. Each extra press makes it a little longer.
- They remember. After you take it from them they fake more, until it fades.
- Ratings decide how likely each answer is to work and how wide gold is. A big man blocks more, a guard strips more.

## Franchise and career box scores
A trip now takes half as long, so in a played stretch of a longer game the game clock runs twice as fast as a real one (true
again for the last 20 seconds of a period). A stretch holds as many trips as it did, so points, rebounds and minutes stay on
the same scale.
