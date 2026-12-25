"""Makes the arcade set's one file (arcade-moves-*.bin) and arcade-moves-data.ts: every move today's set has, under the same names and with the
same marks, so the game asks for them the same way. (`-- all` also writes them for the clip bench.) blender -b --python scripts/athlete/anim/arcade_build.py"""
import hashlib, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import arcade, arcade_moves, hoops
from bodymath import *

OUT = os.path.join(REPO, "public/rebuild-data/athlete")
DATA = os.path.join(REPO, "src/components/rebuild/athlete/arcade-moves-data.ts")


def everything():
    C, _ = hoops.cleaned()  # (Only for how long today's spin is and which way it goes.)
    return {**arcade.make(), **arcade_moves.make(C)}


if __name__ == "__main__":
    all_ = everything()
    buf, meta, o = [], {}, 0
    for k, c in all_.items():
        n = len(c["q"])
        a = np.concatenate([np.round(same_side(norm(c["q"])) * 32767).reshape(n, -1), np.round(c["h"] * 1e4), (np.asarray(c["c"]) & 3)[:, None]], 1).astype("<i2").ravel()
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
    raw = np.concatenate(buf).tobytes()
    name = hashlib.sha1(raw).hexdigest()[:8]
    for f in os.listdir(OUT):
        if f.startswith("arcade-moves-"):
            os.remove(os.path.join(OUT, f))
    open(f"{OUT}/arcade-moves-{name}.bin", "wb").write(raw)
    rows = "".join(f"  {k}: {{ n: {m['n']}, o: {m['o']}, v: [{m['v'][0]}, {m['v'][1]}], loop: {str(m['loop']).lower()}" + (f", b: {m['b']}" if "b" in m else "") + (f", marks: [{', '.join(map(str, m['marks']))}]" if "marks" in m else "") + " },\n" for k, m in meta.items())
    open(DATA, "w", encoding="utf8", newline="\n").write(
        "// Written by scripts/athlete/anim/arcade_build.py. The arcade moves (docs/arcade-style.md): today's names and marks, new shapes.\n"
        f'export const ARCADE_FILE = "{name}";\nexport interface ArcadeClip {{ n: number; o: number; v: readonly [number, number]; loop: boolean; b?: number; marks?: readonly number[] }}\n'
        "export const ARCADE: Readonly<Record<string, ArcadeClip>> = {\n" + rows + "};\n")
    print("arcade", len(raw), "bytes", len(all_), "moves", name)
    if "--" in sys.argv:
        import json

        w = os.path.join(REPO, "../source/work")
        j = {}
        for k, c in all_.items():
            j[k] = dict(n=len(c["q"]), loop=c["loop"], q=np.round(c["q"], 4).ravel().tolist(), h=np.round(c["h"], 4).ravel().tolist())
            if "ball" in c:
                j[k]["ball"] = np.round(c["ball"], 4).ravel().tolist()
        json.dump(j, open(os.path.join(w, "clips.json"), "w"))
