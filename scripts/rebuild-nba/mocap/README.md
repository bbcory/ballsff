# Basketball players: recorded movement and bodies

What makes `src/components/rebuild/nba/gameday/mocap-data.ts` and `body-data.ts`. Nothing here runs in the app; the two
data files are the result and are checked in. The scripts are kept as they were run (they read and write under `/tmp`).

## Movement (`motion/`)
- Source: the Carnegie Mellon University motion capture database, http://mocap.cs.cmu.edu, basketball subjects 06 and 102 and
  the walking and running subjects. BVH copies from https://github.com/una-dinosauria/cmu-mocap.
- Terms: free for use in research and commercial projects; the recordings themselves may not be resold. CMU asks for this line:
  "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- `bvh.py` reads a recording, `ex.py` picks the moments, `export.py` writes `mocap-data.ts`: loops for walking, jogging, running,
  dribbling, backpedalling and sliding, three stances, a jump shot and a crossover. Each frame is 35 numbers (hips, chest, feet,
  hands, elbows) measured in body heights, so any player can use them.

## Bodies (`body/`)
- Source: the MakeHuman base mesh and targets (https://github.com/makehumancommunity/makehuman, `makehuman/data`), released CC0.
  The MakeHuman program is AGPL; none of its code is used or copied.
- `body.py` shapes an athletic man, `build.py` poses him on the game's skeleton, thins him to a phone-sized mesh and works out
  which bone moves what (needs Blender's `bpy`), `export.py` cuts the jersey and shorts and writes `body-data.ts`. `view.py` draws it.
