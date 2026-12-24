"""What is wrong with the recordings the app ships: blender -b --python scripts/athlete/anim/audit.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *

clips, L = shipped()


def look(name, q, h, c, vel, ball=None):
    G, X = fk(q, h)
    F = feet(G, X)
    out = []
    for k, s in enumerate("pn"):
        on = (c >> k & 1) > 0
        f = F[s]
        t = X[:, ID["toe" + s]]
        slide = np.linalg.norm((np.gradient(t, axis=0) * 30 + np.array([vel[0], 0, vel[1]]))[:, [0, 2]], axis=1) if len(vel) == 2 else np.linalg.norm((np.gradient(t, axis=0) * 30)[:, [0, 2]] + vel_loc(vel, t), axis=1)
        a = G[:, ID["thigh" + s]], X
        hip, kn, an = X[:, ID["thigh" + s]], X[:, ID["shin" + s]], X[:, ID["foot" + s]]
        u, v = norm(kn - hip), norm(an - kn)
        bend = np.degrees(np.arccos(np.clip((u * v).sum(-1), -1, 1)))
        p = lambda x, m: np.nan if not m.any() else x[m].mean()
        out.append(f"{s}: planted {on.mean():.2f} pitch {p(f['pitch'],on):+.0f}(max {np.max(f['pitch'][on]) if on.any() else 0:+.0f}) roll {p(np.abs(f['roll']),on):.0f} max {np.max(np.abs(f['roll'][on])) if on.any() else 0:.0f} slide {p(slide,on):.2f} bend {bend.min():.0f}-{bend.max():.0f}")
    j = np.gradient(np.gradient(X[:, [ID["handp"], ID["handn"], ID["head"]]], axis=0), axis=0) * 900
    print(f"{name:14s} n {len(q):4d} low sole {min(F['p']['heel'].min(),F['n']['heel'].min(),F['p']['toe'].min()-.014,F['n']['toe'].min()-.014):+.3f} jerkiest {np.linalg.norm(j,axis=-1).max():.0f} | " + " | ".join(out))


def vel_loc(vel, t):
    lv, w = vel[:2]
    return np.stack([lv[:, 0] + w * t[:, 2], lv[:, 1] - w * t[:, 0]], 1)


print("== single moves and loops")
for n, c in clips.items():
    look(n, c["q"], c["h"], c["c"], c["v"])
print("== library")
for k, (a, n, b) in enumerate(L["segs"]):
    s = slice(a, a + n)
    look(f"{k}:{a} b{b}", L["q"][s], L["h"][s], L["c"][s], (L["vel"][s], L["turn"][s], 0))
