# Park courts: the places (started Dec 25, 2026)

Park mode's modes each get their own place and look (PARK.md, decided by Cory). This is where they are made.
Everything is drawn from code: nothing bought or downloaded, no brands, no real places or murals copied, no league or
team logos. Shop names, slogans and banners are invented.

## The places
| Place | Mode | What makes it its own | State |
|---|---|---|---|
| **The Cage** (`cage.ts`) | Squad against the computer's boss teams | Night. Chain-link all round, wet blacktop under four floodlights, a street with lit shops running away behind each basket, people on the fence and in three rows of bleachers, a chain net. It is the boss team's: their color in the lane, their name on the board and banner on the fence, their mural across the street. | Built, playable on the test page, measured |
| **The Shore** (`shore.ts`) | 3 on 3 against people, winner stays | Full sun. Sea-green court with a coral border and sand drifted into its corners, shade of palm fronds across one side, a low rail people lean on, sunshades, its own board on two posts, open water with light on the waves, floats, sails, a pier, a town across the bay. | Third pass, measured (82 draws, 534k triangles, 47.6 MB, 5.1 ms; lighter build stepped down 42 draws, 103k, 38.7 MB). People in beach clothes in groups at the rail and on towels; gulls go up on a dunk; a warm glow on the players when on fire. Left: the sky |
| **The Old Gym** (`gym.ts`) | 5 on 5 pickup | Brick, a padded end wall, banners, a bulb scoreboard that shows the score and the calls, wooden bleachers right by the line, afternoon sun through tall windows lying in gold on a worn floor with other sports' lines on it. Old brick held darker than the players. | At the standard, waiting on the lead (86 draws, 542k triangles, 50.9 MB, 4.6 ms; the lighter build was last measured before the standing row: 43 draws, 93k, 41.7 MB) |
| Your team's arena, the stage, football's street, beach and rooftop | | | Not started |

## Where things are (`src/components/park/courts/`)
- `park-scene.ts`: a Park place in the game's own drawing. It stands exactly where the arena's set does
  (`nba/gameday/arcade-scene.ts`: same names, same calls), so the game on it is today's game. `choose(place, lite)` then
  `ready()` brings in that one place's file and no other: a place costs nothing until it is picked.
- `spot.ts`: what a place is. It is scenery: it is told what happened (`shout`, `cheer`, `setScore`, `win`, the mood) and
  never reads the game.
- `kit.ts`: what places are built from. Paint with its light worked in once (`Baker`), so a whole block of city is one
  draw; the people round a court (`People`: three casts, three draws however many there are, moved on the graphics chip,
  on their toes with their arms up when it gets loud); cones of lit haze, soft dots (halos, steam, bulbs), the sky, and
  each place's last color pass.
- `ground.ts`: the ground. Half a court is painted once and laid twice on a sheet much bigger than the paint; each place
  adds a few lines of light for what is past the paint (street, water, a gym's dark edge). Puddles are written into the
  paint's see-through.
- `hoop.ts`: three baskets, so a place is known by its hoop alone: street post with a steel board, double rim and chain
  net; white gooseneck; a board hung off a gym wall.

## The Cage and its boss
`cornerOf(city + name)` gives each boss team its own corner, the same one every time: which four shops are on the
corners, the second neon color, what is overhead (a train line, a water tower and roof sign, or both), and the slogan
on the wall. The team's two colors do the rest (lane, half circle, board, banner, mural, pole wrap, fence bulbs).
What reacts, and only this (Cory: a few strong answers, then calm again):
- every call goes up on the board on the fence, and the lamps pulse with it;
- a dunk or an alley-oop: the chain net is whipped about (`Hoops.whip`), the fence behind that basket rings out from the
  middle and settles in about a second, the people go off and the ones on the fence pull themselves up it;
- a block: the fence rattles, half as hard;
- a squad on fire: the pools of light on the court and the light on the players go to embers and breathe. The place is
  only told when it starts ("ON FIRE"), so it holds ten seconds and fades; a call for when it ends would be better.

The people (`people.ts`) are built from poses: fingers in the fence, arms folded, filming with the phone's light on,
hands in a pocket, two ways of sitting; hoods, caps, a beanie, big hair; every one a different height and build. Seven
casts near the court and two plain ones further back: nine draws.

## Numbers (this PC, same page, same game, phone picture 844x390 at 2x; whole frame with ten players)
Measured the way the arena was (`renderer.info` after a frame), plus the time of 300 frames of play with the page
waiting for the graphics chip after each one. A PC is not a phone: these compare the two, they don't promise 60 on an iPhone.

| | Draws | Triangles | Pictures in memory | Frame (median) |
|---|---|---|---|---|
| Arcade arena, full | 90 | 665,000 | 59.3 MB | 6.4 ms |
| **The Cage, full** | **90** | **626,000** | **58.4 MB** | **6.7 ms** |
| Arcade arena, stepped all the way down | 55 | 339,000 | 59.3 MB | 5.4 ms |
| **The Cage, lighter build, stepped all the way down** | **48** | **97,000** | **41.4 MB** | **4.8 ms** |

These are with the arcade players on (Park is arcade only), measured Dec 25 late evening. Other chats' jobs were
running on the PC, so the times move by a millisecond or so; draws, triangles and memory are exact. The Shore and the
Gym (roughs) were last measured with the old players: 84 and 88 draws, 40.5 and 43.5 MB. The weak-phone row is the
closest this PC gets to one: it is the build a weak phone is given, not a measurement on a weak phone.

Quality rules it keeps: nothing blurred during play; the fence is not drawn close to the lens so it never crosses the
play; anybody right in front of the camera isn't drawn; the middle behind each basket is kept dark and calm (a street
running away) so the ball and rim read; people behind the fence are dimmer than players.

Lighter build (`choose(place, true)`): half-size paint for the ground and the city's pictures, half the people, no
haze cones, steam, bulbs or train, a shorter ground shader. On top of that the game's own step-downs work as on the
arena (`noBeams`, `plain`, `thin`).

## Seeing it
```
bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts
http://127.0.0.1:5333/court.html?place=cage&arcade=1&at=3      (shore, gym; no place = the arena)
```
`scripts/park/court.ts` lists the rest (`kit`, `game=1`, `lite=1`, `q`, `w`, `h`, `dpr`, `at=dunk`, `bench=300`).
Pictures go to `BB Players/source/park-shots`, outside the repository.

## In the real game (joined by the lead, Dec 25: "Park is played on the Cage")
`src/lib/park/court.ts` holds which court the next game is on: `setParkCourt("cage")` (or `null` for the arena), with
`lite` for the lighter build. `court3d.ts` asks it in `arcadeReady()` and brings in `park-scene` instead of the arena's
set; a phone that lost its picture once is given the lighter build. With the arcade switch off none of this is reached.
The test page (`scripts/park/`) still swaps the set in by itself, so a place can be looked at without the Park game.

On a phone the game's own score sits over the top left of the picture, so on the fence the banner (which needn't be
read) hangs left of the basket and the board that shows the score and the calls hangs right of it.

## Not done yet
- Sound (the chain net, the street, the train).
- Three a side: the pictures have today's five. The court is full length with two baskets so both work.
- The Shore and the Gym finished to the Cage's standard, with their own boards that react and lighter builds checked.
- Nothing has been seen on an iPhone.

## Carrying on (written Dec 25, late; read this first after a break)

### What Cory asked for
"each different mode in park should be on its own style ... i wanna have variety and the stuff look different based on
that and i also want the park and every court and field and background stuff to be high quality and work well."
Taste: "almost realistic but arcadey"; dislikes anything that looks like a cheap mobile game. Saw the first three
pictures and said "Yes, keep going". On effects: "dont do too much just make sure its really cool": three reactions a
place, loud for a second, then calm. Cory only tests in the app on a phone, from the game camera. Nothing bought or
downloaded, no brands, no real places or people, no league or team logos; every name made up.
The lead (Jarvis) passes everything on; questions go there, never to Cory. Other chats: Park game (rules, teams), Park
menu and outfits (wants empty stills, later a "place by itself" maker and its street clothes for the people).

### How a place is built (copy `shore.ts`, it is the shortest whole one)
1. `paintHalf(ctx)`: one half court on a canvas with `halfPaint` and `lines` (ground.ts). Its edge color carries on
   past the paint. See-through in the paint = wet (the Cage's puddles).
2. A ground body: a few lines of GLSL given `paint`, `wet`, `sun`, `v`, `vFl`, `mirror()`; it must set `outgoingLight`.
   Never name a variable `patch` (reserved), and write numbers as `${x.toFixed(1)}`, not `${x}.0`, unless x is whole.
3. `built()`: everything standing, in one `Mass`, painted with a `Baker` (light worked in once). Glowing things in a
   second Mass so they can be turned down. Pictures on a `Sheet`. Both ends are made by one loop (`end` 0 and 1).
4. `crowd()`: a list of `Person` (pose 0 standing, 1 sitting, 2 hands up on a fence; `far` for plainer ones) given to
   `People`. Call `people.tick(...)` every frame or they don't move.
5. A `Board` (board.ts) where it can be read: right of the basket, never top left (the phone's score panel is there).
6. `make(ctx)`: the spot, the `Hoops` look, and the `Lights` for the players (key with shadow, sky, two from behind).
   `spot.onBig = (end) => hoops.whip(end)` for the net on a dunk. `FINISH` = the place's color pass.
7. Add it to `PLACES` in park-scene.ts and to `ParkCourt["id"]` in src/lib/park/court.ts.
What the game camera sees held sideways: from 20 ft up looking down, so nothing above about 15 ft behind the baseline
and no sky. What counts is the ground, the first 15 ft of whatever stands behind the basket, and the people. Upright
sees the horizon and the sky. Keep the middle behind the rim calm and darker than the ball.

### Numbers to stay under (arena, arcade players, 844x390 at 2x, ten players)
90 draws, 665k triangles, 59.3 MB of pictures; stepped all the way down 55 draws, 339k. A place may equal the draws and
must be under the rest. The lighter build (`lite=1`) plus `q=3` is what a weak phone gets.

### Taking pictures and measuring
Start the page (one server per chat, stop it after looking; another chat once stopped it by mistake):
`bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts`, then
`http://127.0.0.1:5333/court.html?place=shore&arcade=1&at=3.4,dunk&after=16&dpr=2&w=844&h=390&kit=2&name=x`
(`w=390&h=844` upright; `kit=0..7` the squad mode's teams; `game=1` both baskets; `lite=1&q=3`; `bench=200` prints the
numbers into `window.lab.stats.bench`; `empty=name` a still with nobody on the floor). In the page,
`lab.court.view([x,y,z],[x,y,z]); lab.step(true); await lab.shot("name")` looks from anywhere. Pictures land in
`BB Players/source/park-shots`; the ones for Cory are copied by hand into the shared notes folder. Wait for the page's
title to say "done" before reading a picture, or the old one is read.
Checks go through the PC's queue (`heavy.sh`), which can take half an hour: lint with `eslint --fix` on this folder,
`vitest run src/components/park`, typecheck. On this Windows PC a Python edit writes Windows line ends: open files with
`newline=''` or run `sed -i 's/\r$//'` after.

### Left on the Shore
Done Dec 25 night: beach clothes (`People(..., beach = true)`, `dress(..., beach)`), groups at the rail, people on
towels on a strip of sand, two young palms low enough to show sideways, real hulls, gulls on a dunk, warm glow when on
fire, the far basket's end looked at, the lighter build measured. Left: the sky (hardly seen while playing), and the
far end's people have the sun behind them and are dim.

### Left on the Old Gym
Done Dec 25 night, second half: a standing row along each end wall in front of the pads with a gap under the basket,
the bleachers 2 ft closer to the line (the scorer's table went), the board moved in beside the basket with two banners
beyond it over the door, the letter in the middle circle as one whole picture (two painted halves made a Q an O), wear
on pads (scuffed low band, tape) and doors (kick plates, push bars). Left: the middle letter does not turn with the
camera, so from the far basket it is upside down (the arena turns its badge: `ParkSet.frame` has the turn); the lighter
build measured again; whatever the lead and Cory see.

### The check after a score (Cory, Dec 25, after playing the Cage)
Park stops after every score and the ball is checked at the top: two or three seconds in which the people may talk and
settle. Nothing new is built for it. Off a defensive rebound the three-point line is to light up until the ball is past
it: the Park game chat will ask for that if it needs the floor to do it (the ground's light is where it would go).

### Later
The team's own arena that grows, the stage, football's street, beach and rooftop. Sound for every place. The people
from the player's own body once the menu chat's street clothes are joined.

## The line to clear, and what must face the camera (Dec 25, late)
`Mood.clear` (spot.ts): while it is true the three-point line of the basket being played is lit gold, on every place, and breathes;
false and it is gone in a tenth of a second. The ground does it (`uArc`, added by `layGround`; a place only has to hand
over `uArc: this.arcU` with its ground's other numbers). The courts are ready; what is missing is the game saying so:
`court3d.ts` builds the mood in `moodOf` and has to add `clear` there. The Park game chat gave the moment:
`!!sim.park && !sim.park.clear && !sim.park.check && sim.phase === "live"`, and will add it and take out its own strip
over the line (`backArc`) in the same commit, so there are never two.
`Spot.turn` is the camera's turn (park-scene.ts sets it every frame): anything that must read the right way up from
both baskets turns by it, as the Gym's middle letter does.

## What carries over to football's places
- **The way in.** A place stands exactly where the arcade look's own set stands, with the same names and calls, so
  today's game is played on it untouched and nothing shared changes until the lead joins it. For basketball that was
  `arcade-scene.ts` (`ArcadeSet`: `arena`, `hoops`, `frame`, `plain`, `dispose`). Football's is the arcade stadium beside
  `gameday/stage3d.ts` (`arcade-stadium.ts`, `arcade-ground.ts`, `arcade-air.ts`, `arcade-people.ts`, `arcade-paint.ts`,
  `arcade-marks.ts`, `arcade-hours.ts`): read how `stage3d.ts` makes and calls it first, and copy that surface.
- **A test page that swaps it in** by sending the one import somewhere else (`scripts/park/vite.park.config.ts`,
  `stand-in.ts`), with `at=`, `bench=`, `empty=` and a `/shot` saver. The arena on the same page is the measure.
- **The kit** (`kit.ts`, `people.ts`, `board.ts`, `ground.ts`' idea): `Baker` (light worked into paint, one draw for a
  block of city), `Sheet` (pictures), `People` (poses, street or beach clothes, near and far), `cones`, `dots`, `sky`,
  `finish`, `Board`. All of it is sport-free except `ground.ts` (a basketball half court laid twice) and `hoop.ts`.
  A field needs its own ground: one sheet with the yard lines and the place's surface, and the same `paint / wet / sun /
  mirror` body idea.
- **What the camera sees decides where the work goes.** Find out first what football's camera shows (how high, how
  much sky, which side of the field) with a debug view, before modelling anything.
- **Rules that held:** the middle behind the play calm and darker than the ball; people dimmer than players; a board
  where the game's own panel doesn't cover it; three reactions a place and then calm; every name made up; each place
  its own file, loaded only when chosen, with a lighter build; stay under the arena's (here: the stadium's) draws,
  triangles and picture memory, measured on the same page; people in detail only where the camera is close.
- **What cost time:** shader words (`patch` is reserved; `35.5.0`), Python writing Windows line ends, a queue that can
  take half an hour (light.sh for lint and one test file), reading a picture before the page said "done".

## Football's fields: three roughs (Dec 25, night)
`src/components/park/fields/field-scene.ts`, seen on the football bench with a stand-in:
`bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.field.config.ts`, then
`http://127.0.0.1:5334/football/field.html?arcade=1&place=lot&hour=night&w=844&h=390&d=2&tag=lot&shots=pre,open,td`
(`place=sand&hour=golden`, `place=roof&hour=dusk`; no place = the stadium). Pictures land in
`BB Players/places/source/shots/field-<shot>-<wide|tall>-<tag>.png`; `window.TRIS` has draws and triangles for each shot
and `bench.time('pre', 40)` the milliseconds. Wait for the page's title to say "done".

How a rough is made, and why it is only a rough: `fieldArena(Arena, id)` gives back today's arena with everything but
the field itself put out of sight, the grass repainted through the ground's own numbers (`uGrassA`, `uGrassB`, `uWalk`),
and the place built round it in feet inside a group a third the size (football's world is yards). So the game on it is
today's and nothing shared is touched, but it still builds a whole stadium it never shows. A finished field is its own
arena with the same members (the list is in the carry-over section's source: `Arena` in arcade-stadium.ts and the
`stadium` it holds), and no stadium behind it.

- **The Lot**: a marked-out car park at night between two rows of lit shops, fences with people on them, cars at the
  curb, six floodlights, a road on legs across the far end and the town behind. 92 draws, 494k triangles.
- **The Sand**: a field raked into a beach, the sea down the left, huts on legs and palms down the right, sunshades,
  a beach crowd on towels. 91 draws, 580k triangles. Wrong in the rough: a dark band of ground round the field (the
  stadium's own shading of what lies outside the lines) and the field's team paint is too heavy for sand.
- **The Roof**: turf on top of a tower at dusk, the sun going down behind the far end, the city round it, seats on
  scaffold. 90 draws, 651k triangles. Wrong in the rough: too few towers show from the game camera.

Limits to stay under (the arcade stadium, same page, 844x390 at 2x, 22 players): **96 draws, 412k triangles, 6.5 ms**
here. All three roughs are over on triangles, all of it people: a finished field has detailed people only in the row
nearest the sideline and far fewer of them. Not done in any rough: goalposts, a board, anything answering a touchdown,
the lighter build, the upright view, the near end behind the camera (the touchdown shot turns round and looks at it).

## The Lot (football, Dec 25 late night): built, on today's game
`src/components/park/fields/lot.ts`. Built from two numbers, the field's length between the goal lines and its width
in yards (`FieldSize`), so the shops, cars and ropes stand the same distance from a short Park field as from today's
hundred yards. It lays its own ground (the arena's is hidden with the stands): blacktop painted on a canvas with the
weekday parking bays and arrows showing through, oil, tar, puddles in the paint's see-through, the field sprayed over
it and the two squads' names in the end zones (repainted when the kit changes). Six floodlights make warm pools that
run together down the middle, dark beyond. People stand in twos to fours at ropes three yards off the sideline and sit
on the hoods and roofs of the cars nosed in behind; a knot stands behind each end line. Far end: a road on legs and the
town. Near end (the touchdown shot turns and looks at it): a yard wall with bulbs, a food truck, more lit fronts.
A board stands right of the middle at the far end, with a twin at the near end for when the camera looks the other way.

Three answers: a touchdown (`td`) flashes every car's headlights and the floods and has the people up; a big hit
(`sack`, `truck`, `ko:`) jolts the lights; a squad on fire (`fire:`) turns the pools to embers for ten seconds.

Still a wrapper round today's arena (`fieldArena` in field-scene.ts hides the stadium and passes on what the game
says): it plays today's football untouched, but the stadium is still built behind it. Its own arena is the next step.

Numbers (football bench, 844x390 at 2x, 22 players; the stadium is 96 draws, 412k triangles, 6.5 ms; stepped all the
way down 71 draws, 294k):
| Field | Draws | Triangles |
|---|---|---|
| 50 by 40 yards (Park) | 97 | 392k |
| 60 by 36 | 97 | 421k |
| 100 by 40 (today's game) | 97 | 447k |
| 50 by 40, lighter build, stepped all the way down | 68 | 156k (3.3 ms) |
One draw over the stadium at every size and over on triangles at 60 and 100, with 22 players on it. Park football has
10 to 14, which takes off more than that; it has not been measured with fewer, because today's game has 22.

Not there: the score and the downs on the board (the place is never told them: it shows the place's name and every
call; it needs a call from the game, as basketball's `setScore`), goalposts (a painted square marks where they go), the
dust a hit throws up is still the stadium's grass green, and the yard numbers lie on their sides.
On the bench, edits to this folder are not seen until `http://127.0.0.1:5334/fresh` is opened: its watcher skips
anything under `places/`.

### The Lot, second pass (Dec 25, late night)
After the lead's look from the normal camera. Behind both end lines: a wall painted from end to end and washed with
light, trucks and cars facing the field with their lights on, people on them, and a crowd three deep behind the far
line (two behind the near one). Shop fronts are pictures now (one sheet: four fronts with neon names and things in the
windows, and the wall), the field between the goal lines is painted a deep blue in five-yard bands with a gold edge,
the pools are stronger, the ropes are fuller, the people start at a big hit as well as a touchdown, and what a hit
throws up is grey with no clods of grass (`FieldPlace.dust`).

The score and the down: `Stage.score(home, away, down, toGo)` in stage3d.ts (the one line added to a shared file, with
the lead's leave) passes them to a place that has `setScore`; the stadium has none and nothing happens there. The Lot
puts the score on its board and "2ND & 7" along the top. Nobody calls it yet: the football screens have to.

Numbers at 50 by 40 yards (whole frame, 22 men, as before): 98 draws, 481k triangles; lighter build stepped all the way
down 69 draws, 178k (stadium 71, 294k). One plain picture without the shadow and finish passes, to compare by the number
of men: stadium with 22 men 73 draws, 297k; the Lot with 22 men 76, 369k; with 14 men 60 draws, 328k. So with Park's
5 to 7 a side it is well under on draws and still about 30k triangles over the stadium with all 22. (Measured before
the last thinning of the second rope row and the near end; not measured again after it.)

### The Lot's fence and its two cars (Dec 26, early)
Asked for by the lead from the Park football format (shared notes: park-football.md; Cory has not yet said yes to it).
Both are pieces that can be left out (`FieldPieces`: `fence`, `cars`), and `lotPieces(size)` in lot.ts gives where they
are in the game's own yards for the rules to read: the fence half a yard outside each sideline from end line to end
line, four yards high; one car in each half by the fence on opposite sides (2.1 by 5 yards, 1.6 high).
- The fence is chain link like the Cage's, in small pieces: a big hit rings it from where the ball was, hardest when
  that was by a sideline. Close to the lens it is not drawn. The people have their fingers in it. With it left out
  there is a rope on short posts.
- The cars are drawn only when asked (`cars=1` on the bench): today's men run straight through them.
Numbers at 50 by 40 yards with fence and cars: whole frame, 22 men, 102 draws, 445k triangles. One plain picture:
22 men 79 draws, 332k; **14 men 63 draws, 291k** (stadium with 22 men, same way: 73 draws, 297k). Under on both with
Park's numbers. The back rows behind the end lines were thinned to get there.

### The Lot's own arena (Dec 26)
`ownArena(id, size, lite, pieces)` in `src/components/park/fields/own-arena.ts` gives a class with the same names and
calls as `Arena` in arcade-stadium.ts, without building a stadium: only the play art, the rings under the men, sparks,
dust and paper, the see-through for the man with the ball, the hour's light and finish, and the place. It never loads
arcade-stadium.ts. It is only for a place that lays its own ground (the Lot today); the Sand and the Roof are still
roughs on `fieldArena`, which builds the stadium and hides it.
- Left out: stands, benches, boards, sky, searchlights, weather, goalposts, chain crew and officials (their groups are
  handed over empty). Two small pieces of arcade-stadium.ts are copied because it does not export them: the finish
  for an hour and the see-through shader. If those change there, they have to be changed here too.
- A touchdown's paper comes from both fences where the ball was, not from a spot worked out for a 100-yard field.
- On the bench: `own=1`. The picture is the same as before; counts are the same within a draw (the stadium was already
  out of sight). What is saved is building it: making the arena and dressing it took 39 ms against 79 ms on this PC,
  each measured once as a second build on a warm page, so only a rough guide.
- Nothing shipped makes one yet: the Park football screen has to ask for it in place of `Arena` (stage3d.ts takes
  whatever module it is given as "./arcade-stadium"; how a shipped screen hands it over is not built).

### The Roof (Dec 26)
`src/components/park/fields/roof.ts`, to the Lot's pattern: built from length and width, its own ground, the fence at
the sideline (shared helper `fence.ts`; the Lot still has its own copy), a board at both ends, `roofPieces(size)` for
the rules (fence, and two things to go over: a vent in the near half, a skylight's edge in the far half; drawn with
the same switch as the Lot's cars), three answers (touchdown: every window round about flashes and the board shouts;
big hit: the fence rings, the light jolts, everybody starts; on fire: the sun on the roof goes to embers).
- The sun is low and to the left (`FieldPlace.sun`, which only a place's own arena reads), so the men throw long
  shadows across the turf and nothing bright is where the ball flies. The deck and the walls throw painted shade.
- Round the edges: a plant deck with stairs and people on both, people sitting along the walls, washing lines, a water
  tank, aerials, a stair hut with its door lit, bulbs on wires. The city: roofs next door below ours all the way
  round, most towers lower than we are, a few tall ones at the sides.
- It runs only on its own arena (`own=1` on the bench). The old rough is gone.
Numbers at 50 by 40 yards: whole frame with 22 men 98 draws, 443k triangles; one plain picture with 14 men 59 draws,
290k (stadium with 22: 73, 297k); lighter build stepped down 68 draws, 165k. Seen: the short-field picture and one
from the side. Not seen: touchdown, upright, lighter build, the vent and skylight close up, any of the three answers
moving. Typecheck not run to the end by this chat.

**The Roof, second pass (Dec 26).** The far end is open in the middle: a low edge, then a street far below running
straight away with lamps down both kerbs and two cross streets, lined by buildings with lit windows. The people
there stand in two groups at the corners, three deep; the board moved to the right corner. The sky is pink over
orange from low down (`sky()` took a `band` for how high the lowest color reaches; the other places keep 0.16).
14 men: 61 draws, 294k triangles in one plain picture. The skylight was looked at once, close up: a raised kerb with
lit glass and three bars, plain but clear. The upright and lighter-build pictures were not taken again.

### The Sand (Dec 26)
`src/components/park/fields/sand.ts`, to the same pattern: a field raked and limed into a beach late in the afternoon,
the sea down the left (its own small shader: foam coming in, the sun in winking specks) with the sun over it, wet sand
at the water's edge, a net on driftwood posts at each sideline (`fence.ts`), sunshades, loungers, towels and huts on
legs down the right, sunshades and boards stood in the sand on the left, palms, a beach bar with the board on its roof
and a lifeguard's chair past the far end, a pier, sails, hills across the bay. `sandPieces(size)`: the net, and an
upturned boat (near half) and a driftwood log (far half) to go over. Three answers: touchdown (the bay glitters, the
huts' and bar's lights flash, the board shouts), big hit (the net rings, the light jolts, everybody starts), on fire
(the sun on the sand goes to embers). Dust is sand. The old rough is gone; all three fields now run on `ownArena`, and
`fieldArena` in field-scene.ts is no longer needed by any of them (still there; the bench uses it without `own=1`).
Numbers at 50 by 40 yards: whole frame with 22 men 99 draws, 412k triangles; one plain picture with 14 men 62 draws,
259k (stadium with 22: 73, 297k); lighter build stepped down 69 draws, 164k. Seen: the short-field picture and an
early one from the side. Not seen: touchdown, tackle, upright, lighter build, the boat, any answer moving, the sea
moving.

### The Old Gym lets the camera out (Dec 26)
Five on five follows the ball from 40 to 50 feet behind it and turns high over the middle, so at a baseline the camera
stood outside the end wall (the screen was brick) and on its way round it was up in the trusses. Now whatever the
camera has gone behind or above is not drawn: that end wall with its windows, banners, board, pads, doors and the
standing row in front of it, the struts and plate of that end's backboard (its painted face, rim and net stay), or the
roof with its trusses, lamps and their halos. `leaveOut(material, cut)` in kit.ts does it inside the materials the room
already has (no draws added: 85 in one picture, 88 in play, as before), `People.between(lo, hi)` does it for the
crowd, `Hoops.noStruts(end, on)` for the boards. The room asks where the camera is once a frame (`Gym.seen`). Seen:
from behind each end wall and from above the trusses, full and lighter build. Not seen: a change of ends moving.

### The Sand's second pass (Dec 26)
The field between the goal lines is darker and damp (watered so it holds), so the men stand out against it; a pennant
on every net post, red and blue turn about; three more palms close to the sea-side net, whose shade lies out on the
field; the boat is drawn in to a point at both ends with a pale rail and its keel, and it and the log throw shade.
Whole frame with 22 men: 99 draws, 419k triangles (7k more than before; about 266k with 14 men in one plain picture,
worked out, not measured again). Seen: the short-field picture, from the side, the boat close up. Not seen: the
touchdown picture, upright, lighter build, anything moving.

### Answers you can't miss, and what was proved by looking (Dec 26)
Watched as runs of frames, with the answers fired by hand on the bench (`place.event`, `arena.event`): not film.
- On fire: the Roof and the Lot now wash the whole ground to embers, whatever is painted on it (a warm light on green
  or wet tar hardly showed); their bulbs and lamps go further toward ember too. The Sand was already clear.
- Touchdown on the Lot: every flood flares and the whole lot is gold while it lasts (`uTd` in its ground).
- Big hit: the fence and net swing further (1.5 ft out and back) and shiver along their length, so it shows from in
  front and not only from the end. Proved on the Sand's net; on the Roof and the Lot the crowd's start is plain and the
  fence's own movement is slight in a still.
- The touchdown's paper works on a 50-yard field: it goes up from both sides at the depth he scored and falls there.
- The sea has a swell now, long bands coming in along the shore, besides the foam at the edge and the specks.
- Old Gym: the board throws no shadow (its four struts lay on the floor as a scribble); the rim still does.
- `own-arena.ts` takes the stadium's two fixes for men who went dotted in a tackle (a body kept from the last down
  keeps its mark; `watch(..., also)` keeps the other men of the hit solid).

### How the places hold up (Dec 26)
Measured on the PC (headless Chrome, its own graphics card), on the test pages: not in the app, not on a phone.
- Ten opens and leaves of each of the six: nothing piles up. Shapes and pictures are let go, no listener stays, the
  graphics context is given back, memory does not climb, the tenth opens as fast as the first.
- Processor slowed four times, tap to first picture: Cage 1.5 s, Shore 1.25 s, Old Gym 1.5 s (arena 1.3 s); Lot
  1.1 s, Roof 0.9 s, Sand 0.9 s (stadium 0.8 s). The first picture is the long part everywhere: shaders, the men
  standing up, pictures going to the graphics chip.
- Mended, looks unchanged (before and after compared point by point): crowd figures are made once and kept
  (`people.ts`), `chunk` writes its box straight into arrays (`kit.ts`), the Roof's windows go in as four corners.
  The fields' build fell from about 0.4-0.6 s to 0.15 s at four times slower.
- The tools: `scripts/park/hold.ts` (a browser of its own with the processor slowed, and a profile by function),
  `court.html?cycle=10`, `hold-field.js`, `hold-park.js` (closet, game, closet).

### The very first open (Dec 26)
Measured on a finished build of the Park page alone (`scripts/park/vite.build.config.ts`, `first-open.ts`), on the
PC with the processor slowed four times and the line held to 20 and to 4 megabits. Not a phone.
- Empty store: menu 1-2 s, closet 15-20 s, first game on the Cage 24-27 s, the gym 8-10 s. Full store: 1-3 s each.
- About 5.3 MB in all, nothing fetched twice. The wait is not the download: it is the players' shader (about 130
  thousand letters), built once per version by the graphics driver, 5-12 s each on this PC with the page frozen.
  The places' own shaders are nothing next to it.
- Mended: the Park menu fetches the game's and the closet's files ahead while he chooses (`park/warm.ts`); the
  closet says "Getting your player ready..." until he is drawn. The shader itself is the players' and is not touched.

### The players' paint: why it froze, and what was done (Dec 26, night)
The first open of any game with the new players froze while the graphics driver built their shader. A plain shader
of the same length builds in 0.1 s; theirs took 15 s on Direct3D and 3 s on OpenGL. The length was never the cost:
the tattoo drawing (sixteen patterns) was written in four times, once per place on him, and again inside every
sleeve. `arcade.ts` now works out where on him first and draws once. Same text measured alone
(`scripts/park/shader-time.ts`): 15.4 -> 3.2 s on Direct3D, 3.3 -> 1.5 s on OpenGL. Six tattooed men front and back
(`scripts/park/ink.ts`): 15 points of 3.6 million differ, all on the line between two places on him.
- Never frozen: `Court3D.built()` makes the players and has every paint built off the frame before the first
  picture; `practice.tsx` keeps "Loading the court..." (now moving) until then. The closet's stage does the same.
- One build instead of two on the Cage: the floor's shine took the haze away for its pass, which is another version
  of every paint. It now gets a haze that starts beyond everything. A place without haze (the gym) gets the same, so
  it uses the build the Cage made.
- Never built in mid game: the fifth version was the last step a slow phone takes (shadows off), which rebuilt every
  paint in play. The shadow is now turned to nothing and never drawn again; no paint changes.
- Ahead on the menu: `park/warm.ts` ends by opening the closet's stage on a canvas nobody sees and letting it go.
First open on this PC, empty store, 20 megabits, processor not slowed (seconds to the first picture):
| | Direct3D before | after | OpenGL before | after |
|---|---|---|---|---|
| Closet | 18.3 | 6.5 (0.6 after 14 s on the menu) | 5.9 | 6.2-7.4 (3.4) |
| Cage, first game | 20.6 | 5.1 | 6.7 | 6.2-6.9 |
| Franchise game | 17.0 | 6.2 | 12.2 | 8.6 |
| Career game, basketball | 15.9 | 6.6 | 11.6 | 6.1 |
| Career game, football | 7.0 | 5.2 | 8.0 | 5.0 |
Before, the page stood frozen for most of those seconds; after, basketball is never frozen longer than 0.4 s.
Football was not changed (stage3d is other chats'): it gains only the shorter shader and still freezes 2.3 s
(Direct3D) or 1.0 s (OpenGL) once. Not a phone; iPhones translate to Metal and none of this was seen on one.
(`scripts/park/vite.build-career.config.ts` builds the career page for timing; `PAGE=... TAP="Kick off"`.)
