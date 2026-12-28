# Football movement (branch `claude/animations-football`, started Dec 23, 2026)

Basketball's half and the licences are in `animations-overhaul.md`. Every football move here is made by us; nothing was downloaded.

## How it was
After the whistle everybody ran on the spot. A juke moved one arm. A tackle or dive was a stiff plank over the grass. There was
one fall, legs in the air. There was one way to carry the ball, always the right arm.

## How a move is made (`scripts/athlete/football/`)
- `kit.py`: a move is drawn in the world: where he goes, which foot is down when and where, how he leans, where his hands are.
- `phys.py`: weight. From the hit on, two or three men are bodies with mass that bump into each other and the grass while their
  muscles hold a shape. Tackles, falls and dives go through it. A waist can only turn so far (`waist`).
- `carry.py` ball-carrier moves, `tackle.py` tackles, dives, slide, missed tackles with getting up.
- `sh run.sh tackle` works out what changed, in four parts (kept in `../source/football/cache`). Then
  `blender -b --python build.py` writes `football-<hash>.bin` and `football-data.ts`. `verify.py` unpacks the file and compares,
  `smooth.py` finds joints that jump.
- Look at it: `bun x vite --config scripts/athlete/football/vite.config.ts` (5321). `clips.html` moves by themselves, `film.html` real
  downs, `check.html` many downs with a report. `OLD=<older copy> PORT=5322` for the old game.

## In the game
- `gameday/football-moves.ts` picks the version (situation, size, ratings, a changing pick, never twice running, Career's own
  choice first). `Stage.made` in `stage3d.ts` turns the sim's events into moves; `Rig.show` plays one.
- A tackle is drawn on one piece of ground both men share (`Rig.own.ground`), so they stay lined up. `Going.from` in `athlete.ts`
  carries over what he was doing.
- The gameplay is unchanged: the same press does the same thing at the same moment.

## Done
| Group | Versions |
|---|---|
| With the ball | 6 jukes and 3 spins each way, 3 ways to lower the shoulder, 2 stiff arms, hurdle, 4 staggers, 3 dives, slide |
| Tackles | 4 from the front, 4 from the side, 3 from behind, 1 by two men, 1 sack |
| Missed tackles | 4, each getting back up |
| After the whistle | everybody pulls up over a few steps |
| Catches (`receive.py`) | 16: chest, high, low, snatched away, across him, over the head, over the shoulder, back shoulder, two leaps, one hand up and on the run, through contact, toe drag, diving, sliding; now and then one pops up and he gets it back; 2 drops |
| Receivers | 4 releases off the line, 4 route breaks, each to either side |

| Before the snap (`stand.py`) | 17 stances: quarterback under center and in the gun, 2 for backs, 3 for receivers, 2 for the line, 4 up front on defense, 3 linebacker, 3 in the secondary; pointing, calling out, signals, the leg lift, a clap |
| Quarterback (`line.py`) | the snap flies back to him, 2 ways to hold it, 9 throws, handoff, play fake, pitch, throwaway; the back opens his arms for it |
| Blocks and rush | 4 ways to block and 3 to rush while locked up, hands on the other man's pads; 6 moves to get off a block, 2 ways to lose one |
| Coverage | 4 swats, the punch at the ball, losing his balance; press is the receivers' releases |
| After the play | slow get-ups from front and back, a quick one, 4 ways to stand around, 9 celebrations (the spiked ball bounces), arms out in disbelief |
| Between plays | everyone walks back: the offense stands in a huddle behind the ball, the defense loose on its side (`Stage.home`); after a score they go to the man who scored |
| Kicks | 2 field goals, a punt dropped on to the foot, a holder on one knee |

Football's file: 400 KB for 175 moves (each man of a tackle counted).

A catch is held to the ball's own clock (`Rig.take`, `grab.t`): frame 11 of every catch is the ball in his hands, `TUCK` in
`football-moves.ts` says when he puts it away. Route breaks go by the sim's route (`Stage.corners`), so in an online game the phone
that only watches doesn't show them.

`Athlete.base` holds a pose that goes round (stances, locked up, waiting); `play` puts one-off moves over it. `Stage.poise` decides
who holds what. `Athlete.turning` must be on during a made move: the cushion in `athlete.ts` would take a fast turn of the hips for
a glitch. The ball's trips between hands are `Stage.hop`.

## Measured (24 plays with the 4 seconds after each, `check.html?n=24&after=240&pre=60`, the untouched old game beside it)
| | Old | Now |
|---|---|---|
| Joints that jump, per 1,000 men and frames | 4.71 | 2.52 |
| A foot on the grass moving anyway (heights a second) | 0.66 | 0.37 |
| … faster than half a height a second | 32% | 21% |
| Working out 22 players, a frame, on this PC (no drawing) | 1.6 ms | 2.1 ms |

## Not made, or not done
- Hurdling a standing man, cut blocks, chips and pancakes: the game has nothing they would belong to. `bxDown` (a blocker put on
  his back) and `qbPump` (a pump fake) are made but not used: a fake throw would fool the person playing defense for nothing.
- Helping someone up, a long snap, a kickoff (there is no kickoff scene).
- Walking and running are still the shared recordings; backs lean further than linemen (`Athlete.bow`), that is all.
- Not looked at: a real iPhone, a full game from start to finish on a phone, an online game on two phones.

## On the players session's new bodies (checked Dec 23, 2026, commit 112335f, in a throwaway merge)
- Tackles, jukes, spins and carrying hold up: arms go round the bigger men, nobody passes through anybody.
- Merging it: only import lines conflict in `stage3d.ts` and `player3d.ts` (keep both sides' lines). No joint had to move.
- To look at at that merge: a blocker's or a side tackler's foot sometimes jumps for one frame (`check.html?new=1`), linemen's
  stances and blocks (still the old drawn ones), and catches with the new hands.

# The arcade set (Dec 25, 2026)
Same move names, drawn for `docs/arcade-style.md`: wide, low, wound up, hit hard and held. Behind `arcadeOn()`
(`src/lib/rebuild/arcade.ts`), off for everybody; `?arcade=1` turns it on in one browser. `athlete/football-set.ts` picks the set
once, and only that one is downloaded: 525 KB, against 400 KB for the ordinary one.

| File (`scripts/athlete/football/`) | What |
|---|---|
| `act.py` | The way of drawing: whole-body poses on a clock, every part on a spring, planted feet left alone |
| `astand.py` | Stances (five ways along the offensive line), blocks, waiting, the pocket, and seven ways of getting about |
| `acheer.py` | Celebrations and signals |
| `arcade.py` | Throws, handoffs, kicks; and every other move of the ordinary set made again deeper, wider and harder |
| `build_arcade.py` | Packs it: `sh run.sh astand`, `sh run.sh arcade`, then this one in Blender |
| `phone.html` | Whole downs as a phone shows them (844x390); `arcade=0` or `1`, `moves=1`, `to=<folder>` to film |

What differs in the game when it is on:
- Running is drawn, not recorded: `gaits()` mixes the eight strides by speed and direction (`Athlete.strides`).
- A throw leaves his hand at frame 8, not 4, up to 0.27 s after the game has thrown it (0.12 s in the ordinary set); the ball then
  catches up with its flight. Where and when it lands is the game's, unchanged. Lining up a throw winds him up (`pkAim`).
- Linemen side by side never stand alike. It goes by the spot of the ball, never by the play, so it gives nothing away.
- Two men of a side in one spot are drawn shoulder to shoulder.

Drawn from nothing: stances, blocks, running, throws, handoffs, jukes, spins, trucks, stiff-arms, celebrations, signals. Made bolder
from the ordinary set by rule: catches, hurdle, dives, most tackles, rushes, swats, getting up, kicks.

## Round two
| File | What |
|---|---|
| `amoves.py` | Jukes, spins, trucks and stiff-arms drawn from nothing, each with its own outline; the punch and the jolt as two linemen meet |
| `atackle.py` | Hits by three and four men, a man turned over in the air, the pancake; `STOP` = how long a big hit hangs |

- Two locked linemen keep the same time (`Athlete.beat`): one surges as the other gives. They are drawn as close as their pads let
  them. Down low they drive (`goDrive`); before, any step stood them up straight.
- Pancakes (`Stage.finish`) come only after the whistle, so they change nothing that happened. At most two a play.
- `gaits()`: a foot leaves and meets the grass going back as fast as the grass does, toes clear in between.
- `Athlete.steady` and the turn in `Rig.update` limit how fast an arm swings and a man faces about.
- After a score the beaten side walks off, out of the picture.
- The ball stays in his throwing hand up to 0.27 s after the game has thrown it, so the wind-up shows. It lands when and where it did.

Measured with `check.html?new=1&n=40&after=300`, both on the sculpted bodies, the same 40 plays with the same results:
| | Ordinary | Arcade |
|---|---|---|
| Joints that jump, per 1,000 men and frames | 2.25 | 1.55 |
| A foot on the grass moving anyway (heights a second) | 0.36 | 0.21 |

(The arcade count is from just before the last change, which only moves where men walk after a touchdown.) File: 525 KB against 400 KB.
With the switch off, 12 plays give exactly the same report as the code before any of the arcade work.

Not looked at: an iPhone, an online game on two phones, a sack celebration in a whole down.

## Round three and the first pack
The joined branch (`claude/arcade-moves`) is in. The switch is `arcadeFootball()`. New moves go in packs (`docs/arcade-packs.md`):
`pk_jukes.py` and `pk_tackles.py`, built by `build_packs.py` after the core. `Rig.show` asks `ready()` once, as a move starts.

- A dive used to go over 3.27 heights, where the number that holds his place turns over: he was thrown 19 yards. The build refuses that now.
- Pass blocking: feet chop, hands come off and are shot back in, he is rocked back and leans, each pair on its own beat. A back who stays in
  has his hands up and looks for somebody (`blBack`). The quarterback looks round, pats the ball and hitches up (`pkHold1`, `pkHold2`).
- After the whistle the big men shove off, step apart and out of the way of the ball. Everybody makes room for everybody, both teams.
  Whoever made the hit is up first.
- Pack nfl-jukes: 13 more moves (5 jukes and 2 spins, each to both sides, 2 trucks, 2 stiff-arms, 2 hurdles). Two more were dropped: from
  behind they looked like ones we have. The hurdles have not come up in a measured down yet.

`check.html?new=1&n=40&after=300`: 1.65 jumps, 0.249 sliding. With moves pressed four times as often and no quiet time
(`n=45&after=20&moves=4&pre=5&seed=9`): 4.58 and 0.56, where the ordinary set has 5.12 and 0.60. So the bar of 0.25 is met over whole
downs, not in the thick of one. Core 522 KB, packs 50 and 21 KB.

## Round four: the bar
- `settle.py` is the last thing done to every arcade move, core and packs: a foot counts as down only while it can really stay there and is
  clear of the grass otherwise, arms go round a big man's trunk, thighs and helmet, legs go round each other, and only the frames that are
  too sudden are eased. If it makes his legs rougher than they were, they are left as drawn. The strides (`go…`) don't go through it.
- Pack nfl-line, 14 moves (`pk_line.py`): four more ways to hold a rusher off, two to drive him, four to rush, two ways off a block, two of
  being beaten. Pack nfl-jukes is now 11 moves (17 with left and right): a spin and a truck failed the bar and were dropped.
- `bar.ts`: nfl-line 14 of 14, nfl-jukes 17 of 17, nfl-tackles 0 of 5, core-nfl 55 of 192 (35 before `settle.py`). A core move has no path for
  the bar to go by, so sliding is counted against it; and a man lying still after a fall is counted as frozen.
- In 40 downs (`check.html?new=1&n=40&after=300`): 1.34 jumps, 0.261 sliding (it was 0.249; the bar is 0.25). Linemen now stand up and walk
  after the whistle where they used to stay down in a squat, and most of the sliding is there.

## Round five: knockouts, badge moves, and hits drawn anew (Dec 25)
| File | What |
|---|---|
| `pk_knockouts.py` | Nine hits way bigger than life, getting up from them, and what the hitter does. When: `gameday/knockouts.ts`; shown by `Stage.knockout()` |
| `pk_stars.py`, `pk_stars_runs.py` | Takeover and badge moves, sets 1 and 2. The runs are drawn in a Python of their own: there are two files called `arcade.py`, and only one can be loaded |
| `acore.py` | Core tackles put right: the fall stays as it was, and only the limb that went wrong is drawn over it, while it was wrong |
| `hits.py` | Hard hits and chase-downs: `tkFront2`, `tkSide3`, `tkHitSide`, `tkBack1`, `tkBack3`, `tkHaul`, `sack1` |

- A big hit left to the physics from the first frame is a hug: both men stand there and sink. So the flight is drawn (off his feet, how far,
  which way over) and `phys.py` has him from when he lands (`flung`, `comer` in `hits.py`). Where the tackler is as they land decides
  the rest: under the runner, and the runner bounces off him; chest to chest over him, and they stay down.
- The four core misses are drawn whole in `amoves.py`, from the miss to being up again.
- After a cut from the grass he is measured from his own ground (`regrounded()` in `athlete.ts`), or his arms jump.
- None of the drawing needs Blender. The Python that comes with it runs `build_arcade.py` and `build_packs.py` by itself, in one thread. When
  trying a move by hand, put `scripts/athlete/football` first on the path, or the other `arcade.py` is loaded and the physics are softer.
- `film.html`: `ko=` shows a knockout, `measure=1` writes down where everybody lands. `check.html`: `rules=1` plays by the arcade rules, `why=`
  lists what jumps.
- `grass.py` is run on every move after `settle.py`: a hand, elbow, knee or foot in the grass is lifted out of it, unless that makes him rougher or pushes
  the limb into himself. 76 moves had one, up to half a yard deep. Those it can't help are left as they were.
- In real downs with the arcade rules (`check.html?arcade=1&new=1&n=15&seed=5&rules=1`, and seed 6): jumps 0.68 and 0.55 (0.70 and 0.59 before),
  sliding 0.227 and 0.231. With the switch off: 2.48 and 0.299, as before.
- The game spots the ball where a man was hit, so every tackle ends near there: `reel()` in `hits.py` draws all of them in alike until his hips are
  1.2 yards from it (1.6 at most). Before, the falls carried him up to 9 yards. One he has left far behind is not drawn in with him.
- `tkHit`, `tkFront4`, `tkToss`, `tkTrip`, `tkSwing`, `tkGang2`, `sack2` and `sack3` are drawn in `hits.py` too. In `tkHit` and `tkToss` the tackler stays on his feet.
- `tkSling` is new: from behind, and he ends at the spot or behind it. Nothing in the game picks it yet.

## From the whistle to the huddle (Dec 26)
`pk_after.py`, pack nfl-after. Who does what is `gameday/after.ts` (`plans`); the two-man part is `Stage.pulled()`.
- `afUp` and `afHelp`: a man on his back is pulled up by the nearest of his own. He waits for him, both start on the same frame, and their right hands
  meet at one place (`MEET`). `AWAY` in the pack and `far` in `pulled()` say how far apart they stand: change both or neither.
- `afOver`: a tackler who kept his feet (`tkHitb`, `tkTossb`) stands over him and tells him about it. The man stays down meanwhile.
- Walking, from the waist up: `afHang` (beaten), `afYap` (talks at the man beside him), `afPat` (for whoever made it), `afOff` (two big men letting go).
- `badge.html?arcade=1&n=80&each=2&moves=afUp,afOver` finds and films them in real downs. Give your server a port of its own (`PORT=`): on 5321 you may
  be looking at somebody else's folder without a word about it.
- `afFlag`: the man a broken-up pass was meant for wants a flag. Nobody is pulled up while somebody lies or stands where the two of them need to be,
  and only a man on his feet gets a pat. In 80 downs: 13 pulled up, 10 pats, 1 flag asked for.

## Big moments on defense, and a loose ball (Dec 26)
`pk_big.py`, pack nfl-big, 16 moves. Who does which: `gameday/big-moments.ts` (`big3`), by the kind of moment and by his weight; never what was done the
time before, whoever did it. Counted with `bun scripts/athlete/football/moments.ts 40 masher` (add `before` for how it was): 25 different ones where there
were 12, and the same twice running 0 times where it was 59 (in 40 games, 519 moments).
- Sack `bmSack` `bmDust` `bmBin`; broken-up pass `bmDoor` `bmWipe` `bmWave`; fourth down `bmTurn` `bmBye` `bmDig`; forced fumble `bmButter` `bmPocket`; pick `bmRead` `bmLook`.
- **Fourth down needs a word from the screen**: `stage.score(home, away, down, toGo)` before the snap. Nobody calls it yet, so those three are not seen in the app.
- A loose ball: `scramble()` sends the man who gets it, `heap()` up to two more on top of him (`lbPile`, `lbPile2`), and one of each side points (`lbPoint`).
  Nobody gets up from under somebody (`buried()`). `badge.html?…&loose=1` knocks the ball out of every other tackle, `&fourth=1` makes every third down a fourth.
- After the whistle, second pass: `afUp2` and `afHelp2` pull a man up who lies on his face; help goes to the man who had the ball first, from up to
  13 yards. 24 pull-ups in 80 downs, 63 hung heads. Most sacks never show a sack move: 93 of 131 are knockouts, and none of the rest came from behind.

## Park football: over a tackler's head (Dec 26)
`pk_fpark.py`, pack nfl-fpark. Hooked up at the Lot (stage3d.ts `overhead`): the side with the ball on fire (`sim.lit.o`) and the hurdle said clean. To see it: `lot-film.html?arcade=1&only=head`.
- `pkOver`: a hand on the man's back, a whole turn in the air, and he runs on. `pkUnder`: the man he goes over. For a side on fire only.
- When: the hurdle starts as `hurdle4`, whose first 8 frames it shares. On `beat:hurdle:<runner>:<tackler>:2` (clean) show `pkOver` with
  `from: 8 / 32`; then the picture never promises what the game hasn't said. The tackler gets `pkUnder` instead of `tkWhLow`, with `from: 8 / 46`.
- Where: his hand is on the man's back when the man stands 0.76 of a height in front of the place the runner jumped from, facing him.
- It is 6 frames longer than the hurdle (32, not 26), down on the grass again at frame 20. Whoever writes the rule: a hop of 0.4 seconds from the contact.
- A hitter who kept his feet after a knockout does the celebration of the moment (`big3`) in place of the flex or the stare, not after it: most sacks are
  knockouts, and it began 2.6 seconds after the whistle. Now 1.1 to 1.7.

## Receiver against corner: where they touch (Dec 26, BB Players/ONE-ON-ONE.md)
`pk_contact.py`, pack nfl-contact, always both men, started on one frame. What has daylight between them is pack nfl-duel (Football catch animations).
- The jam: `cbLoad` (two_duel.py) is his hands going back; `cbJam` starts where that ends and lands at its frame 4 (`LAND`, 0.13 seconds). The computer's corner lets them
  go so that they land when the flick no longer counts (`Stage.reached()`), a person's at his press (`jam:…:go`). `jam:…:hit` → `wrJam`, to the side the game knocks him.
- `jam:…:miss`: a person's corner → `cbStumble`. The computer's has had his hands knocked away: `dlKnock` and `cbBite`, not from this pack.
- A person's corner who hits as the ball comes (`ooBall.play` 2): `Stage.drives()` starts `cbPop` or `cbPopOff` before the ball is there; `oo:ball:hit` → `wrPopDrop` or `wrPopHold`.
- `oo:ball:swat`: the swat already on its way to the ball stays; only with none does `cbLate` / `cbLateMiss` play. `oo:ball:pick:1` → `wrRobbed`; the corner's half is a catch of his.
- After a break he has read: `cbHip`, a hand on his hip as they run on, at most every two seconds. Drawn, not used and so not in the pack: `cbWhiff`, `cbOver`.
- See them with the real rules and camera: `duel-film.html?arcade=1&only=jam,held,gone,swat,swat0,pick,pop,pop0`.
- `badge.html?…&jam=1` and `&hit=1` make these happen on the test page.

## Two men up for one ball (Dec 26, BB Players/FREE-FOOTBALL.md)
`pk_bump.py`, pack nfl-bump; which one is `bumps.ts` (tested), shown by `Stage.jostled()` on the words of play/air.ts.
- **In the air nobody shares a clock.** `air:bump:<one>:<other>:<1|2>` gives each man the piece for the side he was hit on, in his own jump: `abSide` (his left as drawn),
  `abBack`, `abFront`. Hips stay at half his height: how high he is, is the game's. Frame 0 is the touch; the grass may cut it off at any frame.
- **After it, on the grass:** `air:land:<who>:stumble` → `adStumble`. A fall is the jump's own (`ldBack`, with the getting up in it): the game has him down for 0.95 seconds.
  `adSide` and `adBack` are drawn for a man who stays down longer; nothing plays them.
- Drawn, no word for it yet: `ldHit` (hit as he lands, with `ldHitb`), `adOn` (comes down on a man, `adOnb`): pairs, one frame and one ground as in a tackle.
- Steered, not drawn (`up-together.ts`, tested; not called by anything yet): `follow` = what a hand does after it has knocked the ball away (spike, tip or slap, by where the
  ball goes); `beside` = two up side by side with no bump: the higher leans over with a hand on the other's shoulder, the lower is bent away under him, level they go shoulder
  to shoulder. Both give a trunk and a hand for `Rig.toBall`; a hand that is after the ball stays with it.

## Catching, rebuilt: two men up, and the defender (Dec 26, BB Players/CATCH.md)
Everything here is drawn round ONE moment, the contact of play/contact.ts: frame 8 (`CONTACT`, two-up.ts). Before it a drawing is stretched to the time the man had since his
press (`frameAt`), never at more than twice its speed: pressed later than 0.13 seconds before it he comes in partway; after it, it is stretched so that frame 17 (`DOWN`) is the moment the game has him on the grass (`contact.lands`); his own landing after that at real speed. In the air the hips stay at half his height, the rest is the game's.
- **Two up for it** (`pk_two.py`, pack nfl-two; `twoFor` in two-up.ts): winner and loser, not receiver and corner, always chosen together. Beside each other: `twOver` (takes it,
  both hands above the other's) or `twKnock` (slaps it away) with `twUnder` (one arm that stops short, bent away). From behind a man, both going the same way: `twBack` or `dfBehind`
  with `twFront` (shoved forward under him). `bring` puts them where they are drawn: 0.28 of a height beside, 0.26 in front; there no limb goes through another, facing each other too.
  On the real rules (3 times 70 covered balls) 102 of 112 balls that one of two jumping men gets have a pair; in the other 10 they are too far apart.
- **The defender alone** (`pk_defend.py`, pack nfl-defend; `chooseDefend` in defend-choice.ts): `dfSpike`, `dfWall`, `dfCross`, `dfBehind`, `dfBack` (over his own head), `dfPick`, `dfPickOne`, with the older swats
  and picks for balls on his feet or laid out. Where each hand is: defend-at.ts, written by `bun scripts/athlete/football/defend-at.ts`; run it after new ones.
- One he doesn't get: `within` puts his hand at the end of his arm towards it, and nobody is brought to it. Laid out he is like anybody (dives.ts): a diving pick is `dvSide`.
  `swDive` and `swFly` are not for this: the yards he flies are drawn into them, and the game carries him now.
- On his feet with somebody going over him: `ducks` in two-up.ts → `lnUnder` (pack nfl-land).
- **Played by `PairMan`** (air-pair.ts), one for each man of free football, asked by air-men.ts before anything else. It keeps a drawing on the contact's clock: never back, never more
  than one frame a picture, the same end = the same move, and never one that shows another end than he has (`GOT`). A corner who is done plays his to its end (`away`).
  The two are turned the way the pair is drawn (`face`).
- **The ball decided** (`man.yields`): the corner is off the man at once, `twLetGo` or `twMissed` by turns, from the waist up while the game takes him aside. They are apart about
  0.3 to 0.4 seconds after they land.
- Measured on 400 balls (Dec 26, with the ten dives in): the corner's leaps 86 without this part, 39 with it, none of them in these moves; picture and result disagree 13 and 10 times.

## Feel first: mossed, and after the catch (BB Players/FEEL.md)
- **Mossed** (`pk_moss.py`, pack nfl-moss): when the loser of a fight goes down for it (`contact.after` "down", the other one has it) he gets `mossBack` or `mossSit` by turns instead of his
  half of the pair: over backwards in the air, on his back at frame 17. He lies there as long as the rules say (`man.down`), and gets up in the last 0.45 seconds of it.
- **Brought down** (`run-after.ts`): the word `air:tackle:<one>:<other>`; the runner is the one with the ball. They lie until 0.85 s after it. From in front `tkFront2` or `tkFront1`, from behind `tkTrip` or `tkBack1`, from the side `tkSide3` or `tkTrip`, a little faster than in the big game. Both are
  on one spot of the grass from then on: the rules have to stop them both.
- **In the end zone**: the word `air:ran:<who>:touchdown`. Six big ones (`clArms`, `clThrice`, `clRound`, `clFlex`, `clRoar`, `clSky`), everybody keeps his own, 1.45 seconds.
- To see them without the rules: `four.html?arcade=1&only=over&moss=1`, `&then=tackle`, `&then=td`.
- With the rules (feels B and C): `&feel=C&over=tackled`, or `&feel=C&over=touchdown&los=70`; `&lie=0.45` keeps them down that much longer.
- **A cut loses the corner**: the word `air:cut:<runner>:<corner>`; he stumbles on the way he was going (`adStumble`). To see it: `&feel=C&cut=1`.
- Where the tackles of ONE ON ONE come from (3000 balls by its rules): two in three from the side, one in three from behind, none from in front. So the side has four (`tkSide3`, `tkSwing`,
  `tkTrip`, `tkSide1`), each in its turn.
- **Over the line** (`pk_over.py`, pack nfl-over): `air:td` with the corner within 1.2 yards, on his feet: `tkOver` (from in front `tkFwd`), laid out over it with the ball in his palm. About one catch in a hundred.
- `clRound`: up, once right round in the air, the fist high; one of the six dances. To see one of those: `&over=tackled&where=side`, `&over=touchdown&yard=1&los=58&tries=400`.
- **The lunge**: the word `air:lunge:<corner>`: `ovLunge`, one long low bound with both arms out, laid out flat about 0.15 s after the word (he can grab from 0.3 s on). Then the tackle, or `air:cut`. To see it: `&feel=C&lunge=1`, with `&over=tackled` or `&cut=1`. (A name that begins with `df` is a jump: air-men.ts ends it on the grass.)
- Is it drawn the same to a hair? `asame.html?arcade=1&feel=A&n=14` on two versions: one number a ball. Feel A has to come out the same as on main.
- **A lunge that got nothing** and the run is over (`air:ran` touchdown, out or free): `ovSlide`, flat on the grass and on, down for a second. After a tackle the corner gets up 0.4 s after the man.
- **Up again** in B and C (`Rig.goOn`): from the moment the rules let him run he goes on from where he is seen and makes up the rest at 7 yards a second. `asame.html?arcade=1&on=1&feel=C&n=3` plays balls one after the other and lists everybody who goes farther in one picture than he runs (`leaps`: none).
- **Room**: football's packs may be 1.5 MB together (packs.test.ts). What is drawn and asked for by nothing stands as `@rests` in its pk_ file and is not packed: `adSide`, `adBack`, `adOn`, `ldHit`, `cbWhiff`, `cbOver`.
- **Close up** (nearer than 1.6 yards) the lunge is `ovGrab`: one step into him and both arms round him; `ovLunge` needs room.
- In a spin and a juke his feet go as drawn (athlete.ts `steps`): held to the grass as in running, they were dragged round (0.44 of his height). nfl-jukes2 is built by its own line at the top of pk_jukes2.py, not by build_packs.py, or its two dives are lost.

## Tackles out of the dive, and the dive that got nothing (pack `nfl-lay`, ONE ON ONE in feels B and C)

The older pairs (`tk…`) have a tackler who comes on his feet. After the corner's lunge (`ovLunge`) he stood up beside the man for a moment before anything happened, and both stopped where they were.
`run-after.ts` therefore has two lists: `SHORT` for a corner on his feet, `LAID` for one who lunges (`ovLunge`, and `ovGrab` from close up). Frame 0 of the corner in every `ly…b` is `ovLunge` laid out.

- `lyBig` (side): off both feet, carried two yards. `lySide` (side): arms round his thighs, over together. `lyDrag` (behind): he drags the man three steps and falls with the ball out in front.
  `lyAnkle` (behind and side): a hand on his foot, two long stumbling steps, down full length. Drawn from the runner's left; the stage turns them over.
- On his feet (`RUN_DOWN`, 24 of 52 tackles in the count of December 27, 2026): `lyWrap` (side, round his waist), `lyRide` (behind, up on his back), `lyWheel` (side, the two wheel round each other), two older ones in between.
- They go on the way he ran, so his ring and the pictures of `tackles.ts` follow his hips (`Rig.hipsAt`), not the spot of the rules.
- A cut that answers the lunge (`air:cut`): `lsFace` (chest, slide, springs up), `lsRound` (swings right round, a hand to the grass), `lsRoll` (over his shoulder), each in its turn (`beatenBy`). They end where he runs again,
  as long as `RUNS.cut.beats` has him. On his feet it stays `adStumble`.
- The bar starts all of these out of `ovLunge`, as the game does. `not-yet.ts` switches a move off altogether: a pair that is in it shows its stand-in.
- `scripts/athlete/football/tackles.html?arcade=1&feel=B&ids=side:lyBig,cut:lsRoll` films any of them out of a real run from the game's camera.

- In spins and jukes a foot on the grass is held like in running (athlete.ts `steps`). Letting go of it there was tried and taken out: in real downs it slid twice as far. The bar plays them at the speed they are drawn for, so it gives them more room for that. nfl-jukes2 is built by its own line at the top of pk_jukes2.py, not by build_packs.py, or its two dives are lost.
- **The low lunge** (`air:lunge:<id>:low`, two-on-two.ts and ONE ON ONE from batch 11): `lnLow`, down at once. If the rules lay him down after it (nobody there, or hurdled) it is `ovSlide`, up again `UP_FROM` seconds
  before he may run. Out of it he tackles by the feet or legs (`LOW`). **Stiff arm** (`sim.move`, won, foe): `lnShed`. **Jumped into a standing man** (hurdle, not won, then `tackle:`): `tkFlipOver`.
  **A plain miss** as the run ends: `ovSlide` and `ovPound` (slaps the grass) one after the other. All of them are in the pack (13 moves); without it the game shows what it did before (`has`).

### In TWO ON TWO and in five on five at the Lot (arcade)

- **TWO ON TWO**: `sim.corners` are both men against him; the rules of the ball know only the one it is about. If the other is within `HELPS` yards on the other side it is a tackle by both (`gangDown`, `…c`). The last man meets him from
  in front (`SHORT.front`, four ways). A cut that beats him is said like every other one (`air:cut:<runner>:<him>`); nearer than `DIVES` he throws himself at him.
- **Five on five** (`lotDown`, `lotBeaten`): only with both really running, no line that counts within `AHEAD` yards ahead of him, and room at the side. What was just seen isn't seen again (`Stage.lastDown`).
- **The fence** (`keepIn`): beside the side line the fall is turned toward the field, as little as it takes, both men together; `lyBig` is not picked there.
- `Rig.show({ keeps: true })` (`Athlete.keeps`): a man whose hips are twisted sideways comes into a move on its own ground from where he is seen. Without it he jumped up to 1.5 yards in the first picture. Only the tackles ask for it.
- `scripts/athlete/football/brought.html?arcade=1&game=two|lot&n=60` plays whole games and says what was seen: tackles, repeats, jumps, and how far anybody is over the side line.
- **Near the goal line** (`shortOf`): where he would lie over it and the rules say it is no touchdown, he is stopped where he was caught (`SHORT_OF`).
- **Up again** (`Stage.offHim`): both make room for each other while they get up (`Rig.makesRoom`, `ELBOW_ROOM`); after `tkHit` the tackler is still on his feet and only straightens up. The ring stays under him (`Rig.onGrass`, eased).
- **Five on five, December 27, 2026** (`lotDown`): the new tackles at any speed. Counted from the rules alone (468 tackles): 44 % from behind, 26 % from in front, half with a second man within 2.6 yards, 40 % at less than 4.5 yards a second.
  They are drawn at full speed, so only a `share` of the way is really gone: the ground slides back under all the men in it alike (`Rig.own.tow`, `onHisWay`), and every grip stays. Near a line the share is as small as it must be; none left: `SHORT_OF`.
  `lyTwo` (runner, b round his waist, c into his ribs) is the tackle by two, `lyScoop` the one from in front at his shins; both are in TWO ON TWO as well. Sacks, knockouts and the down's big hit stay the big game's.
- His jukes, spins and hurdles there are the ones of ONE ON ONE (`Stage.moves`, run-one.ts `moveLook`).
- Two functions of one class with the same name join without a clash, and the later one wins. Only the types show it ("Duplicate function implementation"): check them after every join.
- **Career games** (`Stage.career`, set by play-field.tsx; arcade only) have all of the Lot's: the tackles, jukes, spins, hurdles, the stiff arm (his empty hand), the quarterback's look and `eyes5` (the head of whoever the ball is for, and of anybody near
  where it comes down, is on the ball). A set he has picked himself (`Stage.picked`: juke, spin, power, tackle) stays the one that is seen. In a high school game of 53 downs 22 of 36 tackles were the new ones, before none.
- **Straight at the side line** (`toSide`): he has no room there and is laid down on the spot, also in TWO ON TWO.
- **He covers** (TWO ON TWO, you-cover.ts): DIVE at the man with the ball is the tackler's (`ovLunge`, then the tackle or `ovSlide`), not one for a ball.
- **The quarterback gets out of the way** (`outOfTheWay`, Stage.clears; the Lot's look only): the man he has just handed it to is stopped right there, and he steps to his side, drawn only, so that nobody falls through his legs.
- **He covers, on** (you-cover.ts of both folders): the runner's dodge is a juke for the pictures (`move`, already in `sawMove`, so no result changes); after a catch the camera follows both men and stays where they lie (`chase` in air-shot.ts, `YouCover.fell`).
- **The cover over a loading field** (`Stage.up`, chip-done.ts): it lifts when one whole picture is through the graphics chip (a fence behind the first drawing), not when the page has asked for one; until then no words, clock, snap or button (air-practice.tsx, play-field.tsx).
  The picture levels (pace.ts) are only judged from then on: judged by the loading, good phones lost their shadows, built all the paint a second time and kept that for two weeks. Shadows turned down later are hidden (`shadow.intensity`), never another paint.
- **Two phones, one field still loading**: that phone says so and the game stands until it is there. TWO ON TWO with a friend: `MateWord.dk`; five on five: call kind 3 in foot-kit.ts (`FootGame.stands`, both phones from the same step on); ranked matches: the word "dark". An older phone that never says it is played with as before.
- **Phone report** (lib/rebuild/phone-report.ts, components/admin/phone-report.tsx): `watchScreen(name, facts)` as a 3D screen opens, `up()` when its cover goes, `frame(now)` a picture, `close()`. Only with the arcade look (site admin), only on the phone; copied by hand in Site Admin.
- **The crowd round the ball** (crowd.ts, `Stage.crowd`; round the two of the tackle a ring, as in free football; arcade, picture only; not free football, not with two phones): every man keeps a body's width all the time while somebody runs with it, not only once he is down: by then they were inside each other already.
- **The camera after a tackle** (pile-view.ts, `Stage.spyPile`; arcade, not free football, not on two phones): from the hit on it goes along with the two when the fall carries them, and round them (22 degrees a second at most) or up to where they are least hidden; whoever stands between them and the camera steps out of the way (`CROWD.gate`). Count and film from the game's own camera: `brought.html?cam=1` (`&stay=1` without it, `&film=12,13` rows of pictures, `&near=1&fstep=0.05` from near, `&tall=1` upright), jumps and lines: `&steps=1`.
  Everybody is moved from where his hips are drawn, a step at a time; a falling man's place is kept clear ahead of him; whose way back leads over the pile walks round it; a move with a place of its own is slipped on the grass; two in a block move as one.
  Counted with brought.html `apart=1` (`off=1`: without it, `who=say`: each case).
