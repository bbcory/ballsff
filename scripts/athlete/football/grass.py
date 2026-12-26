"""After settle.py: nobody's hand, elbow, knee or foot in the grass. A man going down or getting up is bent at that elbow or knee, or that
hand or foot is lifted, by as much as it is under and only while it is, eased in and out. What is above the grass already is left as it
is, and so is a foot that stands on it. So is a limb that could only get out of the grass by going into himself."""
from kit import *
from settle import LUMPS, THIGH

# how thick he is there (heights)
THICK = dict(fore=0.030, hand=0.018, fing=0.010, shin=0.042, foot=0.030, toe=0.010)
UP = np.array([0, 1.0, 0])


def eased(x, wide=3):
    """Never less than it takes, and no sudden start: the most of the frames around, rounded off."""
    n = len(x)
    p = np.pad(x, wide * 2, "edge")
    top = np.max([p[i : i + len(p) - 2 * wide] for i in range(2 * wide + 1)], 0)
    k = np.hanning(2 * wide + 3)[1:-1]
    return np.convolve(top, k / k.sum(), "valid")[:n]


def under(m):
    """How far each part is under the grass, a frame (heights)."""
    _, W = fk(m["q"], m["h"])
    c = np.asarray(m["c"]).astype(int)
    out = {}
    for a, t in THICK.items():
        for i, s in enumerate("pn"):
            d = np.clip(t - W[:, I(a + s), 1], 0, 0.2)
            if a in ("foot", "toe"):
                d = np.where(c >> i & 1, 0, d)
            out[a + s] = d
    return out


def fastest(m):
    return float(np.linalg.norm(np.diff(fk(m["q"], m["h"])[1], axis=0), axis=2).max())


def inside(m):
    """How deep each arm is in his trunk, helmet and thighs, and how much too near each other his legs are (each a frame, heights)."""
    G, W = fk(m["q"], m["h"])
    out = []
    for s in "pn":
        E, H, F = (W[:, I(x + s)] for x in ("fore", "hand", "fing"))
        for p in (E, E * 0.7 + H * 0.3, E * 0.4 + H * 0.6, H, F, F * 1.5 - H * 0.5):
            for b, mid, size in LUMPS:
                j = I(b)
                out.append(np.clip((1.3 if b == "head" else 1.06) - np.linalg.norm((rot(inv(G[:, j]), p - W[:, j]) - mid) / size, axis=1), 0, None) * min(size))
            for l in "pn":
                A, B = W[:, I("thigh" + l)], W[:, I("shin" + l)]
                u = np.clip(((p - A) * (B - A)).sum(1) / ((B - A) ** 2).sum(1), 0.12, 1)
                out.append(np.clip(THIGH - 0.02 * u - np.linalg.norm(p - A - (B - A) * u[:, None], axis=1), 0, None))
    L = {s: [W[:, I("thigh" + s)] * (1 - t) + W[:, I("shin" + s)] * t for t in (0.6, 1.0)] + [W[:, I("shin" + s)] * (1 - t) + W[:, I("foot" + s)] * t for t in (0.33, 0.66, 1.0)] + [W[:, I("toe" + s)]] for s in "pn"}
    for a in L["p"]:
        for b in L["n"]:
            out.append(np.clip(0.115 - np.linalg.norm(a - b, axis=1), 0, None))
    return np.array(out)


def lifted(m, wide, least, limbs):
    m = {**m, "q": m["q"].copy()}
    for go in range(5):
        u = under(m)
        if max(d.max() for d in u.values()) < least * 0.5:
            break
        for (a, b, e, tip), sides in limbs:
            for s in sides:
                end, mid = eased(np.maximum(u[e + s], u[tip + s]), wide), eased(u[b + s], wide)
                if max(end.max(), mid.max()) < least * 0.5:
                    continue
                _, W = fk(m["q"], m["h"])
                A, B, E = (W[:, I(x + s)] for x in (a, b, e))
                d = norm(E - A)
                r = B - A
                r = r - d * (r * d).sum(1, keepdims=True)
                if a == "arm":
                    # (The elbow goes round the line from shoulder to hand: upward, as far as it has to.)
                    to, way = E + UP * (end * 1.05 + mid * 0.35)[:, None], r + UP * (mid * 1.6)[:, None] + 1e-6 * UP
                else:
                    # (A knee only bends one way. It comes up as his leg straightens and his foot is lifted.)
                    to, way = E + UP * (end * 1.05 + mid * 0.7)[:, None] + d * (mid * 0.8)[:, None], r + 1e-6 * UP
                m["q"] = limb(m["q"], m["h"], (I(a + s), I(b + s), I(e + s)), to, way)
    m["q"] = same_side(norm(m["q"]))
    return m


ARM, LEG = ("arm", "fore", "hand", "fing"), ("thigh", "shin", "foot", "toe")


def clear(m, least=0.008):
    """One limb after another, by the quickest easing that makes nothing rougher and pushes nothing into him. If none does, it stays."""
    if m.get("loop"):
        return m
    for limb_ in (LEG, ARM):
        for s in "pn":
            u = under(m)
            if max(u[x + s].max() for x in limb_[1:]) < least:
                continue
            was, deep = fastest(m), inside(m)
            for wide in (3, 5, 8):
                o = lifted(m, wide, least, [(limb_, s)])
                if fastest(o) <= max(was, 0.165) + 0.002 and (inside(o) - np.maximum(deep, 0.002)).max() < 0.003:
                    m = o
                    break
    return m
