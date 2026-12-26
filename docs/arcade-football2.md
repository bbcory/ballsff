# Football's second lot of arcade moves (Dec 25, 2026)

147 moves in five packs (`docs/arcade-packs.md`): route cuts and releases 32, catches 47, coverage 20, celebrations 32, before the game 16.
Only with the arcade look on. They show what the game has already decided; no result, mark, route or control changed.

## Making and checking (`scripts/athlete/football/`)
    sh two.sh routes catches coverage cheer pregame              draws what changed, measures all (a few seconds)
    sh two.sh cheer --write --bar=clAxe,clBump                   writes the pack, and runs the catalogue's bar on those moves
    bun scripts/athlete/bar.ts nfl-cheer                         the whole pack; also writes what the game leaves out (packs/not-yet.ts)

- `two_kit.py` how one is drawn: whole-body poses on a clock (as `act.py`), feet that come down where a step says, hands kept clear of the body,
  no hand quicker than the game allows. `two_routes.py`, `two_catches.py`, `two_coverage.py`, `two_cheer.py`, `two_pregame.py` are the moves.
- `solid.py` how thick the arcade player is. `bar.py` quick measuring while drawing; the catalogue's own bar decides.
- `hands.py` what the numbers in `bar.py` don't say: how far each wrist is bent, elbows and upper arms in his trunk, legs through each other.
- `two_kit.py` looks after hands by itself: `bend` (wrists a man could have; `wrist=` allows more round a ball or on a blocker), `home` (an arm
  thrown back stays bent by his hip), `unmask` (no hand across his face mask on a route), `elbows` and `clear` (out of trunk, helmet, thighs),
  `stride_wide` (legs go round each other). `tame=`, `mask=` turn two of them on or off for a move.
- Bench: `bun x vite --config scripts/athlete/football/vite.two.config.ts` (5340). `two.html` one move by itself, `two-game.html` real downs: what
  jumps and slides by move, with and without the packs (`more=0`), and pictures of a move as it comes up (`show=`).

## Things worth knowing
- **How the game carries a man** (measured: `result.ways` in `two-game.html`): never sideways. In a cut it turns him to face the new way in a fifth of a
  second and he keeps 1.4 to 2.7 heights a second. The turn is a fifth of what is left each 1/60 s, never over 0.18 radians (`turned()` in `two_routes.py`). A route that sits stops in a tenth of a second and turns more slowly. A double move never slows.
- `kit.py` takes speeds along the grass, not along the way he faces: turn them (`way()` in `two_routes.py`).
- A foot is said to be down from the frame after it lands, and not in the first fifth of a second: the game pins it where it is when first said to be.
- Catches on the run are waist up: the game keeps his legs. The ball is in his hands at frame 11.
- `football-moves2.ts` picks. It answers null when a pack isn't here, and `football-moves.ts` picks as before.
- **A ball that isn't where he'd like it.** `HANDS_AT` (football-moves2.ts, written into `hands-at.ts` by `bun scripts/athlete/football/hands-at.ts`: run it
  after `two.sh catches`) says where each of the 65 catches has his hands as the ball lands, as the game plays it: ahead, right, up, in his heights.
  `catchFor` takes where the ball will be (`up` may be left out: the game has no height where a pass comes down) and gives a catch with its hands there, and
  how far off the ball still is. Drawn for it: `ctFarWide`, `ctFarLow`, `ctFarOne`, `ctTurnBack`, `ctTurnLow`, `ctOutFront`, `ctOutLow`, `ctHighBack`,
  `ctDiveSide`. The stage has to ask it; until it does, `catch2` picks as before. Balls to his side hardly ever come (passes-where.md: 2 of 128).
- **A hand on a pass.** `SWAT_AT` (same file, same script) says where the palm goes through the ball in each of the 11 swats, and at which frame: from 8 to 12, and
  from his waist to over his head, so one place and one moment for all of them can't be right. `swatFor` picks one that is where the ball will be and
  that there is time for; `at` is how many seconds before the ball it has to begin. `catchFor` with `steal` does the same for interceptions.
- **Do his hands suit the ball?** `fit.html?arcade=1&n=200&from=60&who=person` (the bench, 5340) plays the downs of `passes.ts` and says, for every catch, pick
  and swat, how far the ball comes down from the hands of the one the game chose and of the one the picker would. Dec 25, 200 downs, before the stage asked
  the picker, in heights: catches 0.41 in the middle, 0.12 with it; more than 0.4 off 99 of 192, 30 with it; swats more than 0.4 off 22 of 47, none with
  it. (Measured before near ones took turns evenly: those may be up to 0.1 further off. What is left is by the sideline and dives.)
- Two men together (`Stage.together`): they walk to their places after the whistle, face each other, and both play the same move.

## The scene before a game (`src/components/rebuild/gameday/pregame/`)

Tunnel run (out of his own team's arch), ring, line-up, then the first down: 5.8 seconds, only with the arcade look on. `opening.tsx` holds the rules for any
sport (when it may play, the six-second limit, the tap that skips it and presses nothing else); `football-show.ts` holds
football's three shots. A screen turns it on by giving `PlayField` an `opening` key, the game's own name. Only a franchise or
one-off game and a career game do, and only before their first snap; online and practice give none, so it can't show there.
It is left out without a word when the `nfl-pregame` file or the men aren't there 2.5 seconds after the field is, when the
picture level has dropped below the second step, with reduced motion on, or once somebody has touched the screen.
To drop it: take out the `opening` lines in the two game screens.

Basketball has its own (`src/components/rebuild/nba/gameday/pregame/basketball-show.ts`): the home star through his teammates' hands, hands in,
and the jump ball, just under six seconds, won by the team the game has already given the ball. Everybody then runs to the very spot the game begins from, and the camera to where its own opening does, so nothing jumps at the cut. Same rules, same tap. `practice.tsx` asks for it
in a one-off game against the computer; a franchise or career game passes `opening` for its first stretch, so it comes before the card
that says who has had it since the tip, with nothing on the boards yet. The court draws a stand-in (`court3d.ts` `before`), and the game
opens afterwards exactly as it does without it. Every frame of it: `/hoops2/tip.html?arcade=1` on the bench.

## Not done
- The four downfield blocks (`rc...`) pass the bar but are not picked: tried on ten runs, hands jumped where a block starts straight after another
  move (3.22 jumps per 1,000 against 3.10 without). Worth another try once a move can be started from the end of the last one.
- All 147 pass the bar.
- The scene on defense: his own arch and screen, but the end zone they run over is painted for the visitors (the field's colors, not this scene's).
