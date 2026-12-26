# Park: the squad mode's game

Three on three at one basket against the computer's teams. You are one man of a squad of three; today the other two are the
computer's, later they can be friends. It is its own mode, apart from online. Everything is in `src/lib/park/game/`, and none of
it exists unless a game is started with the park option, so every other mode plays exactly as before (`same.test.ts`).

Try it: `bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.config.ts`, then `http://127.0.0.1:5292/play.html`.

## The rules of the court
- **One basket.** Nothing turns round when the ball changes hands.
- **First to 21, win by two. Twos and threes.** No clock, no quarters. A game takes about four minutes.
- **Loser's out, and a check after every basket.** The play stops: the basket has its moment, everybody walks to his spot,
  the defender at the top gives the ball to the man he guards, and it is live. About two and a half seconds, never more than
  three; a tap skips the walk. No clock runs. The person on defense is walked to his man too, so he starts on him.
- **Take it back** only when nothing stopped the play: after a defensive rebound or a steal the ball has to go past the arc
  (on the dribble or with a pass) before that team can shoot. An offensive rebound can go straight back up.
- **12 seconds to shoot**, counted from the moment it is cleared.
- The game starts with a check too, and so does play after the few whistles there are (there the men are placed, not walked).
- **No free throws.** Nothing is called on a shot. A bump on the floor gives the ball back at the top.
- The arcade game's own rules are all on: wind-ups you can read, gold lights, ankle breakers, posters, lobs, HEAT.

Why these, where there was a choice:
- *Loser's out, not make it take it.* The computer can't go on a run you never get to answer, and neither can you. It keeps
  games close without anything being given to the team that is behind.
- *A check after every basket.* The first version took the ball straight out from under the rim so the game never stopped.
  Cory played it and wanted the stop: "after a score we should check and the only time we just clear it past the 3 pt line
  is off defensive rebounds". So that is the rule.
- *Twos and threes, not ones and twos.* The game is built around a three being worth one and a half twos. Counted as ones and
  twos a three is worth double, and shooting threes is all anybody should do. It is a setting (`ones`), and a game to 21 that
  way takes about twice as long.

## What only the park has
Cory: "more arcade feeling ... unrealistic animations that just look cool", and then "don't do too much, just make sure it's
really cool". So three things, and no more until they have been played:
- **Air.** A dunk takes off from about 11 feet out (18 at the longest), hangs much longer and goes higher than in any other mode.
- **A dunk nobody answers goes in.** What stops one is a defender who does something: BLOCK on time, a chase-down, or a body
  set in his way before he left the floor. Met late or badly, it goes in over him. Lay-ups and jump shots keep their timing.
- **Style sets a team on fire.** The HEAT bar fills faster when a team does something else than last time (dunk, lob, three,
  block, steal, ankle breaker; the pass that made a basket counts), and loses a little when it repeats itself. On fire, a dunk
  starts from the free-throw line and beyond, and only a jump timed right stops it. About 3 or 4 times a game.
- **The answer:** a blocked shot at the rim doesn't drop at his feet, it flies into the fence, and one man of each team races for it.

Both teams play by all of it. The pictures for the long dunks are still today's, stretched; new ones are being drawn.

## You and your teammates
You are one player all game, as in a career game. Buttons: SHOOT, PASS, MOVE with the ball; SCREEN, CALL, CUT without it;
BLOCK, STEAL, TAKE (guard the man with the ball) on defense.

Your two teammates:
- stand where there is room for three, and come out past the arc when it has to be taken back;
- cut when their man turns his head, and roll after a screen;
- never stand and watch: if you hold the ball, within a second one cuts or the big man comes up to screen, and they keep going;
- throw it to you when you call for it and are open, and give it back sooner than force a shot of their own;
- take the open shot when you find them;
- help when you are beaten, and never reach or jump for you.

## The teams
Weakest first. Each has one thing it does well and one way to beat it.

| | Team | Good at | Beaten by |
|---|---|---|---|
| 1 | Sunday Shift | Going after every miss | Nobody helps: beat your man and the lane is empty |
| 2 | Rim Rattlers | Quick, above the rim: drives and dunks | None of them can shoot: stay off them, wall up the lane |
| 3 | Deep End | All three shoot it | Small and soft inside: drive them, take their misses |
| 4 | Quick Hands | Taking the ball: in your shirt all game | They gamble: a fake sends them flying, a cut goes behind them |
| 5 | The Lighthouse | The biggest man in the park, at the rim at both ends | He can't leave the paint: shoot over them or pull him out |
| 6 | Screen Door | The pick and roll | The third man can't hurt you: help off him |
| 7 | Night Watch | Defense: they help, get back, and don't bite | One man does all their scoring: take him away |
| 8 | The Regulars | No holes, and they change what isn't working | Late and close it is always the same man with the ball |

All names are made up.

### How they get harder
A team is three men and a way of thinking (`Brain`). What the men can do (shooting, legs, size, hands) is one budget for every
team, spent differently by each: a test checks it stays within a few percent from the first team to the last. What climbs is
how they think:

| | A first-level team | The last |
|---|---|---|
| Shot choice | takes the first thing it sees | passes up a poor jump shot for what the play can still get |
| Seeing the floor | misses the open man | finds the cutter, and the man left alone when help comes |
| Without the ball | stands | fills the right spot, cuts, rolls |
| A teammate is beaten | nobody comes | help comes at once, the third man plays two, the nearest takes the shooter |
| The ball is taken back | they watch it | already up on the men it could go to |
| What keeps beating them | nothing changes | they sink or come up; the man who keeps scoring gets a second defender, and is denied the ball |
| Looking after the ball | loose | careful, and more fakes for anybody who jumps at everything |
| Feel for the game | slow to see a cut, a shot or a fake | quick |
| Letting go of a shot | like a beginner | like a good player |

Nothing in it adds to a make chance by itself, changes the score, helps the team that is behind, or sees a button before it is
on the screen.

**The last line is the one to know about.** In this game a person's shot is worth more when he lets go on time: up to about
13 points of make chance. The computer's shots never got that. Measured, a person who can time a release then scores about
1.3 points every time he shoots a three, whoever guards him, and no team could keep up by thinking. So in the park the
computer's shooters are judged by the same rule as yours (`Brain.touch`): each team lets go like a person of its level would,
a beginner at the bottom, a good player at the top, never better than the test player we call good. It can be turned off for
any team by leaving the number out.

## Several people
The game takes people as seats: seat k plays one squad man for the whole game. Every input carries its seat
(`ParkGame`, `game.ts`): `[step, seat, code, a, b]`, the same codes the full-court game uses. The same setup and inputs replay to
the same game. A person can leave a seat and come back; the computer plays his man meanwhile.

Underneath, the full-court game knows one person a team. So one seat at a time gets its full one-player controls (the man on
the ball, or guarding it, or whoever pressed last); the other seats' men are steered from their sticks. That works and is
tested, but a second and third person have not been played by hand yet, and they don't get every light the first one does.

## Measured
Commit eb7bb9f9, 40 games a cell (so plus or minus 15 points), one scripted person in the first seat with two computer
teammates, twos and threes to 21. "Good" reads the lights in about 260 ms and makes some mistakes, "average" is slower and
misses half of them, "masher" throws his thumbs at everything (`bun scripts/park/play.ts all good 40 100`).

| Team | Good wins | Average wins | Masher wins | Points a trip, squad v them (good) |
|---|---|---|---|---|
| 1 Sunday Shift | 95% | 50% | 13% | 1.49 v 0.85 |
| 2 Rim Rattlers | 98% | 70% | 10% | 1.49 v 0.72 |
| 3 Deep End | 93% | 68% | 18% | 1.58 v 1.07 |
| 4 Quick Hands | 90% | 83% | 20% | 1.50 v 1.03 |
| 5 The Lighthouse | 80% | 68% | 5% | 1.52 v 1.07 |
| 6 Screen Door | 85% | 45% | 3% | 1.44 v 1.05 |
| 7 Night Watch | 80% | 40% | 0% | 1.36 v 1.01 |
| 8 The Regulars | 83% | 65% | 8% | 1.55 v 1.07 |

Against the target (good 55 to 65% at his level, average 40 to 50%, a masher clearly loses, the next level looks beatable):
- **A masher clearly loses** to every team: 0 to 20%.
- **Good and average are well apart** (about 25 points). What separates them is defense: a dunk nobody answers goes in, and the
  good player answers.
- **A good player wins too much**, 80 to 98% everywhere. No team is yet his level. His squad scores about 1.5 a trip: about four
  dunks and three threes a game go in against even the best team.
- **An average player** is at or near the target against the last three teams and the first, and too comfortable in the middle.
- **The ladder is not even**: Quick Hands (4) is easier than the two before it, and Sunday Shift (1) is harder for an average
  player than it should be for a first team.

A game is about three minutes. Dunks: about 12 tried and 8.6 made a game, taken off about 11 feet out. On fire about 3.5 times a game.
Only people can say whether it is fun.

## Not done yet
- Nobody has played it on a phone. The test page uses today's arena and today's screen.
- After a whistle the men are placed for the check; walking to it waits for its move to be drawn.
- The second and third seat are rough (above).
- Created players, outfits and the park's own courts are other chats' work; the game takes any three players.
- Football's park, five on five pickup and clubs: later.
