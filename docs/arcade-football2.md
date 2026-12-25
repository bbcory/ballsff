# Football's second lot of arcade moves (Dec 25, 2026)

138 moves in five packs (`docs/arcade-packs.md`): route cuts and releases 32, catches 38, coverage 20, celebrations 32, before the game 16.
Only with the arcade look on. They show what the game has already decided; no result, mark, route or control changed.

## Making and checking (`scripts/athlete/football/`)
    sh two.sh routes catches coverage cheer pregame              draws what changed, measures all (a few seconds)
    sh two.sh cheer --write --bar=clAxe,clBump                   writes the pack, and runs the catalogue's bar on those moves
    bun scripts/athlete/bar.ts nfl-cheer                         the whole pack; also writes what the game leaves out (packs/not-yet.ts)

- `two_kit.py` how one is drawn: whole-body poses on a clock (as `act.py`), feet that come down where a step says, hands kept clear of the body,
  no hand quicker than the game allows. `two_routes.py`, `two_catches.py`, `two_coverage.py`, `two_cheer.py`, `two_pregame.py` are the moves.
- `solid.py` how thick the arcade player is. `bar.py` quick measuring while drawing; the catalogue's own bar decides.
- Bench: `bun x vite --config scripts/athlete/football/vite.two.config.ts` (5340). `two.html` one move by itself, `two-game.html` real downs: what
  jumps and slides by move, with and without the packs (`more=0`), and pictures of a move as it comes up (`show=`).

## Things worth knowing
- **How the game carries a man** (measured: `result.ways` in `two-game.html`): never sideways. In a cut it turns him to face the new way in a fifth of a
  second and he keeps 1.4 to 2.7 heights a second. The turn is a fifth of what is left each 1/60 s, never over 0.18 radians (`turned()` in `two_routes.py`). A route that sits stops in a tenth of a second and turns more slowly. A double move never slows.
- `kit.py` takes speeds along the grass, not along the way he faces: turn them (`way()` in `two_routes.py`).
- A foot is said to be down from the frame after it lands, and not in the first fifth of a second: the game pins it where it is when first said to be.
- Catches on the run are waist up: the game keeps his legs. The ball is in his hands at frame 11.
- `football-moves2.ts` picks. It answers null when a pack isn't here, and `football-moves.ts` picks as before.
- Two men together (`Stage.together`): they walk to their places after the whistle, face each other, and both play the same move.

## Not done
- Before the game: made and checked, shown nowhere. The game has no scene before the kickoff for them.
- The four downfield blocks (`rc...`) pass the bar but are not picked: tried on ten runs, hands jumped where a block starts straight after another
  move (3.22 jumps per 1,000 against 3.10 without). Worth another try once a move can be started from the end of the last one.
- Below the bar, so the game never picks them (135 of 138 pass): `brLean` (a hand jerks as the turn starts), `ctPickLow` (an arm in a big man's thigh),
  `pgKnees` (still as drawn, but the game's own foot pin drags his feet between quick steps).
