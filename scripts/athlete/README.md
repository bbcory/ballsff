# The players (football and basketball)

What makes `public/rebuild-data/athlete/*.bin` and `src/components/rebuild/athlete/athlete-data.ts`. The app only ever
loads the results; nothing here runs in it.

- **Bodies:** the MakeHuman base mesh and targets (https://github.com/makehumancommunity/makehuman, assets CC0). `body1.py`
  shapes the man, `body2.py nba|nfl` dresses him (`wear_*.py`, `shoes.py`, `face.py`): loose jersey, shorts, pads, gloves.
  Needs `pip install bpy`.
- **Moves:** Carnegie Mellon motion capture (BVH copies from https://github.com/una-dinosauria/cmu-mocap), free for commercial
  use. `get.sh` fetches recordings, `anim.py` puts them on the skeleton, `clips.py` says which seconds become which move.
  "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- **Order:** `body2.py nba`, `body2.py nfl`, `anim.py`, `match.py` (the movement library), `pack.py`. They were run in `/tmp/ath` (repos cloned to `/tmp/ath/mh` and
  `/tmp/ath/cmu`). `pack.py` names the files by their contents, so phones never mix an old body with new code.
- **Bench:** `bunx vite --config scripts/athlete/vite.lab.config.ts --port 5201`, then `/hoops.html?c=run18,slide9,jumper` or
  `/grid.html?c=run7,carry8,set:OL1,down`. Rows are moves; `@1.2` turns the camera.

## Movement since the overhaul (`anim/`, Dec 23, 2026)
- `anim/build.py` makes `moves-*.bin`, `match-*.bin` and `athlete-data.ts`: `blender -b --python scripts/athlete/anim/build.py`
  (seconds, needs nothing but Blender). It always starts from the recordings as first shipped, kept in
  `BB Players/animations/source/first`, never from its own output. Run it instead of `make/anim.py`, `match.py` and `pack.py`.
- `anim/clean.py` puts the feet right (flat, planted, toes bending). `anim/hoops.py` is basketball's own moves: body, hands and
  ball made together, with `marks` the game steers by. `anim/bodymath.py` is the maths, `anim/audit.py` measures what's wrong.
- **Look at it:** `bun x vite --config scripts/athlete/vite.anim.config.ts` (port 5311). `clip.html` one move by itself,
  `film.html` one player doing one thing, `cut.html` old beside new, `rims.html` many dunks or layups at once,
  `game.html` the first ten dunks or layups of a real game, `follow.html` one man up close in a real game, `meter.html` how jumpy it is.
- **Dunks and layups:** `anim/rim.py`; **jump shots and free throws:** `anim/shots.py`; **everything else he does with his arms:** `anim/acts.py`; one call each. `blender -b --python scripts/athlete/anim/preview.py` writes them for
  `clip.html?c=new:d_wind` and says if a joint snaps, a hand is off the ball or a foot is under the floor; then `build.py`.
  To add one: a call in `rim.py`, a row in `components/rebuild/nba/gameday/finishes.ts` (how often, who, when).
- The skeleton and its finger joints: `docs/skeleton.md`. Licences and what changed: `docs/animations-overhaul.md`.
