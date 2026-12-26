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
- **Career, off the ball:** TAKE. You leave your man, a teammate takes him, and you guard the ball. Whoever you guard,
  the computer goes to him more often early in a trip, so there is a pass to read or a man to stop.
- Hands off, the computer still plays your man for you. It is an ordinary defender. It never reads him the way you can.

## Offense
- The shot clock is a real 24, and 14 after an offensive rebound, counted at the speed of the game clock (in a franchise or career stretch that is twice the wall's). The computer still means to be done in about 12 seconds of play. The computer attacks within about two seconds of having it.
- A steal leaves the man who lost it standing. You are quicker on the break and two teammates run with you.
- Dunks from further out, lay-ups and dunks hang, and lobs are there more often.
- A well-timed dribble move freezes your man longer.
- Tap SHOOT for a pump fake. Hold it to shoot. The computer's defenders bite on it sometimes, the smart ones less.
- Whistles: no reaching fouls for the person, fewer on shots. Free throws and dead balls take about half as long.

## HEAT
Each team has a bar under its score. Steals, blocks, dunks, threes, stops and rebounds fill it. Full = **on fire** for 15
seconds: a little quicker, a better touch, better hands. A steal or a block against a team that is on fire puts most of it out.
A team that is behind fills it up to twice as fast. That is the comeback, and it has to be earned: nothing is given.

## Person against person
There is no computer to announce anything, so **what the other person really does is the cue.** Nothing is added to his thumb: a
move, a pass and a shot start the moment he presses. The answer is settled a little later, and that gap is the game.

| He does | You are shown | You answer | He can fool you |
|---|---|---|---|
| A dribble move | An arrow the way he is really going, STEAL green, then gold | The stick with the arrow (a wall), or STEAL on gold. It is settled 0.43 seconds after he starts | He turns it into a different move part way through. Whatever you did about the first one is now wrong |
| Holds SHOOT | BLOCK green, gold as his feet leave the floor | BLOCK on gold. He goes up on time for you if you were early in it | He taps SHOOT: a pump fake. Go on green and you are in the air while he drives |
| A pass | STEAL green for a blink, then gold until it is past you | STEAL while it is on its way | Quick short passes are gone before anyone can react. Long lazy ones are not |

- **Gold lasts about a third of a second against a person** (`gold-length.ts`: STEAL on a dribble move 317 ms at the most, after a wall 250,
  BLOCK 317 in the middle case). A good player, 260 ms to react, can answer most of it by seeing it. An average one, 340 ms, mostly can't: he
  has to read it early. Making gold longer did not make the game closer when it was tried; what a good play costs the shooter does.
- **What a good play costs is a setting** (`ArcadeRules.soft`, 0 to 3, person against person only). Softer, a contest, a block or a tip comes as
  often and looks the same, but takes less from the shooter: more of the blocks are on shots that were missing anyway.
- Every extra move in a string leaves the ball showing more, so a string of fakes is a risk.
- Reaching or jumping at nothing leaves the whole defense a step behind, not only you.
- Nobody can wait it out: 12 seconds to shoot, and a pump fake or a dribble does not stop the clock.
- The computer plays your man's feet when your thumb is off the stick, for both people alike. It never presses a button for you.
- **Two phones:** the far phone sends which moment it was looking at with every STEAL, BLOCK and defensive stick, and the press is judged at
  that moment, up to a third of a second back, the way releases already are. The press and the moment are both in the recorded inputs, so a
  finished game still replays.
- A shot over somebody on a slow line hangs until his BLOCK has had time to get there, half a second at the most.
- HEAT works the same for both, with the help for the team that is behind.
- **Off online.** `ARCADE_HOOPS_ONLINE` in `src/lib/gameday/core.server.ts` is the one switch, and Cory's. The option is written on the match when
  it is made, so two phones can never disagree about it.

## It never stops (`ArcadeRules.flow`, flow.ts)
Cory: "I'm not a fan of the game constantly stopping, like after a score or rebound." It did: after every basket all ten men froze for 0.8 seconds and were put in new places. Its own setting, on wherever the arcade game is a whole game; without it everything is as it was. A test page shows the old way with `?flow=0`.

- **After a basket** the nearest man on the other team takes the ball out of the net and throws it in from behind the line, about 1.4 seconds after it went through. The other nine are already running. The game clock waits until somebody has it.
- **With the ball coming in** you have the man bringing it up, and he runs by himself until you push the stick. PASS throws it in now, to whoever the stick points at. Leave it and it comes to you.
- **Defending it** the pass in has a green and gold light like any other: jump it. Or run back. Whoever you had when the ball went in is still yours.
- **After a rebound, a block or a steal** the man with it can go at once, even on his way down. Two teammates run wide, one runs through the middle, one trails.
- **Getting back**: the first defender home protects the basket, the second stops the ball, the rest find a man. If the ball gets past its defender on the way up, whoever is ahead of it takes it, and that leaves somebody open. On about one shot in five a defender leaves early for a long pass, and the shooting team always keeps a man back.
- **Whistles**: a bump on the floor is played on (he is behind the play and they get more time). A foul on a shot is one free throw worth all of them, and the box score counts it as two or three.
- **Standing there with it** beyond the arc, the others stop running and play for you: every second and a half one comes to get it, then the big man screens your man, then somebody cuts. Nobody stands on top of you, and the defense goes with its own men.
- **Subs** come in at the line, between quarters, or far from the ball while the camera turns.
- **The camera** goes round the players in one swing of about a second, inside the building. A thumb always means what the picture shows, and a held stick never turns round by itself, on a slow phone either: each stick message says which way the floor was when it was sent.

What still stops the game: free throws and the end of a quarter.

## Breaking somebody down (`ArcadeRules.plays`, plays.ts)
Cory: "I break someone and they just stay right on me." Measured, he was right: half a second after a break the man was 4.2 feet away and a shot was worth no more than any other. He was frozen for less than half a second, slid along beside the ball, blocked the way past, and the other four came at once.

- **A stumble**: he is off balance for 0.6 seconds and a step and a half away, and your shot is a little better while it lasts. A move that really beats him does this, and most of those he never answers.
- **An ankle breaker**: he is on the floor for 1.2 to 1.8 seconds. Only when he went the wrong way or had just reached at nothing, and then by handle against defense. He bothers no shot from there, blocks nobody and isn't handed anybody. The others take most of a second to see it, and whoever then comes leaves his own man.
- **What it is worth**: your shot reads as open straight away and is really better (about 1.2 points against 0.7), and the lane is there if you drive. When he is up again it is over.
- **The same move** three times running is expected: it does far less, and he may simply take the ball. A move that broke somebody hardly does it again for 45 seconds.
- **Posters**: decided as the two of them meet, a sixth of a second before the top of the jump; from there it is good. A dunk over a man who is late or badly placed puts him down for two thirds of a second to a second and a half: flat, carried under the rim, sat down or spun off. A man who has stood set in front of it can take the charge, and a block timed right still stops it.

## Above the rim and on the floor (`ArcadeRules.stunts`, stunts.ts)
The same buttons, each doing the obvious thing where you are.

| Play | How | How it fails |
|---|---|---|
| Chase-down | BLOCK from behind on the run, in the last third of a second | too soon: he flies past. Too late: likely a foul |
| Getting away from one | a red mark at his feet says he is coming. Tap SHOOT to fake, PASS to dump it off on the way up, or let go right on time | |
| Lob | PASS to a man on his way to the rim, then SHOOT as it gets there (the button goes gold) | no press: he lays it in. Too soon: usually off his hands, anybody's ball |
| Breaking one up | BLOCK beside him as it comes | |
| Off the glass | MOVE when you are alone on your way in, 6 to 17 feet out; or PASS to a man trailing you. Then SHOOT | no press, or the wrong moment: a live rebound |
| Pin | a lay-up blocked well stays on the glass, and he comes down with it: his team is off the other way | |
| Dive | STEAL at a ball on the floor | nothing there: he lies there for two thirds of a second |

All of them count what they always did. A ball off the glass is two points.

**Numbers (Dec 25, 2026), a game of four 4-minute quarters, one person against the computer, both teams together:** 2 real ankle breakers, about 6 men put down by dunks, 2 chase-downs that work out of about 5 on time, 4 lobs finished, 1 off the glass, half a pin. Dives almost never: a ball hardly ever gets as far as the floor. Good against average 64% steering, 79% with feet left to the game; equal players 48%; doing only one of these over and over loses to a good player.

**Two phones:** `flow` and `plays` are even with 150 ms each way. `stunts` is not (the near phone wins 67%), so an online match doesn't pass it yet.

## Knowing what is coming (being built: `ArcadeRules.read`, person against person)
**Why it is needed.** Measured on 6b2f91c (`why-notice.ts`): of 100 gold lights an average player presses on gold for 14 and after the light has
gone for 38. A trip where he presses too late gives up 1.40 points, one where he lands on gold 0.95. Noticing more (92% instead of 50%) only makes
him late more often: 58 of 100. So being quick decides it, and seeing more is worth nothing. It should be the other way round.

**The rule.** A light is a question with one right answer, open to everybody for long enough. When in it you answer does not matter. What you answer does.
| He starts | Shown at once | Right answer | Wrong answer |
|---|---|---|---|
| A drive: blow-by, in and out, spin | the arrow | the stick with the arrow | STEAL: he goes by you |
| A crossover, between the legs, behind the back | the ball, low and showing | STEAL | the stick alone: the ratings settle it |
| A step back or a hesitation | nothing to take | stay in front, or BLOCK if he goes up | STEAL or jumping: you are out of the play |
| A shot | BLOCK | BLOCK, any time until it leaves his hand | going up at a pump fake |

- **Open about 530 ms.** The last moment to answer is late enough for a 340 ms player who needs a beat to think.
- **He can still lie, but early.** A move can turn into another only in its first sixth of a second, and a pump fake is over by then too. Going at
  the first flicker is a guess. Looking for a blink longer is reading. Quick hands gain nothing by going first.
- **Late is free.** A press just after the question closed does nothing at all, good or bad, if he isn't mashing.
- **Wrong is what costs.** More than late, more than doing nothing.
- **Habits show.** He has to choose drives or crossovers. A person who always crosses over is one to steal from.

- **One glance.** His body says which question it is (the move itself against a person, the wind-up against the computer) and the light agrees
  with it: an arrow for a drive, the ball lit for a crossover, BLOCK for a shot. No words to read.
- **The computer has habits too.** Each player leans toward one or two of his moves and shows them often enough to learn, and breaks the habit now
  and then. He breaks it more once you have punished it.

**Done when** the referee's lines say so, all at the same time:
- quicker reactions help an average player less than noticing more and misreading less do together
- good beats average, and the referee's stricter "slower" player, 65 to 80% of the time
- reading right but 83 ms late beats jumping on a fixed count (on 6b2f91c the late reader won 7% against a good player, the counter 27%)
- faking does better than never faking
- mashing is still last, defending clearly beats standing there, and delay holds up by itself

## The right thumb (thumb.ts, teach.ts)

| When | Thumb | What happens |
|---|---|---|
| He has the ball | Sideways | Crossover; again right away: between the legs, behind the back |
| | Down | Step back; again: hesitation |
| | Up | Attack: a spin if his man is in the way, else a burst. Alone on a break: his finish |
| | Tap a man | Pass to him, or to the nearest man if it is a little off. An empty spot: the man with the white ring |
| | SCREEN | A teammate sets one (fixed place, only there when one can) |
| Without it (career, Park) | Tap / any swipe / SCREEN | Call for it / cut / set one |
| On defense | Sideways / tap / up | Stay in front / steal / block |

- A circle is a spin; on his way in with nobody in front it is the throw off the glass. Park teaches that, on fire.
- MOVE's flicks are the same three. Everything is recorded as the presses there always were, so old games replay.
- One lesson a possession at the most, until done twice: attack, pass, crossover first, the rest after. Settings starts it over.
- Handle decides an attack into a man (300 tries each): at 45 he loses it 18% of the time and gets by 11%; at 75 0% and 82%; at 85 he always gets by.

## Career: what each rating does (ratings.ts), and takeovers (takeover.ts)

Only the person's own man, made in the open builder (`CareerExt.feel`), in the arcade look. Everybody else keeps the old formulas.
In the same situation at 68 and at 88 (make chance in a hundred unless it says otherwise):

| Rating | 68 | 88 |
|---|---|---|
| Lay-up with a man home | 36 | 52 |
| Close, standing | 47 | 68 |
| Post, covered at ten feet | 30 | 39 |
| Open fifteen feet / open three | 40 / 34 | 53 / 46 |
| Dunk with a man home | lays it up | throws it down |
| Interior defense: his man misses at the rim | 50 | 77 |
| Offensive boards a shift | 0.5 | 1.6 |
| First step: men off balance or down a shift | 1.8 | 3.0 |
| Vision: his teammates' looks off his passes | 40 | 53 |
| Stamina, last four minutes of a long shift: speed | 13.9 ft/s | 15.3 ft/s |

### Close to the basket, both ways (rim.ts)
In such a career game these count for everybody on the floor, the league's men too.
- **Close shot with a man on him**: 60 / 75 / 90 make about 25 / 33 / 42 in a hundred with an ordinary thumb, a few more with a good one. The thumb moves it by up to 37, the rating by 20. Open ones are far better.
- **Dunk or lay-up**: how often he goes up grows with the rating, his jump and his height. Alone, a 6-2 man goes up 34% at 75, 79% at 85, always at 90; with one man home 0 / 37 / 62%. A 6-11 man over one: 55 / 100 / 100%.
- **Strength**: the stronger man is stopped less when they run into each other, the other one gives way, a hand on his ball is worth less, and a lay-up through a body goes in more: 32 / 41 / 50.
- A season (41 games, finishing and strength at 60 against 90): small forward 19.9 against 24.9 points, center 11.5 against 22.6. A 90 before all this: 22.9 and 20.9. Count again: `scripts/gameday/season.ts`, `scripts/gameday/close.ts`.

Blocks and steals a game with a good thumb at 60 / 75 / 90: guard 0.5 / 0.7 / 1.2 and 1.1 / 2.8 / 3.4; center blocks 1.3 / 2.2 / 3.8.

A takeover he turns on himself changes the next three trips each way. Worth in points over those: finisher 1.8, shooter 1.6 (if he attacks
with it), playmaker 1.3, stopper 1.3, rebounder 1.0. They were worth 0.1 to 0.5 before. Count again: `scripts/gameday/takeover.ts`.

## Career: how a defense keys on him, and how he is marked (keyed.ts, grade.ts)
Players from the open builder. A defense used to go by his points alone, so a good thumb was squeezed back to the same number as a poor one. Now:
- points on few shots bring less of it, volume brings more; it costs him most over a man, little when he is open, and a pass out of it finds a teammate alone. A star is held on to harder.
- since Dec 26 needing few shots counts for much less (1.2 to 0.35): somebody who waited for his man's feet to be wrong got to 39 points a game at 97. It is 36 now, an average thumb stays at 32 (160 games each, give or take 1.5).
- the marks are further apart (an ordinary pro night is a 62), and a night played by hand teaches by how it went, as a simmed one does.

A season of 82 for a shooting guard, average and good thumb, points a game (before in brackets, 40 games):

| Overall | Average | Good |
|---|---|---|
| 70 | 14.5 (15.7) | 16.7 (16.1) |
| 80 | 23.3 (22.8) | 25.2 (22.8) |
| 88 | 25.3 (31.7) | 28.6 (30.9) |
| 92 | 29.1 (36.6) | 30.9 (37.1) |
| 97 | 31.6 (43.5) | 34.9 (44.5) |

Overall at 20 / 25 / 30 in whole careers, two of each: poor 75-79 / 85-87 / 87-88, average 75-77 / 85-88 / 88-90, good 79-83 / 89-92 / 92-94.
High school has 35 seconds to shoot and college 30, 20 after an offensive rebound. A simmed game gives about what an ordinary thumb would have had.
Count again: `scripts/gameday/first-week.ts` (LEVEL, OVR), `scripts/gameday/whole-career.ts`.

## How much the thumb decides (Dec 26, 367b4136)

The same team on both sides, one man in the person's hands, his own copy guarding him. Wins in 100 (`scripts/gameday/thumb-gap.ts`):

| | Average | Good | Only his attack good | Only his defense good |
|---|---|---|---|---|
| Career, 82 overall, 300 games (parts 195) | 54 | 68 | 54 | 58 |
| Park, 600 games | 64 | 92 | 69 | 90 |

With the ball it is worth next to nothing (`scripts/gameday/thumb-where.ts`, Park): 10 of his 13 shots are dunks, which ask nothing of him, and a shot after a
move that beat his man pays what one after a move that didn't does (1.42 points each). Only a jump shot is the thumb's: 1.5 to 1.6 perfect, 0.9 to 1.1 good.

## Men going down in regular games (plays.ts `breakHim`)

A person's handler puts his man down when he goes the wrong way (as before, a little less often), and now also after a move that set it up,
if the beat is big enough and his handle is 66 or better. A man who has been down is careful for five minutes. Per 70 trips: a sharp thumb with
a 92 handle 6.5, an ordinary one with a 78 1.0, a poor handle hardly any. Park goes by its old numbers. Count again: `scripts/gameday/breakers.ts`.

## Who should win a trip (for the referee)
Cory: "It shouldn't be happening every single play and good defense should be rewarded, but at the end of the day the best offense beats the best defense, but make it a skill thing." The lead's decision (Dec 25, 2026): **a good player beats an average one 65 to 80% of the time, and the points a trip follow from that.** (The gap first asked for, 1.35 against 0.85, would have him win 99 of 100: about 88 trips each, and one game swings by about 17 points by luck.)

Two people, equal teams, `flow plays stunts read` on, `soft` 3 (the default with `read`), four 4-minute quarters, 60 to 160 games a line:

| | Feet left to the game | Steering |
|---|---|---|
| Good against average, games won | 73% | 78% |
| Points a trip, good against average | 1.30 and 1.17 | 1.29 and 1.15 |
| Good against good | 47%, 1.22 a trip each | not run |
| Never answering, against a good player | wins 22% | wins 25% |
| The same without `read` (`soft` 2), good against average | 64% | 74% |

**A good player who also throws every lob the moment it is there** (the referee's test; good on good, no dribble moves, 60 games a line, points a trip): with `stunts`, as in the app, 1.30 against 1.27 without the habit. Without `stunts` every lob goes in by itself: he scored 1.51 and won nine in ten (10 games) until the rule that a man has to have cut for it held there too; now 1.38 against 1.30.

**What a dribble move is worth.** It is about the moment. A man who has just reached, or is sliding hard the other way as it begins, is there to be beaten; a man who is set and square loses almost nothing. Good attacker, points a trip:

| | Never a move | His usual moves | Three times as many |
|---|---|---|---|
| Against the computer, as in the app (22 games) | 1.30 | 1.38 | 1.35 |
| Two people, average defender (60 games, feet left to the game) | 1.32 | 1.29 | |
| Two people, good defender | 1.29 | 1.19 | |
| The same with `read`: average, good | 1.34, 1.33 | 1.33, 1.28 | |

The test attacker "picks his moment" from the defender's reach and speed. Counts a game, both teams: against the computer 4.7 real ankle breakers and 7.7 stumbles; two good people with `read` 4.6 and 12. Good beats average: without `read` 72%, steering 75%; with it 73% and 83% (still too high).

The numbers below are from before all of that: twice as much rode on each answer.

**What the rest of a trip is worth after each answer** (40 games): to a drive, right 0.90, none 1.38, wrong 1.52. To a crossover, right 1.03, none 1.37.

**One trick all game, against a good player:** driving every time wins 15%, off the glass 5%, lobs 22%, dribble moves 0%, BLOCK at everything 0%, standing still 2%. (The last three were run before a dunk through men who are home became a risk.)

**Big moments a game, two good players, both teams together** (aim in brackets): real ankle breakers 1.4 (2 to 4), stumbles 7.9 (5 to 8), men put down by a dunk 1.8 (1 to 3), lobs that score 5.9 (2 to 4), chase-downs that work 2.3 (1 to 3), off the glass 0.7 (0 or 1).

**What made the difference:** a move is seen through before the ball is passed, the right answer to a crossover always gets a finger on it, a STEAL can be answered from where the crossover leaves you (9 feet), steering finds the spot as long as the thumb is roughly right, and a dunk through each man who is home is about 21 points of chance worse.

**Against the computer with `read`,** points allowed a trip: careful 0.62, ordinary 0.76, hands off 1.00, mashing 1.15. (The last two were run just before the computer's side was softened.) `read` is still only on with `?read=1` on a test page.

## What keeps one trick from winning
- Mashing STEAL or BLOCK leaves you leaning, he goes by you, and your teammates are late to help. Each extra press makes it worse.
- They remember. After you take it from them they fake more, until it fades.
- Ratings decide how likely each answer is to work and how wide gold is. A big man blocks more, a guard strips more.

## Franchise and career box scores
A trip now takes half as long, so in a played stretch of a longer game the game clock runs twice as fast as a real one (true
again for the last 20 seconds of a period). A stretch holds as many trips as it did, so points, rebounds and minutes stay on
the same scale.

## The numbers (Dec 25, 2026, commit a1c544c)
From `scripts/gameday/hoops-feel.ts` and `hoops-rivals.ts`. Scripted thumbs, not people: "careful" reacts in about 260 ms to what
the screen shows and makes mistakes, "hands off" never touches it on defense, "mashing" hits STEAL and BLOCK all the time.

### Waiting on defense, careful player
| Game | Seconds a computer possession, today | Arcade | Slowest tenth, today | Arcade | Longest quiet spell in a trip, today | Arcade | Trips with nothing to do, today | Arcade |
|---|---|---|---|---|---|---|---|---|
| Solo | 11.4 | 8.2 | 17.9 | 12.2 | 5.7 | 3.0 | 4% | 4% |
| Career, high school | 11.2 | 7.9 | 16.9 | 11.7 | 9.6 | 4.8 | 36% | 12% |
| Career, pros | 9.3 | 8.3 | 13.8 | 12.3 | 7.3 | 4.8 | 26% | 9% |
| Franchise | 10.3 | 7.2 | 18.1 | 11.3 | 5.2 | 2.9 | 6% | 6% |

### Defense decides it: points the computer scores a trip
| Game | Careful, today | Arcade | Hands off, today | Arcade | Mashing, today | Arcade |
|---|---|---|---|---|---|---|
| Solo | 0.70 | 0.80 | 0.91 | 1.10 | 1.09 | 1.19 |
| Career, high school | 0.91 | 0.65 | 1.09 | 0.90 | 1.15 | 1.08 |
| Career, pros | 1.01 | 0.86 | 1.21 | 1.04 | 1.16 | 1.23 |
| Franchise | 0.79 | 0.69 | 1.08 | 1.05 | 1.28 | 1.18 |

### Box scores: a played game against one the league's engine plays by itself
| | Engine | Arcade, careful | Today, careful |
|---|---|---|---|
| Franchise: points | 112 to 109 | 117 to 106 | 122 to 113 |
| Franchise: steals, blocks, turnovers | 9.6, 4.6, 14.0 | 11.9, 5.8, 13.7 | 16.5, 4.8, 15.5 |
| Franchise: shooting | 46.5% | 46.5% | 45.5% |
| Career, pros: team points | 118 to 108 | 118 to 106 | 138 to 124 |
| Career, pros: his steals and blocks | 1.0, 1.1 | 3.4, 1.7 | 2.2, 1.3 |

40 engine games, 12 to 15 played ones a line. Whole seasons have not been played through. A careful defender's 3.4 steals a night would lead any real league.

### Person against person, same team on both sides
| Pairing | Better one wins | Games |
|---|---|---|
| Good against average | 78% (plus or minus 8) | 100 |
| Good against good, no link | 51% (7) | 200 |
| Good against good through the link: none, 75, 150 ms each way | near phone 46%, 51%, 52% (7 to 8) | 200, 200, 150 |
| Average against masher, good against masher | 10 of 10 each, on an earlier commit | 10 |

Only people can say whether it is fun. Nobody has played it on an iPhone.

## Moves this could use
Until they exist an older move stands in, so nothing waits on them. Steps are sixtieths of a second. Most wanted first.
| When (event or state) | Who | Name | Length | Must show |
|---|---|---|---|---|
| `sim.arc.tell`, k "move" | man with the ball | arcTell left, right, straight | about 37 steps (22 to 36 in a stretch), can stop at any moment | he gathers the other way and dips his shoulder where he will go. It has to match the arrow |
| `sim.arc.tell`, k "pass" | man with the ball | arcTellPass | about 33 steps, 14 or 8 when it is quick | ball to the chest, eyes and shoulders at the man it is for |
| `wall` | defender | arcWall left, right | 9 to get there, hold 20 | big low slide, chest up, arms wide |
| `wall` | man with the ball | arcStopped | 34 | runs into him, rocks back, both hands on the ball |
| `dash` toward a pass | defender | arcJumpLane left, right | 8 to 25 | long dive step, one arm all the way out |
| `steal`, how "pass" | defender | arcPick | 20, straight into a run | takes it out of the air and goes |
| `tip` | defender | arcTip | 9 | one finger on it, hand snaps back |
| `block`, `big` 2 | blocker | arcSwat (two or three) | up 17, over by 28 | high, whole arm through the ball. The biggest moment on defense |
| `show`, jumper | shooter | arcPump | 10 | ball to the forehead, heels stay down, back to a dribble |
| `show`, lay-up | shooter | arcPumpDrive | 6 to 21 | the same on the move, one step |
| `move` with a freeze of 24 or more | defender | arcAnkles left, right | 24 to 40 | falls over his own feet, one hand on the floor |
| reach that misses (`reach`, not ok, not timed) | defender | arcLunge | 13 to 26 | swings through air and is off balance |
| lay-ups and dunks | shooter | any from the pack | 8 steps longer in the air than today | hangs at the top |
| `fire` | his whole team | arcFire | 40, only between plays | short burst, can be cut off at any time |

A blocker who presses early in gold loads up first (`load`, up to 11 steps, hands up) and leaves the floor so that he is at the top on time.
