# Park: the squad mode's game

Three on three at one basket against the computer's teams. You are one man of a squad of three; today the other two are the
computer's, later they can be friends. It is its own mode, apart from online. Everything is in `src/lib/park/game/`, and none of
it exists unless a game is started with the park option, so every other mode plays exactly as before (`same.test.ts`).

In the app it is the Park page (`src/components/park/play.tsx`). By itself, for testing:
`bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.config.ts`, then `http://127.0.0.1:5292/play.html`.
Working notes for whoever carries it on: `docs/park-game-notes.md`.

## The rules of the court
- **One basket.** Nothing turns round when the ball changes hands.
- **First to 21, win by two. Twos and threes.** No clock, no quarters. A game takes a little over three minutes.
- **Loser's out, and a check after every basket.** The play stops: the basket has its moment, everybody walks to his place,
  one of the team that was scored on takes the ball out of the net and throws it up top, the man up top and his defender
  exchange it (the picture of that hangs on the `check` event), the defender steps up to him, and it is live. Under two seconds as a rule, three seconds at
  the most; a tap skips the walk. No clock runs. The person on defense is walked to his man too, so he starts on him.
- **Take it back** only when nothing stopped the play: after a defensive rebound or a steal the ball has to go past the arc
  (on the dribble or with a pass) before that team can shoot. The line lights up until it has. An offensive rebound can go
  straight back up.
- **12 seconds to shoot**, counted from the moment it is live or cleared.
- The game starts with the same exchange, and so does play after every whistle (a bump on the floor, a shot-clock violation).
- **No free throws.** Nothing is called on a shot. A bump on the floor gives the ball back at the top.
- The arcade game's own rules are all on: wind-ups you can read, gold lights, ankle breakers, posters, lobs, HEAT.

Why these, where there was a choice:
- *Loser's out, not make it take it.* Neither side can go on a run the other never gets to answer.
- *A check after every basket.* The first version took the ball straight out from under the rim so the game never stopped.
  Cory played it and wanted the stop: "after a score we should check and the only time we just clear it past the 3 pt line
  is off defensive rebounds". So that is the rule.
- *Twos and threes, not ones and twos.* The game is built around a three being worth one and a half twos. Counted as ones and
  twos a three is worth double. It is a setting (`ones`).

## Cory's court rules (Dec 26, 2026)

`ParkRules.court`, on at the Cage and in three on three against the computer's teams; not in the Old Gym, and not in games with friends (`old: true`).
Where something further down says otherwise for those two, this goes.

- **Gold is in** (`gold.ts`, all the numbers). What is let go in the gold goes in, unless it is really blocked. Its size, in whole steps of a sixtieth of a
  second, is the shooter's rating and the distance: a 74 has 3 from three, 5 from the middle, 6 close in; twelve points are about one step. The green edge
  beside it is good 65 of 100 times with nobody on him and 28 with somebody all over him; outside both it is a miss.
- **A man on him makes it smaller** while he holds the ball (`bothered`): by standing there, by how near and how long he is, and most by a jump at the right
  moment. The same for everybody: the computer's men let go with a hand of their own (`handOf`) against the same gold.
- **A check after every score**, ball to whoever was scored on, live and cleared: nothing is taken back. Only what is won in play (a defensive rebound, a
  steal, a loose ball) goes back past the arc. It takes about 2 s, 0.93 of it the exchange (`QUICK`), and the computer's man
  stands a fifth of a second before he goes; a tap has it live a sixth of a second later.
- **Over the line is dead**: a loose ball that comes down beyond it, or a person who walks over it with the ball. (Nobody is put out by somebody
  else's body: without his own thumb he stops at the line.) The other side's, up top. Nothing plays off
  the fence any more. The computer's men stay inside.

`scripts/gameday/court.ts` counts it, `OLD=1` the rules of before.
- **On the ball** (`onball.ts`, Dec 26): a person's man slides along with the man he guards while the thumb goes that way (a
  quarter of a second late is enough), and gets a step ahead of him if it stays there. Crossed over while he slides he loses a
  step and never falls; turn the thumb with him and he pushes off. In front of a drive in time he stops it ("SHUT HIM DOWN").
  A jump on time says "On time" as it is pressed and the other man's bar gets a push. A resting or wrong thumb gets nothing.

## What only the park has
Cory: "more arcade feeling ... unrealistic animations that just look cool", and then "don't do too much, just make sure it's
really cool". So these, and no more until Cory asks:
- **Air.** A dunk takes off from about 11 feet out (18 at the longest), hangs much longer and goes higher than in any other
  mode, and the picture goes up with him.
- **A dunk nobody answers goes in.** What stops one is a defender who does something: BLOCK on time, a chase-down, or a body
  that stood in his way when he took off. Met late or badly, it goes in over him. Lay-ups and jump shots keep their timing.
- **Style sets a team on fire.** The HEAT bar fills faster when a team does something else than last time (dunk, lob, three,
  block, steal, ankle breaker; the pass that made a basket counts), and loses a little when it repeats itself. About 3 or 4
  times a game. **Only on fire:** a dunk starts from the free-throw line and beyond and only a jump timed right stops it; a man
  with nobody in front of him throws it off the glass to himself (about once in two games); a man who is broken down slides
  ten feet and is out for a second and a half at the most.
- **The answer:** a blocked shot at the rim flies flat into the fence, and one man of each team races for it.

Both teams play by all of it.

**A or B, by the score** (`play/ahead.ts`, kept on the phone, not in the Old Gym or with friends). A is how it always was. In B, for
both teams: the man on the ball goes where you are going and holds his ground by the rim; what a move does to him is what his feet
were doing (no dice); a man who is beaten gives way, he is no wall; a dunk needs an open lane, else it is a lay-up; BEAT HIM is said
when you are past him.

### The very first basket

In the first game somebody ever plays on this phone, once in three on three and once at the Cage, the gold on the shot bar is wide (`WIDE`, a sixth of a
second either way) until he has made a basket. What is let go in it goes in; outside it a shot is what it always is. Then never again. The doors ask
`firstBasket` (kept.ts) and pass `wide`; games with others never do. Let go an eighth of a second late, give or take, the first shot goes in 78 of 100
times in place of 27 to 34 (`scripts/gameday/first-shot.ts`).

## You and your teammates
You are one player all game, as in a career game. Buttons: SHOOT, PASS, MOVE with the ball; SCREEN, CALL, CUT without it;
BLOCK, STEAL, TAKE (guard the man with the ball) on defense.

**Who you are** (`squad.ts`). One of your own basketball career players, or a stand-in if you have none. A career player comes
as his build grows up, not as he is today (at 18 a build is rated about 60 on the park's scale and could not win a game), and
is then brought to the park's level with the shape of the build kept: every rating moves by the same amount, so a shooter is
still the shooter and a great build has a point or two over an ordinary one. His face, hair, tattoos and number are his; the
clothes are the park's. The park only reads a career save. Nothing is ever written to one.

**The two with you** are the computer's: the two kinds of player you aren't, rated half the way from the park's level toward
you. They
- never stand and watch: if you hold the ball, within a second one cuts or the big man comes up to screen, and they keep going;
- come out past the arc when it has to be taken back;
- throw it to you when you call for it and are open, and give it back sooner than force a shot of their own;
- take the open shot when you find them;
- guard their own men, and never reach or jump for you. If you get beaten, that basket usually counts.

### His part in a game

`scripts/gameday/part.ts`, 300 games each against all eight teams, in A and in B. A teammate who has just won the ball back gives it to the person at
once if he is free, wherever he stands, and the person brings it out himself. Before that the teammate brought it out for him.

| | average, A | average, B | good, A | good, B |
|---|---|---|---|---|
| Longest wait in a game, s | 17.0, now 15.6 | 18.1, now 16.3 | 17.2, now 15.9 | 17.9, now 16.2 |
| One game in ten has one over, s | 24, now 21 | 25, now 21 | 23, now 20 | 25, now 20 |
| He has the ball in all, s | 26, now 32 | 29, now 36 | 28, now 34 | 32, now 38 |
| His share of his team's points | 79, now 78% | 77, now 75% | 79, now 75% | 78, now 75% |
| Wins in 100 | 63, now 63 | 64, now 62 | 81, now 80 | 84, now 82 |

More than half of the longest wait is the other team's own trip (9 s of 16). Nobody lost a game he had no part in: the average and the good thumb never
had it five times or less, and never scored two points or fewer in a loss.

### What reading them is worth

`scripts/gameday/reads.ts`, 250 games each, the average thumb with the ball and five different thumbs without it (A / B):

| On defense he | stops a game | a trip of theirs is worth | wins in 100 |
|---|---|---|---|
| stands in front, no buttons | 5.2 / 5.8 | 1.36 / 1.31 | 49 / 50 |
| reads about half | 6.5 / 7.6 | 1.19 / 1.12 | 70 / 66 |
| reads well (a quarter of a second, nine of ten) | 7.8 / 8.6 | 1.04 / 1.01 | 82 / 77 |
| presses for everything | 4.1 / 4.9 | 1.48 / 1.40 | 36 / 41 |

So reading is worth 2.6 to 2.8 stops a game, and mashing costs one. But it hardly ever ended in a steal of his own (0.4 a game): what he got for being
right was mostly a finger on the ball, about six times a game, and they kept it. Hence:

**Two fingers** (`parkSecond`). The second finger he gets on the ball in the same trip, both on gold, is his ball. No dice; it is over with the trip; the
first is said (`one` on the `tip` event, park-calls.ts has the words) and heard. A thumb that reads well then has 1.3 to 1.7 steals of his own a game, 0.6 stops more, and wins 84 to 87 of 100
in place of 78 to 82. An ordinary one has 0.5 to 0.7 steals and wins the same; one that presses for everything gets nothing (36, 35, 42 and 40, as
before). Not at the Cage: a good thumb would beat the third to the sixth man 5 to 12 more times in 100.

## The teams
Weakest first. Each has one thing it does well and one way to beat it, and its card on the Park page says both, and how it shoots.

| | Team | Good at | Beaten by |
|---|---|---|---|
| 1 | Sunday Shift | Going after every miss | Nobody helps: beat your man and the lane is empty |
| 2 | Deep End | All three shoot it | Small and soft inside: drive them, take their misses |
| 3 | Quick Hands | Taking the ball: in your shirt all game | They gamble: a fake sends them flying, a cut goes behind them |
| 4 | Rim Rattlers | Quick, above the rim: drives and dunks | None of them can shoot: stay off them, wall up the lane |
| 5 | The Lighthouse | The biggest man in the park, at the rim at both ends | He can't leave the paint: shoot over them or pull him out |
| 6 | Screen Door | The pick and roll | The third man can't hurt you: help off him |
| 7 | Night Watch | Defense: they help, get back, and don't bite | One man does all their scoring: take him away |
| 8 | The Regulars | No holes, and they change what isn't working | Late and close it is always the same man with the ball |

All names are made up. The order is counted (Dec 27, `scripts/gameday/team-order.ts`): an ordinary thumb wins 85, 63, 59, 53, 51, 48, 49 and 46
of 100, 1,200 games each. The Rattlers were second until then; nobody was made stronger or weaker for it (`mind` keeps what they are).

### How they get harder
A team is three men and a way of thinking (`Brain`). What the men can do (shooting, legs, size, hands) is one budget for every
team, spent differently by each: a test checks it stays within a few percent from the first team to the last. What climbs is
how they think: shot choice, seeing the open man and the cutter, moving without the ball, help on a drive and who takes the
shooter afterwards, a man who stays home in front of the rim, changing what keeps beating them, looking after the ball, how
soon they see a cut or a fake, and how well they let go of a shot.

Things every team does, because not doing them was a fault and not a level: guarding the line (nobody is left alone behind
the arc straight after a check, while the ball is taken back, or when it comes back to him), and going out with the man
taking the ball back.

Nothing adds to a make chance by itself, changes the score, helps the team that is behind, or sees a button before it is on
the screen.

**How they shoot.** In this game a person's shot is worth more when he lets go on time: up to about 13 points of make chance.
The computer's shots never got that, and measured, a person who can time a release then outscores any team from three. So in
the park the computer's shooters are judged by the same rule (`Brain.touch`): each team lets go like a person of its level
would, never better than the test player we call good, the same all game, and the team's card says so.

## How hard it is
**The squad's own level is what sets it.** The teams' men are rated about 85 on the franchise's scale. A squad rated 85 too,
with a good player in it, won 76 to 96% against every team, and six changes to how the teams defend moved that by nothing
(two were kept because they fixed plain faults; four were measured and taken out). A squad rated 75 won 83%, 55% and 35%
against teams 1, 4 and 8. So the stand-in squad is rated `PARK_PAR` (squad.ts), a little under the teams: equal rules, the
teams' men a little better, the person's play making the difference.

Marks set by the lead: a good player wins 70 to 80% against teams 1 to 4 and 55 to 65% against 5 to 8; an average one about
60% against team 1 and 40 to 50% in the middle; a masher clearly loses; each step up a little harder.

Measured with the squad at 81, where it is now, 100 games a cell (plus or minus 10 points), one scripted person in the first
seat (`bun scripts/park/play.ts <team> <good|average|masher> 100 1000`). In brackets, the squad at 79:

| Team | Good wins | Average wins |
|---|---|---|
| 1 Sunday Shift | 92% (92) | 86% (63) |
| 4 Quick Hands | 66% (61) | 47% (46) |
| 5 The Lighthouse | 58% (49) | 37% (33) |
| 8 The Regulars | 66% (50) | 39% (39) |

Against the marks: good is on them against teams 5 and 8 and a little under against 4; average is on them against 4, a little
under against 5 and 8, and well over against team 1. Team 1 is easy on purpose: it is the first team anybody meets. A masher
won 0 to 23% against every team with the squad at 85, and less since.

What the scripted players are: "good" reads the lights in about 260 ms and makes some mistakes, "average" is slower and misses
half of them, "masher" throws his thumbs at everything. They are not people. The good one never misses his moment and never
tires of the best shot, so he is probably a harder marker than anybody on a phone. Only people can say whether it is fun.

**What a squad's points are made of** (`bun scripts/park/breakdown.ts <team> <who> 40`): the person's own shots, not second
chances and not his teammates. Against the top team: about four dunks a game (seven in ten made, a set body in the way of six
in ten), two or three shots over a man he has just broken down (nine in ten made), two or three threes. He loses the ball on
fewer than one trip in twenty.

## Several people
The game takes people as seats: seat k plays one squad man for the whole game. Every input carries its seat
(`ParkGame`, `game.ts`): `[step, seat, code, a, b]`, the same codes the full-court game uses. A person can leave a seat and
come back; the computer plays his man meanwhile. `save()` and `load()` carry the score, who has the ball and who is a person
onto another phone that takes the game over; the play itself starts again with a check.

Underneath, the full-court game knows one person a team. So one seat at a time gets its full one-player controls (the man on
the ball, or guarding it, or whoever pressed last); the other seats' men are steered from their sticks. That works and is
tested, but a second and third person have never been played by hand. People on both teams are being built by Park online.

## One on one at the Cage

`one.ts` (who comes, the row) and `stand.ts` (how he guards, and the one thing he does). Him against one man, first to 7, ones and twos, no win
by two. Win and the next man comes; lose and the row is over. Walking out is a loss (`afterOne(row, null)`). The row and the best row are only
worked out here; nothing is saved yet.

- **Nothing is checked** (`ParkRules.run`). Whoever was scored on has the ball about a third of a second after the basket, and takes it back past the
  arc himself. Until he is there nobody can strip his dribble (`Park.free`). The only checks left are the start and after a whistle.
- **Who scores does not keep it** (`run: "winner"` would). Counted that way, the average thumb had the ball three times or less in 51 of its 55 losses
  to Hammer and scored nothing in 31; this way in none, and nothing in 2 of 43. A loss he had no part in is no reason to go again.
- **A miss that rolls away is for whoever is there first** (`openBall`, more than 12 feet from the rim). No dice and nobody's side; he runs, he doesn't
  slide. The computer's man needs 0.7 s to see it, a person's man starts by himself only after 0.9 s, and both run to where it is going. From about the same distance he gets it 25 of 100
  times if he never moves, 29 late (0.6 s), 46 ordinarily (0.35 s) and 51 at once (`scripts/gameday/first-to-it.ts`). Before, it made no difference.
- **After four minutes of play the next basket wins**, whoever makes it and however the score stood (`ONE.last`; the event `sudden` says so once). It takes
  him to 7, so the winner always has more. What was played before a cut-off counts (`ParkSave.ago`).
- **He can't guard both.** Up on you he takes the jumper away, a step and a half off he takes the way to the rim away. What went in against him
  last is what he takes away next (no dice), and he stands that way before it is live, so it can be seen.
- **A dunk is for a man who has left the other one standing** (`leftStanding`): from no more than 8.5 feet, with him down, frozen or 5 feet away.
  On fire, a throw off the glass to himself still goes.
- **Each of the 24 men always does one thing** (`Habit`), every time, and each has an answer:
  - goes left / goes right: he stands with it for nine tenths of a second first, in that hand. Stand on that side and he is stopped. Stopped twice,
    he throws up a bad one.
  - never drives / shoots at once / always stops for the short one: be right up on him and little is left of the shot.
  - only wants the rim: stay off him out there and wait for him; he is stopped.
  - holds it until the clock is low: be right up on him as he goes; he is stopped.
  - shades one side: go the other way and he is on the wrong foot.
  - stands off: shoot. Up on you: go by. Goes up at every fake: fake. Keeps reaching: go as he leans. Always shows it first, whatever he does then: stay down.
- With ones and twos a shot from past the arc is worth twice a near one, and the computer's men count it so (`worthOf`).

**Each of the 24 is known by one thing**, seen from the game's camera (`one-looks.ts`: hair, beard and build, with the list of who has what;
`clothes/one-outfits.ts`: clothes). Only in one on one; looks only. Nothing on them is ever the player's color. They keep their team's color on top unless
it is his. The two teams whose second color is a blue or next to one have another beside it (orchid, teal) against somebody in blue: before that, nine men
came in the same orange. All 24 in a picture: `scripts/park/cage-men-shot.ts`.

Counted with the scripted good thumb and the test squad's first man, 150 games a man, give or take 8 (`scripts/gameday/row.ts`):

| Man | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Wins in 100 | 96 | 97 | 98 | 76 | 67 | 73 | 59 | 66 | 65 | 61 | 70 | 49 |

| Man | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Wins in 100 | 44 | 43 | 43 | 41 | 41 | 35 | 38 | 37 | 33 | 25 | 9 | 8 |

The average thumb: 83, 87, 69, 46, 36, 59, 35, 46 against the first eight. Without a second chance about half of a good thumb's rows are over by the
fifth man, about half of an average one's by the third. A game is 1.0 to 2.0 minutes with the good thumb. Dunks are at most 17 in 100 baskets
for it, 24 for the average one against the first eight.

**What finding out is worth** (`KNOW=1`: a thumb that uses what he always does). The men who always go one way, 200 games each, average thumb: Jet 46
to 66, Slip 40 to 66, Lantern 34 to 71, Lefty 42 to 64; good thumb: 76 to 88, 65 to 80, 61 to 84, 70 to 79. The others, average thumb, counted when who
scored still kept the ball and with somewhat other points: Pops 82 to 98, Doc 34 to 48, Hammer 17 to 27, Magpie 8 to 18.
Within chance: Net, Owl, Rain, Knock. Not counted: stands off, up on you, goes up at fakes, reaches, shows it first (the script has no answer to them).

## Not done yet
- The second and third seat have only ever been pressed by tests.
- A person's own thumb for throwing it off the glass on fire (today it is MOVE alone on the way in, on fire or not).
- Looked at on the court and right: the check after a basket, the exchange that starts a game, the lit line, the long dunk,
  the flat block into the fence. Not seen by me on the court: the walk after a whistle, the slide and the glass slam on fire
  (Basketball animations has filmed the last two).
- A real career save has not been through `parkSquadFor`: only the builds' numbers.
- Football's park, five on five pickup and clubs: later.
