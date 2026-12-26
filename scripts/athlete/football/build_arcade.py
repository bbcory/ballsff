"""Makes the arcade set's file (public/rebuild-data/athlete/arcade-football-<hash>.bin) and football-arcade-data.ts, in the same
form as build.py's. Run run.sh astand and run.sh arcade first: they make the moves four at a time. blender -b --python …"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# (These first: arcade.py changes how the others are made from then on.)
import astand

still = astand.make()
import build
import arcade
import grass
import settle

moves = {k: (v, False) for k, v in still.items()}
moves.update({k: (v, k in arcade.GR) for k, v in arcade.make().items()})
# (Every one of them made to stand up to the bar. The ways of getting about have their own exact feet.)
try:
    moves = {k: (v if k.startswith("go") else [grass.clear(settle.kept(m)) for m in v], g) for k, (v, g) in moves.items()}
except settle.Later:
    print("moves: more to do, run it again")
    sys.exit(0)
# (For clips.html, which shows moves by themselves: what is really in the file.)
from kit import save

save({k: v for k, (v, _) in moves.items() if k in still}, "astand")
save({k: v for k, (v, _) in moves.items() if k not in still}, "arcade")
# (In packs, not here: build_packs.py.)
for k in ("tkGang3", "tkFlip"):
    moves.pop(k, None)
want = {k for k in __import__("re").findall(r"^  (\w+): \[", open(build.DATA, encoding="utf8").read(), 8)}
have = set(moves) | {k + x for k, (v, _) in moves.items() for x in "bcd"[: len(v) - 1]}
assert want <= have, want - have
S = {}
for k in still:
    if k.startswith("go"):
        astand.STRIDE.clear()
        astand.MOVES[k]()
        S[k] = abs(round(float(astand.STRIDE[k]), 3))
more = "/** How far a round of each way of getting about takes him (heights). */\nexport const STRIDE = { " + ", ".join(f"{k}: {v}" for k, v in S.items()) + " } as const;\n"
# (Core stays the size it was: a shade less exact than the ordinary set, 3 degrees and not 2.6.)
thin = build.thin
build.thin = lambda q, h, c: thin(q, h, c, 0.052, 0.0055)
build.write(moves, "arcade-football", os.path.join(build.REPO, "src/components/rebuild/athlete/football-arcade-data.ts"), more)
