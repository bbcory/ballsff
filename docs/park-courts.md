# Park courts: the places (started Dec 25, 2026)

Park mode's modes each get their own place and look (PARK.md, decided by Cory). This is where they are made.
Everything is drawn from code: nothing bought or downloaded, no brands, no real places or murals copied, no league or
team logos. Shop names, slogans and banners are invented.

## The places
| Place | Mode | What makes it its own | State |
|---|---|---|---|
| **The Cage** (`cage.ts`) | Squad against the computer's boss teams | Night. Chain-link all round, wet blacktop under four floodlights, a street with lit shops running away behind each basket, people on the fence and in three rows of bleachers, a chain net. It is the boss team's: their color in the lane, their name on the board and banner on the fence, their mural across the street. | Built, playable on the test page, measured |
| **The Shore** (`shore.ts`) | 3 on 3 against people, winner stays | Full sun. Sea-green court with a coral border and sand drifted into its corners, shade of palm fronds across one side, a low rail people lean on, sunshades, its own board on two posts, open water with light on the waves, floats, sails, a pier, a town across the bay. | Second pass, measured (80 draws, 452k triangles, 47.6 MB, 5.3 ms; lighter build stepped down 42 draws, 97k, 38.7 MB). Not yet called finished |
| **The Old Gym** (`gym.ts`) | 5 on 5 pickup | Brick, a padded end wall, banners, an old bulb scoreboard, wooden bleachers, afternoon sun through tall windows lying in gold on a worn floor with other sports' lines on it. | Rough for the look only |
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
