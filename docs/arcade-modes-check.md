# Every mode, with the arcade look on

Checked on `claude/arcade-modes`. First on `b5814a8`; everything below marked **9786234** again on that joined version. Run in the real app, not in
test pages, in the PC's own Chrome with nothing but this PC reachable: no live site, no live database, no account.
Not tested on an iPhone, and frame rates here say nothing about one (the PC was busy with other jobs throughout).

**Works** = opened in the app, drawn with the arcade men, nothing thrown, nobody frozen for a second and a half in live play.
**Pending** = its run hasn't finished.

## How to run it
`bash ../../heavy.sh bash scripts/gameday/modes-job.sh "<check> <1 look on|0 off> [more]"`: starts the app, runs the check, stops everything. Checks: `hoops`, `ball`
(`full` plays to the whistle), `practice`, `franchise [nba|nfl] [old=1..4]`, `online [nba|nfl] [ranked|casual|friend]`,
`career [nba|nfl] [pos=QB] [old] [moments|full]`, `finishes`. `onemove.ts d_clutch 1` lays one dunk out frame by frame. The players
are steered through the same controls a thumb uses. `spy.js` watches the 3D scene itself.

## The list

| Where | Sport | What draws it | Result |
|---|---|---|---|
| Play Now, against the computer | Basketball | `practice` → `court3d` | **Works** (`c2e9b9e`). Whole game, 47,446 frames, over 100 different moves, final card |
| Play Now, against the computer | Football | `exhibition` → `game` → `play-field` → `stage3d` | **Works** (`c2e9b9e`). Whole game with the pregame scene and a field goal by hand, 165 different moves. Replay works |
| Practice: shoot, offense, defense | Basketball | `practice` | **Works** (**9786234**) |
| Practice: offense, defense | Football | `gameday/practice` → `play-field` | **Works** (**9786234**) |
| Franchise, played by hand | Basketball | `franchise-game` → `practice` | **Works** (**9786234**). All four stretches, 110-104 booked, box score opens |
| Franchise, played by hand | Football | `game` → `play-field` | **Works** (**9786234**). 79 plays, 170 different moves, two punts and a field goal by hand, 70-52 booked. Replay works |
| Franchise, watched or coached | Basketball | `nba-live` + `court-view` | No 3D men: a flat court with dots. The look doesn't apply |
| Franchise, watched or called | Football | `WatchGame`, `CallGame` | No 3D men. The look doesn't apply |
| Franchise with friends | Basketball | `nba-friends` | Never opens a 3D game. Needs the live server: not checked |
| Ranked | Basketball | same screen as online | **Works.** Its last 40 seconds and the result (**9786234**, picked up from a save, 53-49 on both, ranks moved on the pretend server); nearly three quarters in step on `b5814a8`. One whole game in one go: not run |
| Ranked | Football | same screen as online | Not run as ranked; the online game below is the same screen |
| Online | Football | `online-match` | **Works.** Today's look rules to the end on `b5814a8`; arcade rules to the end on `9ffc31b` (docs/online-lag.md) |
| Online, against a friend (code) | Both | `online-match` | Pending |
| Career front, home, player, look editor | Both | `figure` → `player3d-view` | **Works** (**9786234**) |
| Career scenes | Both | `story-view`, `arcade-place` | One scene each opened and played through (**9786234**) |
| Career drills | Both | `drill-screen` → `practice`; football `world/drill` | Basketball **works** in the empty gym (**9786234**). Football's are flat: no 3D men |
| Career games | Both | `engine/game-screen`, `engine/game` | Key moments **work**: basketball SG, football WR and QB, to the final card (**9786234**). Other positions and whole games not checked |
| End-of-game screens | Both | card in `practice`, `final` | **Works.** Neither shows a 3D man |
| Baseball, hockey | – | – | No 3D men |

## Found and fixed here
1. `?arcade=1` was forgotten before a game began. Only a 3D scene read it, and the first tap drops it from the address, so opening
   Gameday that way showed the old look. Now remembered as soon as any `/rebuild` page opens.
2. Football's first game on a slow line (1.6 MB a second) drew the old men in the arcade stadium for 2.6 seconds. It now waits for its
   players, nine seconds at most, as basketball already did. Afterwards: none.
3. A frame stamped just before the loop began ran time backwards, and arcade basketball threw on it. Browsers do stamp frames that way
   (6 of 9 visits, by up to 3.6 ms). The crash itself was seen once in a sped-up run and made on purpose with −0.0009 s; never seen at
   normal speed. The four game loops no longer pass a negative step.

## Found, for the owner
1. **The double clutch dunk has no ball** (`d_clutch`, arcade only). The ball is 9 to 20 inches from the nearest palm until he lets go,
   and can't be seen in the pictures. With the look off the same dunk has it in his hands throughout.
   **Fixed** in `76c2bcad` (claude/arcade-join), seen in one live game: 0 to 2 inches from the tenth step to letting go. For the first seven
   steps, as he picks it up, it is still 16, 10, then 5 inches away (8, 4, 0 with the look off). Not in this branch yet.
2. `athlete.ts`: two calls of `lengthOf` (in `move`, the standing loops) leave out `this.arc`. That is what threw in 3 above.
3. Online basketball: once the game is over the host goes on sending the final score and the picture, about 17 messages a second together, for as long
   as his final card is open (192 of each in about 20 seconds). Meant to stay under ten. There since online basketball was made, whatever the look.
   `online-match.tsx`, `frame`: `due()` keeps saying yes after the final.
