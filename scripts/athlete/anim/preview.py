"""Writes every move we make to source/work/clips.json for the bench (clip.html?c=new:<name>), and says what is wrong with each:
blender -b --python scripts/athlete/anim/preview.py [-- d_one l_euro]"""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
import hoops, rim, shots, acts

want = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
C, _ = hoops.cleaned()
new = {**hoops.make(C), **rim.make(C), **shots.make(C), **acts.make(C)}
w = os.path.join(REPO, "../source/work")
os.makedirs(w, exist_ok=True)
o = {}
for k, c in {**C, **new}.items():
    o[k] = dict(n=len(c["q"]), loop=c["loop"], q=np.round(c["q"], 4).ravel().tolist(), h=np.round(c["h"], 4).ravel().tolist())
    if "ball" in c:
        o[k]["ball"] = np.round(c["ball"], 4).ravel().tolist()
json.dump(o, open(os.path.join(w, "clips.json"), "w"))


def check(k, c):
    """Fastest turning joint, how far a holding palm is from the ball, how far feet go through the floor."""
    q, h = c["q"], c["h"]
    G, P = fk(q, h)
    d = 2 * np.degrees(np.arccos(np.clip(np.abs((G[1:] * G[:-1]).sum(-1)), 0, 1)))
    f, b = np.unravel_index(d.argmax(), d.shape)
    out = f"{k:10s} n {len(q):3d} fastest {NM[b]:7s} {d.max():4.0f} deg at {f}"
    if "ball" in c:
        far = 0, 0, ""
        for s, x in (("p", 0), ("n", 1)):
            pm = P[:, ID["hand" + s]] + rot(G[:, ID["hand" + s]], hoops.ALONG[s] * 0.05 + hoops.PALM[s] * 0.012)
            on = (c["ball"][:, 1] > 0) & (c["grip"][:, x] > 0.9)
            e = np.abs(np.linalg.norm(pm - c["ball"], axis=1) - hoops.R) * on
            if e.max() > far[0]:
                far = e.max(), int(e.argmax()), s
        out += f" | hand off the ball {far[0]:.3f} ({far[2]} at {far[1]})"
        # the ball inside his head or chest
        hd = np.linalg.norm(P[:, ID["head"]] + rot(G[:, ID["head"]], np.array([0, 0.06, 0.01])) - c["ball"], axis=1) + (c["ball"][:, 1] < 0) * 9
        ch = np.linalg.norm(P[:, ID["chest"]] + rot(G[:, ID["chest"]], np.array([0, 0.03, 0.0])) - c["ball"], axis=1) + (c["ball"][:, 1] < 0) * 9
        out += f" | head {hd.min():.3f} at {hd.argmin()} chest {ch.min():.3f} at {ch.argmin()}"
    F = feet(G, P)
    m = c.get("marks", [0, len(q), 0, len(q), 0])
    g = np.r_[0 : m[1], m[3] : len(q)]
    out += f" | lowest foot {min(min(F[s]['heel'][g].min(), F[s]['toe'][g].min() - 0.0135) for s in 'pn'):+.3f}"
    print(out)


for k, c in new.items():
    if k in want or (not want and k[1] == "_"):
        check(k, c)
