"""Makes the arcade set's one file (arcade-*.bin) and arcade-data.ts: every move today's set has, under the same names and with the
same marks, so the game asks for them the same way. The ones in arcade.py and arcade_moves.py are authored; whatever isn't yet is
today's move pushed bigger (`push`). blender -b --python scripts/athlete/anim/arcade_build.py"""
import hashlib, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import acts, arcade, hoops, rim, shots
from arcade import BALL, Arc
from bodymath import *
from hoops import ALONG, PALM, R as OLD

try:
    import arcade_moves
except ImportError:
    arcade_moves = None

OUT = os.path.join(REPO, "public/rebuild-data/athlete")
DATA = os.path.join(REPO, "src/components/rebuild/athlete/arcade-data.ts")


def push(c, name=""):
    """The same move, bigger: deeper knees, wider feet, more back in it, hands further from him and off a bigger ball."""
    q0, h0 = c["q"], c["h"]
    n = len(q0)
    G, P = fk(q0, h0)
    m = Arc(n)
    m.q, m.h = q0.copy(), h0.copy()
    m.up = np.zeros(n, bool)
    marks = c.get("marks")
    air = np.zeros(n)
    if marks and len(marks) == 5 and ("d_" in name or "l_" in name or "j_" in name or "g_" in name or "r_" in name):
        air[marks[1] : marks[3]] = 1
        air = smooth(air, 1.2)
    # knees
    low = np.clip(0.533 - h0[:, 1], 0, 0.3)
    m.h[:, 1] = h0[:, 1] - (low * 0.42 + 0.012) * (1 - air)
    m.h[:, 1] = np.maximum(m.h[:, 1], np.minimum(h0[:, 1], 0.40))
    # back
    for b, k in (("spine", 1.4), ("chest", 1.3)):
        q = q0[:, ID[b]]
        q = np.where(q[:, 3:] < 0, -q, q)
        a = 2 * np.arccos(np.clip(q[:, 3], -1, 1))
        ax = q[:, :3] / np.maximum(np.linalg.norm(q[:, :3], axis=1, keepdims=True), 1e-6)
        m.q[:, ID[b]] = axis(np.where(a[:, None] > 1e-4, ax, [1.0, 0, 0]), np.minimum(a * k, 1.1))
    # feet: further apart, and in the air further from him
    f = rot(G[:, 0], np.repeat([[0, 0, 1.0]], n, 0))
    yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    for s in "pn":
        x = 1 if s == "p" else -1
        i = ID["foot" + s]
        rel = rot(axis([0, 1, 0], -yaw), P[:, i] - h0 * [1, 0, 1])
        rel[:, 0] = x * np.maximum(x * rel[:, 0] * 1.35 + 0.03, 0.05)
        rel[:, 2] *= 1 + 0.28 * air
        rel[:, 1] += np.maximum(0, rel[:, 1] - 0.06) * 0.18 * air
        at = rot(axis([0, 1, 0], yaw), rel) + m.h * [1, 0, 1]
        old = m.q.copy()
        pole = rot(axis([0, 1, 0], yaw), np.tile([x * 0.3, 0, 1.0], (n, 1)))
        m.q = limb(m.q, m.h, (ID["thigh" + s], ID["shin" + s], i), at, pole)
        g, _ = fk(m.q, m.h)
        m.q[:, i] = mul(inv(g[:, ID["shin" + s]]), G[:, i])
    # arms: where they were in the room (the ball, the rim), a little further out when they hold nothing
    ball = c.get("ball")
    for k, s in enumerate("pn"):
        x = 1 if s == "p" else -1
        a, fo, ha = ID["arm" + s], ID["fore" + s], ID["hand" + s]
        gq = G[:, ha]
        at = P[:, ha].copy()
        on = np.zeros(n)
        if ball is not None:
            on = smooth(((c["grip"][:, k] > 0.5) & (ball[:, 1] > 0)).astype(float), 0.8)
            palm = rot(gq, np.repeat(PALM[s][None], n, 0))
            at -= palm * (BALL - OLD + 0.012) * on[:, None]
        mid = P[:, ID["chest"]]
        side = rot(axis([0, 1, 0], yaw), np.repeat([[1.0, 0, 0]], n, 0))
        out = np.clip(((at - mid) * side).sum(1) * x, 0, 0.5)
        at += side * (x * (0.025 + 0.16 * out) * (1 - on))[:, None]
        d = norm(P[:, ha] - P[:, a])
        e = P[:, fo] - P[:, a]
        pole = e - d * (e * d).sum(1, keepdims=True)
        pole = norm(pole + np.array([x * 0.012, -0.01, -0.008]))
        rest_ = hoops.quat(np.repeat(hoops.frame(ALONG[s][None], PALM[s][None]), n, 0))
        m.arm(s, at, mul(gq, rest_), pole)
    o = dict(c, q=same_side(norm(m.q)), h=m.h)
    return o


def everything():
    C, _ = hoops.cleaned()
    now = {**hoops.make(C), **rim.make(C), **shots.make(C), **acts.make(C)}
    now["idle"], now["guard"] = now.pop("stand"), now.pop("dset")
    for k in ("jumper", "ft"):
        now.pop(k)
    now["spin"] = C["spin"]
    new = arcade.make()
    if arcade_moves:
        new.update(arcade_moves.make(C))
    # (Left out: nobody asks for them in basketball.)
    return {**{k: push(c, k) for k, c in now.items() if k not in new}, **new}, set(new)


if __name__ == "__main__":
    all_, made = everything()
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
        if f.startswith("arcade-"):
            os.remove(os.path.join(OUT, f))
    open(f"{OUT}/arcade-{name}.bin", "wb").write(raw)
    rows = "".join(f"  {k}: {{ n: {m['n']}, o: {m['o']}, v: [{m['v'][0]}, {m['v'][1]}], loop: {str(m['loop']).lower()}" + (f", b: {m['b']}" if "b" in m else "") + (f", marks: [{', '.join(map(str, m['marks']))}]" if "marks" in m else "") + " },\n" for k, m in meta.items())
    open(DATA, "w", encoding="utf8", newline="\n").write(
        "// Written by scripts/athlete/anim/arcade_build.py. The arcade moves (docs/arcade-style.md): today's names and marks, new shapes.\n"
        f'export const ARCADE_FILE = "{name}";\nexport interface ArcadeClip {{ n: number; o: number; v: readonly [number, number]; loop: boolean; b?: number; marks?: readonly number[] }}\n'
        "export const ARCADE: Readonly<Record<string, ArcadeClip>> = {\n" + rows + "};\n")
    print("arcade", len(raw), "bytes", len(all_), "moves,", len(made), "authored", name)
    if "--" in sys.argv:
        import json

        w = os.path.join(REPO, "../source/work")
        j = {}
        for k, c in all_.items():
            j[k] = dict(n=len(c["q"]), loop=c["loop"], q=np.round(c["q"], 4).ravel().tolist(), h=np.round(c["h"], 4).ravel().tolist())
            if "ball" in c:
                j[k]["ball"] = np.round(c["ball"], 4).ravel().tolist()
        json.dump(j, open(os.path.join(w, "clips.json"), "w"))
