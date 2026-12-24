"""Makes the movement files the app loads (moves-*.bin, match-*.bin) and athlete-data.ts, from the recordings as first
shipped (kept in BB Players/animations/source/first) with the feet put right, and the moves in hoops.py.
blender -b --python scripts/athlete/anim/build.py"""
import hashlib, json, os, re, shutil, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bodymath as B
from bodymath import *

OUT = os.path.join(REPO, "public/rebuild-data/athlete")
FIRST = os.path.abspath(os.path.join(REPO, "../source/first"))
if not os.path.exists(FIRST):
    # the first run keeps a copy: cleaning something already cleaned would wear it away
    shutil.copytree(OUT, FIRST)
    shutil.copy(TS, FIRST)
from clean import fix, score
import hoops, rim, shots, acts, run_arms

C, L = hoops.cleaned()
new = {**hoops.make(C), **rim.make(C), **shots.make(C), **acts.make(C)}
# (The recorded layup is what rim.py's two-foot jumps are made from; nobody shows it.)
clips = {k: c for k, c in C.items() if k not in ("layup", "jumper", "ft") and (k not in new or k in ("stand", "dset"))}
for k, c in new.items():
    if k in ("jumper", "ft"):
        continue
    clips[{"stand": "idle", "dset": "guard"}.get(k, k)] = c

buf, meta, o = [], {}, 0
for k, c in clips.items():
    n = len(c["q"])
    q = same_side(norm(c["q"]))
    a = np.concatenate([np.round(q * 32767).reshape(n, -1), np.round(c["h"] * 1e4), (np.asarray(c["c"]) & 3)[:, None]], 1).astype("<i2").ravel()
    m = dict(n=n, o=o, v=[round(float(x), 3) for x in c["v"]], loop=bool(c["loop"]))
    buf.append(a)
    o += len(a)
    if "ball" in c:
        b = np.concatenate([np.round(np.clip(c["ball"], -1, 3) * 1e4), np.round(c["grip"] * 1000)], 1).astype("<i2").ravel()
        m["b"] = o
        buf.append(b)
        o += len(b)
    if "marks" in c:
        m["marks"] = [int(x) for x in c["marks"]]
    meta[k] = m
moves = np.concatenate(buf).tobytes()

raw = L["raw"].copy()
arms = run_arms.library(L)
K = L["keep"]
before = after = np.zeros(3)
for a, n, _ in L["segs"]:
    s = slice(a, a + n)
    arg = (L["c"][s], L["vel"][s], L["turn"][s])
    q, h = fix(arms[s], L["h"][s], *arg)
    before, after = before + n * score(L["q"][s], L["h"][s], *arg), after + n * score(q, h, *arg)
    v = q[:, K]
    v = v * np.where(v[..., 3:] < 0, -1, 1)
    raw[s, : len(K) * 3] = np.round(v[..., :3] * 32767).reshape(n, -1)
    raw[s, len(K) * 3 : len(K) * 3 + 3] = np.round(h * 1e4)
print("library feet: tipped, sliding, off the floor", (before / L["n"]).round(3), "->", (after / L["n"]).round(3))
match = raw.astype("<i2").tobytes()

name = lambda b: hashlib.sha1(b).hexdigest()[:8]
src = open(os.path.join(FIRST, "athlete-data.ts"), encoding="utf8").read()
was = re.search(r'version: "(\w+)"', src)[1]
files = dict(nba=was, nfl=was, moves=name(moves), match=name(match))
for f in os.listdir(OUT):
    if f.startswith(("moves-", "match-")):
        os.remove(os.path.join(OUT, f))
open(f"{OUT}/moves-{files['moves']}.bin", "wb").write(moves)
open(f"{OUT}/match-{files['match']}.bin", "wb").write(match)
j = lambda x: json.dumps(x)
src = re.sub(r"export const FILES = .*\n", "/** Each file is named by what is in it: phones keep them for a year. */\nexport const FILES = { " + ", ".join(f'{k}: "{v}"' for k, v in files.items()) + " } as const;\n", src)
src = src.replace("// Written by scripts/athlete/pack.py (see README there).", "// Written by scripts/athlete/anim/build.py (see scripts/athlete/README.md).")
rows = "".join(f"  {k}: {{ n: {m['n']}, o: {m['o']}, v: [{m['v'][0]}, {m['v'][1]}], loop: {str(m['loop']).lower()}" + (f", b: {m['b']}" if "b" in m else "") + (f", marks: {j(m['marks'])}" if "marks" in m else "") + " },\n" for k, m in meta.items())
src = re.sub(r"export const CLIPS = \{.*?\} as const;\n", lambda _: "/** `b`: where its ball is kept (x y z, then how much each hand has it). `marks`: the frames the game steers by (start, off the\n *  floor, ball gone, landed, end). */\nexport const CLIPS = {\n" + rows + "} as const;\n", src, flags=re.S)
open(TS, "w", encoding="utf8", newline="\n").write(src)
print("moves", len(moves), "match", len(match), files)
