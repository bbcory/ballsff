"""What bar.py doesn't look at: how far each wrist is bent and cocked, elbows and upper arms in his trunk, thighs and shins through each
other, and hands left out in the air. python hands.py [routes catches ...] (from what two_make.py last made). Degrees and heights."""
import json, sys
from two_kit import *
from solid import *


def angles(q, s):
    """Wrist: bend (palm to forearm +, back -) and side to side, and how far the forearm is twisted, in degrees."""
    h = norm(q[:, I("hand" + s)])
    h = h * np.sign(np.where(h[:, 3:] == 0, 1, h[:, 3:]))
    v = 2 * np.arctan2(h[:, :3], h[:, 3:]) * 180 / np.pi
    return v


def look(o):
    q = norm(np.array(o["q"]).reshape(-1, 25, 4))
    h = np.array(o["h"]).reshape(-1, 3)
    G, W = fk(q, h)
    r = {}
    for s in "pn":
        S = "LR"[s == "n"]
        f, w, g = (W[:, I(b + s)] for b in ("fore", "hand", "fing"))
        a = np.degrees(np.arccos(np.clip((norm(w - f) * norm(g - w)).sum(1), -1, 1)))
        r["wrist" + S] = (a.max(), a.argmax())
        up = W[:, I("arm" + s)]
        for b in ("slight", "big", "line"):
            d = [np.linalg.norm(push(G, W, p, rad, b, 0.0), axis=1) for p, rad in ((f, 0.026), (up + (f - up) * 0.7, 0.026), *limb_points(G, W, s))]
            d = np.array(d)
            k, i = np.unravel_index(d.argmax(), d.shape)
            r[f"in_{b}{S}"] = (d.max(), i, ("elbow", "upper arm", "forearm", "forearm", "wrist", "hand", "fingers", "tips")[k])
    n = len(q)
    e = [(W[:, I(a + "p")], W[:, I(b + "p")]) for a, b in (("thigh", "shin"), ("shin", "foot"), ("foot", "toe"))]
    m = [(W[:, I(a + "n")], W[:, I(b + "n")]) for a, b in (("thigh", "shin"), ("shin", "foot"), ("foot", "toe"))]
    best = np.full(n, 9.0)
    for i, x in enumerate(e):
        for j, y in enumerate(m):
            if i == j == 0:
                best = np.minimum(best, seg_gap((x[0] + x[1]) / 2, x[1], (y[0] + y[1]) / 2, y[1]))
            else:
                best = np.minimum(best, seg_gap(*x, *y))
    r["legs"] = (best.min(), best.argmin())
    return r


if __name__ == "__main__":
    for g in sys.argv[1:] or ("routes", "catches", "coverage", "cheer", "pregame"):
        for k, c in json.load(open(os.path.join(OUT2, g + ".json"))).items():
            for i, o in enumerate(c["men"]):
                r = look(o)
                t = []
                for S in "LR":
                    a, f = r["wrist" + S]
                    if a > 60: t.append(f"wrist {S} {a:.0f}@{f}")
                    for b, lim in (("slight", 0.012), ("big", 0.018), ("line", 0.034)):
                        d, f, w = r[f"in_{b}{S}"]
                        if d > lim: t.append(f"{b} {S} {w} {d:.3f}@{f}")
                if r["legs"][0] < 0.055: t.append("legs %.3f@%d" % r["legs"])
                if t: print(g, k + ("" if not i else "bc"[i - 1]), "n%d" % c["n"], "; ".join(t))
