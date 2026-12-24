"""What is in the shared library that football can start from: every hard cut, stop, start and turn, by how sharp it is.
blender -b --python scripts/athlete/football/look.py"""
import json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../anim"))
import numpy as np
from bodymath import *
from clean import fix, path

_, L = shipped()
W = os.path.join(REPO, "../source/football/work")
os.makedirs(W, exist_ok=True)
rows, out = [], {}
for k, (a, n, b) in enumerate(L["segs"]):
    s = slice(a, a + n)
    if b or n < 24:
        continue
    q, P = path(L["vel"][s], L["turn"][s], n)
    v = np.gradient(smooth(P, 1.5), axis=0) * 30
    acc = np.gradient(smooth(v, 1.5), axis=0) * 30
    sp = np.linalg.norm(v[:, [0, 2]], axis=1)
    lat = (acc[:, 0] * v[:, 2] - acc[:, 2] * v[:, 0]) / np.maximum(sp, 0.4)
    # how far the way he is going turns within 0.4 s
    d = np.unwrap(np.arctan2(v[:, 0], v[:, 2]))
    t = np.array([d[min(n - 1, i + 12)] - d[i] for i in range(n)]) * (sp > 0.7)
    i = int(np.argmax(np.abs(t)))
    rows.append((k, n, sp.mean(), sp.max(), sp[0], sp[-1], np.abs(lat).max(), np.degrees(t[i]), i, np.degrees(L["turn"][s]).sum() / 30, L["h"][s][:, 1].min()))
for r in sorted(rows, key=lambda r: -abs(r[7]) * r[3]):
    print("seg %3d n %3d mean %.2f max %.2f in %.2f out %.2f lat %.1f bend %4.0f at %3d spun %5.0f low %.2f" % r)
for k, (a, n, b) in enumerate(L["segs"]):
    if b or n < 24:
        continue
    s = slice(a, a + n)
    q, h = fix(L["q"][s], L["h"][s], L["c"][s], L["vel"][s], L["turn"][s])
    y, P = path(L["vel"][s], L["turn"][s], n)
    yaw = 2 * np.arctan2(y[:, 1], y[:, 3])
    out[f"s{k}"] = dict(n=n, men=[dict(q=np.round(q, 4).ravel().tolist(), h=np.round(h, 4).ravel().tolist(), path=np.round(np.stack([P[:, 0], P[:, 2], yaw], 1), 4).ravel().tolist())])
json.dump(out, open(os.path.join(W, "library.json"), "w"))
