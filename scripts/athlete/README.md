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
