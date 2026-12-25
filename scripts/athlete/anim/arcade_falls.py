"""Pack nba-falls: a defender who got broken, or dunked on. Drawn big, to be read at one glance from the game's camera.
The game slides him (docs of Hoops gameplay: `down {how, dx, dy, T}`); these are drawn going to his own right, or straight back. Marks:
starts, down, at rest, starts to get up, up. Between "at rest" and "starts to get up" is a hold the game makes as long as it needs.
Places in heights, 30 frames a second. In the lists: R / L = (frame, on what, place, fingers, palm, elbow towards), on what: "c" against
his chest, "f" on the floor, from where his hips face."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from arcade import Arc, X, Y
import arcade_moves
from arcade_moves import FL, OUT, READY, act, free, out
from hoops import curve


class Fallen(Arc):
    """His knees bend the way his hips face, wherever that is: up when he is on his back."""

    def place(self, s, at, pit, turn, knees):
        x = 1 if s == "p" else -1
        n = self.n
        toe = JP[ID["toe" + s]] - JP[ID["foot" + s]]
        want = mul(axis(Y, turn + x * 0.22), mul(axis(X, pit), axis(Y, np.full(n, -np.arctan2(toe[0], toe[2])))))
        f = ID["foot" + s]
        g, _ = fk(self.q, self.h)
        q = limb(self.q, self.h, (ID["thigh" + s], ID["shin" + s], f), at, rot(g[:, ID["hips"]], np.tile([x * knees, 0.0, 1.0], (n, 1))))
        g, _ = fk(q, self.h)
        q[:, f] = mul(inv(g[:, ID["shin" + s]]), want)
        q[:, ID["toe" + s]] = axis(np.cross(norm(np.array([toe[0], 0, toe[2]])), Y), np.clip(pit - 0.35, 0, 0.6))
        self.q = q


READY_ = ("c", *READY)
WIDE = ("c", (-0.41, 0.92, 0.06), (-0.85, 0.45, 0.2), (0.1, -0.7, 0.7), (-0.4, -0.7, -0.6))
HIGH = ("c", (-0.27, 1.10, 0.06), (-0.4, 0.9, 0.1), (0.2, -0.2, 0.95), (-0.85, -0.4, -0.2))
FLAIL = ("c", (-0.36, 0.98, -0.12), (-0.7, 0.6, -0.4), (0.2, -0.3, 0.9), (-0.6, -0.4, -0.7))
SPUN = ("c", (-0.27, 0.86, 0.16), (-0.2, 0.7, 0.6), (0.3, -0.5, 0.8), (-0.85, -0.5, 0.0))
FLUNG = ("c", (-0.36, 1.02, -0.14), (-0.65, 0.65, -0.4), (0.3, 0.2, 0.9), (-0.6, -0.4, -0.7))
BACKUP = ("c", (-0.42, 0.86, -0.10), (-0.85, 0.4, -0.3), (0.1, -0.7, 0.7), (-0.4, -0.6, -0.7))
DROP = ("c", (-0.24, 0.52, 0.12), (0.0, -0.9, 0.4), (0.95, 0.1, 0.0), (-0.7, 0.0, -0.7))
flr = lambda x, z, f=(0, -0.1, 1), e=(-0.8, 0.5, -0.3), y=0.030: ("f", (x, y, z), f, (0, -1, 0.05), e)
at = lambda i, k: (i, *k)
STAND = (0, 0.42, -0.05, 0.30, 0, 0)
S_, C_ = [(0, 0.15, 0, 0)], [(0, 0.05, 0, 0)]


def fall(n, marks, hips, spine, chest, right, left, R, L, look, wide=0.2, own=False):
    """own: feet and floor are measured from his hips, not from where he was hit (he goes a long way, or turns as he goes)."""
    H = curve([(k[0], k[1:]) for k in hips], n)
    # (where his hips are, seen the way they face)
    off = np.stack([H[:, 0] * np.cos(H[:, 4]) - H[:, 2] * np.sin(H[:, 4]), H[:, 0] * np.sin(H[:, 4]) + H[:, 2] * np.cos(H[:, 4])], 1) * float(own)
    if own:
        # (standing at both ends, he is measured from where he stands)
        off[-1] = off[0] = 0
        right = [(k[0], k[1] - off[int(k[0]), 0], k[2], k[3] + off[int(k[0]), 1], k[4]) for k in right]
        left = [(k[0], k[1] + off[int(k[0]), 0], k[2], k[3] + off[int(k[0]), 1], k[4]) for k in left]
    m = act(n, hips, spine, chest, wide=wide, right=right, left=left, knees=0.45)
    # nothing of him in the floor: raised by as much as his lowest part is under it
    BODY = [("hips", 0.085), ("spine", 0.075), ("chest", 0.090), ("neck", 0.05), ("head", 0.03)]
    P = fk(m.q, m.h)[1]
    under = np.max([r - P[:, ID[b]][:, 1] for b, r in BODY], 0)
    up = np.convolve(np.pad(np.maximum(under, 0), 2, "edge"), [0.1, 0.2, 0.4, 0.2, 0.1], "valid")
    m = act(n, [(i, *_at(hips, i, n)) for i in range(n)], spine, chest, wide=wide, right=right, left=left, knees=0.45) if up.max() < 1e-4 else _lifted(n, hips, up, spine, chest, wide, right, left)
    turn = curve([(k[0], k[5]) for k in hips], n)[:, 0]
    for s, keys in (("n", R), ("p", L)):
        g, c = m.chestwise()
        x = 1 if s == "n" else -1
        side = np.array([x, 1, 1.0])
        ks = []
        for i, on, p, f, pa, e in keys:
            i = int(i)
            if on == "f":
                y = axis(Y, turn[i : i + 1])
                w = lambda v: rot(y, np.array([np.array(v, float) * side]))[0]
                back = lambda v: rot(inv(g[i : i + 1]), np.array([v]))[0]
                p = np.array(p, float) + [-x * off[i, 0], 0, off[i, 1]]
                p = (back(w(p) - c[i]) + JP[ID["chest"]]) * side
                f, pa, e = (back(w(v)) * side for v in (f, pa, e))
            ks.append((i, (tuple(p), tuple(f), tuple(pa), tuple(e))))
        free(m, s, ks)
    _alive(m, marks)
    return _calm(out(m, marks, look))


def _alive(m, marks):
    """On the floor he breathes, and rocks a little."""
    a, b = marks[2] - 2, marks[3] + 2
    i = np.arange(m.n)
    k = np.clip((i - a) / 4, 0, 1) * np.clip((b - i) / 4, 0, 1)
    s = np.sin(2 * np.pi * (i - a) / 13)
    m.q[:, ID["hips"]] = mul(m.q[:, ID["hips"]], axis(Y, 0.05 * k * np.sin(2 * np.pi * (i - a) / 17)))
    m.q[:, ID["chest"]] = mul(m.q[:, ID["chest"]], axis(X, 0.07 * k * s))
    m.h[:, 1] += 0.006 * k * (1 + s)


def _calm(o, most=0.150):
    """No joint goes further than `most` in a frame: what is faster is spread over the frames round it. Then which feet are down."""
    q, h = o["q"].copy(), o["h"].copy()
    n = len(q)
    P = lambda: fk(q, h)[1]
    for _ in range(40):
        d = np.linalg.norm(np.diff(P(), axis=0), axis=2).max(1)
        if d.max() < most:
            break
        w = np.zeros(n)
        hot = np.clip((d - most * 0.8) / most, 0, 1)
        w[:-1] = np.maximum(w[:-1], hot)
        w[1:] = np.maximum(w[1:], hot)
        w = np.minimum(1, np.convolve(np.pad(w, 1), [0.5, 1, 0.5], "valid"))
        w[0] = w[-1] = 0
        qq, hh = same_side(q), h.copy()
        mid = qq.copy()
        mid[1:-1] = norm(0.25 * qq[:-2] + 0.5 * qq[1:-1] + 0.25 * qq[2:])
        hh[1:-1] = 0.25 * h[:-2] + 0.5 * h[1:-1] + 0.25 * h[2:]
        q = norm(qq + (mid - qq) * w[:, None, None])
        h = h + (hh - h) * w[:, None]
    p = P()
    low = np.max([0.030 - p[:, j, 1] for j in range(p.shape[1])], 0)
    h[:, 1] += np.convolve(np.pad(np.maximum(low, 0), 1, "edge"), [0.25, 0.5, 0.25], "valid")
    p = P()
    c = np.zeros(n, int)
    for k, s in enumerate("pn"):
        t = p[:, ID["toe" + s]]
        v = np.linalg.norm(np.diff(t[:, [0, 2]], axis=0), axis=1) * 30
        w = np.maximum(np.r_[v, 0], np.r_[0, v])
        c |= ((t[:, 1] < 0.026) & (w < 0.14)).astype(int) << k
    c[1 : o["marks"][2] + 4] = 0  # (the floor is going by under him)
    return dict(o, q=q, h=h, c=c)


def _at(keys, i, n):
    return tuple(curve([(k[0], k[1:]) for k in keys], n)[i])


def _lifted(n, hips, up, *a):
    v = curve([(k[0], k[1:]) for k in hips], n)
    v[:, 1] += up
    spine, chest, wide, right, left = a
    return act(n, [(i, *v[i]) for i in range(n)], spine, chest, wide=wide, right=right, left=left, knees=0.45)


AHEAD = lambda i: (i, (0, 1.0, 4))
# the last of it, the same for all: feet under him, hands off the floor, up
UPR = lambda a, z=0.0: [(a - 5, 0.2, 0.09, z * 0.5, 0.2), (a, 0.2, FL, -0.04, 0)]
UPL = lambda a, z=0.0: [(a - 8, 0.2, 0.09, z * 0.5, 0.2), (a - 3, 0.2, FL, 0.04, 0), (a, 0.2, FL, 0.04, 0)]
E, M = 42, [0, 7, 12, 30, 42]


def breaks():
    o = {}
    # his feet cross, and he sits down: hands behind him, legs out, looking up at it
    back = flr(-0.27, -0.22, (-0.95, -0.1, 0.05), (-0.6, 0.3, -0.8))
    o["bk_sit"] = ("x_slip", "Legs cross, and he sits down", fall(43, M,
        [(0, *STAND), (3, -0.05, 0.40, -0.05, 0.12, 0.15, 0.30), (6, -0.05, 0.21, -0.10, -0.30, 0.10, 0.18), (8, -0.05, 0.11, -0.12, -0.50, 0.05, 0.05), (10, -0.05, 0.15, -0.12, -0.40, 0, 0), (12, -0.05, 0.11, -0.12, -0.46, 0, 0), (21, -0.05, 0.11, -0.12, -0.38, 0, 0.03), (30, -0.05, 0.11, -0.12, -0.42, 0, 0), (35, -0.02, 0.20, -0.06, 0.45, 0, 0), (38, 0, 0.32, -0.05, 0.60, 0, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (4, -0.05, 0, 0.2), (8, 0.05, 0, 0), (12, 0.12, 0, 0), (21, 0.05, 0.05, 0), (30, 0.12, 0, 0), (36, 0.35, 0, 0), (E, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (3, -0.06, 0.09, 0.12, 0), (5, -0.10, FL, 0.16, 0), (8, 0.10, 0.22, 0.36, -0.5), (12, 0.17, FL, 0.34, -0.25), (30, 0.17, FL, 0.32, -0.2), (33, 0.18, FL, 0.12, 0), *UPR(E)], [(0, 0.2, FL, 0.04, 0), (4, 0.14, FL, 0.04, 0.3), (8, 0.24, 0.30, 0.38, -0.7), (13, 0.26, FL + 0.01, 0.42, -0.6), (30, 0.26, FL + 0.01, 0.42, -0.6), *UPL(E, 0.2)],
        [at(0, READY_), at(4, HIGH), at(8, back), at(14, back), at(30, back), at(34, flr(-0.24, -0.10)), at(38, DROP), at(E, READY_)], [at(0, READY_), at(4, WIDE), at(8, back), at(14, back), at(30, back), at(34, flr(-0.24, -0.10)), at(38, DROP), at(E, READY_)],
        [AHEAD(0), (6, (1.5, 1.0, 3)), (12, (2.5, 1.5, 2.5)), (24, (3.5, 1.6, 0.8)), (34, (1, 0.8, 3)), AHEAD(E)]))
    # slides on his knees, arms out like wings, head going round after the ball
    kn = lambda w: [(0, 0.2, FL, -0.04, 0), (4, w, 0.10, -0.20, 1.0), (7, w, 0.055, -0.27, 1.45), (30, w, 0.055, -0.27, 1.45), (34, 0.18, 0.07, -0.10, 0.9)]
    o["bk_knees"] = ("x_slip", "Slides by on his knees", fall(43, M,
        [(0, *STAND), (3, -0.04, 0.42, 0.02, -0.15, 0, 0.16), (7, -0.10, 0.27, 0.08, -0.62, 0.05, 0.26), (13, -0.14, 0.26, 0.08, -0.66, 0.10, 0.24), (19, -0.10, 0.255, 0.05, -0.35, 0.25, 0.10), (24, -0.04, 0.25, 0.0, 0.15, 0.40, 0), (30, 0, 0.24, -0.02, 0.30, 0.35, 0), (36, 0, 0.33, -0.04, 0.55, 0.1, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (7, -0.32, 0, 0.1), (14, -0.32, 0.1, 0.08), (19, -0.10, 0.25, 0), (25, 0.28, 0.3, 0), (30, 0.35, 0.25, 0), (E, 0.15, 0, 0)], [(0, 0.05, 0, 0), (7, -0.20, 0, 0), (14, -0.22, 0.05, 0), (24, 0.15, 0.3, 0), (E, 0.05, 0, 0)],
        [*kn(0.15), (37, 0.2, FL, -0.04, 0.2), (E, 0.2, FL, -0.04, 0)], [*kn(0.17)[:-1], (33, 0.18, 0.09, 0.06, 0), (36, 0.2, FL, 0.06, 0), (E, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(4, HIGH), at(8, FLUNG), at(15, FLUNG), at(20, WIDE), at(25, DROP), at(30, DROP), at(36, OUT and ("c", *OUT)), at(E, READY_)], [at(0, READY_), at(4, HIGH), at(8, FLUNG), at(15, FLUNG), at(20, WIDE), at(25, DROP), at(30, DROP), at(36, ("c", *OUT)), at(E, READY_)],
        [AHEAD(0), (7, (2, 1.2, 3)), (14, (4, 1.2, 1)), (24, (3, 1.3, -1.0)), (31, (3, 1.2, 0.5)), AHEAD(E)]))
    # both feet go out from under him, up to the sky, and he lands on his back
    slap = flr(-0.40, -0.30, (-0.8, 0.0, -0.5), (-0.3, 0.3, -0.8))
    leg = lambda x, d: [(0, 0.2, FL, x, 0), (3 + d, 0.17, 0.16, 0.24, -0.5), (6 + d, 0.17, 0.50, 0.32, -1.0), (9 + d, 0.19, 0.54, 0.18, -0.9), (14 + d, 0.20, FL + 0.01, 0.40, -0.7)]
    o["bk_back"] = ("x_slip", "Feet go out from under him: flat on his back", fall(43, M,
        [(0, *STAND), (3, -0.02, 0.42, -0.06, -0.25, 0, 0.1), (5, -0.02, 0.36, -0.08, -0.95, 0, 0.08), (7, -0.02, 0.14, -0.08, -1.40, 0, 0), (9, -0.02, 0.13, -0.08, -1.48, 0, 0), (12, -0.02, 0.09, -0.08, -1.50, 0, 0), (22, -0.02, 0.09, -0.08, -1.46, 0, 0.03), (30, -0.02, 0.09, -0.08, -1.40, 0, 0), (34, -0.02, 0.12, -0.06, -0.30, 0, 0), (37, 0, 0.24, -0.06, 0.60, 0, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (6, 0.2, 0, 0), (12, 0, 0, 0), (30, 0.1, 0, 0), (34, 0.4, 0, 0), (E, 0.15, 0, 0)], [(0, 0.05, 0, 0), (8, 0.12, 0, 0), (13, 0, 0, 0), (22, 0.06, 0.04, 0), (E, 0.05, 0, 0)],
        [*leg(-0.04, 0), (30, 0.20, FL + 0.01, 0.40, -0.7), (34, 0.18, FL, 0.16, 0), *UPR(E)], [*leg(0.04, 1), (22, 0.17, FL, 0.26, 0.0), (30, 0.17, FL, 0.26, 0), (34, 0.18, FL, 0.12, 0), (38, 0.2, 0.07, 0.06, 0), (E, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(4, HIGH), at(8, slap), at(14, slap), at(30, slap), at(34, flr(-0.26, -0.20, (-0.95, -0.1, -0.1))), at(38, DROP), at(E, READY_)], [at(0, READY_), at(4, FLAIL), at(8, slap), at(14, slap), at(30, slap), at(34, flr(-0.26, -0.20, (-0.95, -0.1, -0.1))), at(38, DROP), at(E, READY_)],
        [AHEAD(0), (6, (0, 3, 2)), (12, (0.2, 5, 0.6)), (22, (1.5, 4, 1.5)), (33, (1, 1.5, 3)), AHEAD(E)]))
    # one leg each way until there is no more of them
    sp = lambda x: [(0, 0.2, FL, x, 0), (4, 0.36, FL, 0.0, 0), (7, 0.485, FL, 0.0, 0), (30, 0.485, FL, 0.0, 0), (35, 0.33, FL, 0.0, 0), (39, 0.22, 0.06, x, 0.1), (E, 0.2, FL, x, 0)]
    fr = flr(-0.13, 0.27, (0.05, -0.1, 1))
    o["bk_split"] = ("x_slip", "The splits", fall(43, M,
        [(0, *STAND), (4, -0.03, 0.28, -0.04, 0.05, 0, 0.12), (7, -0.02, 0.115, -0.03, 0.10, 0, 0.05), (9, -0.02, 0.15, -0.03, 0.30, 0, 0), (12, -0.02, 0.115, -0.03, 0.42, 0, 0), (21, -0.02, 0.115, -0.03, 0.36, 0, 0.05), (30, -0.02, 0.115, -0.03, 0.44, 0, 0), (36, 0, 0.27, -0.06, 0.75, 0, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (6, -0.18, 0, 0), (12, 0.22, 0, 0), (21, 0.16, 0.1, 0), (30, 0.24, 0, 0), (E, 0.15, 0, 0)], C_, sp(-0.04), sp(0.04),
        [at(0, READY_), at(4, HIGH), at(7, HIGH), at(11, fr), at(30, fr), at(35, fr), at(38, DROP), at(E, READY_)], [at(0, READY_), at(4, HIGH), at(7, HIGH), at(11, fr), at(30, fr), at(35, fr), at(38, DROP), at(E, READY_)],
        [AHEAD(0), (7, (0, 1.8, 3)), (13, (1.5, 1.2, 3)), (24, (3.5, 1.3, 1.0)), (34, (0.5, 0.6, 2)), AHEAD(E)]))
    # full length on his front, one arm out after the man who has gone
    far = flr(-0.10, 0.62, (0.1, 0.1, 1), (-0.6, 0.6, 0.2), 0.10)
    push = flr(-0.24, 0.22, (0.1, -0.1, 1), (-0.6, 0.7, -0.5))
    o["bk_reach"] = ("x_slip", "Full length, reaching after him", fall(43, M,
        [(0, *STAND), (3, -0.05, 0.38, -0.04, 0.45, 0.30, 0.30), (6, -0.06, 0.20, -0.04, 1.15, 0.95, 0.10), (8, -0.06, 0.10, -0.04, 1.46, 1.15, 0), (10, -0.06, 0.12, -0.04, 1.42, 1.15, 0), (12, -0.06, 0.10, -0.04, 1.46, 1.15, 0), (30, -0.06, 0.10, -0.04, 1.45, 1.15, 0), (34, -0.04, 0.24, -0.04, 1.20, 0.8, 0), (38, 0, 0.34, -0.05, 0.70, 0.25, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (8, -0.30, 0, 0), (12, -0.22, 0, 0), (21, -0.30, 0.05, 0), (30, -0.22, 0, 0), (36, 0.1, 0, 0), (E, 0.15, 0, 0)], [(0, 0.05, 0, 0), (8, -0.16, 0, 0), (30, -0.14, 0, 0), (E, 0.05, 0, 0)],
        [(0, 0.2, FL, -0.04, 0), (4, 0.16, 0.12, -0.24, 0.9), (8, 0.13, 0.20, -0.42, 1.5), (13, 0.13, 0.055, -0.46, 1.45), (30, 0.13, 0.055, -0.46, 1.45), (34, 0.15, 0.08, -0.16, 0.9), (38, 0.2, 0.06, -0.05, 0.3), (E, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (5, 0.15, FL, -0.12, 0.8), (9, 0.14, 0.34, -0.34, 1.9), (14, 0.14, 0.055, -0.46, 1.45), (30, 0.14, 0.055, -0.46, 1.45), (33, 0.16, 0.10, -0.10, 0.6), (36, 0.19, FL, 0.06, 0), (E, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(4, WIDE), at(8, push), at(30, push), at(34, push), at(38, DROP), at(E, READY_)], [at(0, READY_), at(4, HIGH), at(8, far), at(14, far), at(18, flr(-0.10, 0.64, (0.1, 0.35, 1), (-0.6, 0.6, 0.2), 0.17)), at(23, far), at(30, flr(-0.14, 0.58, (0.1, -0.1, 1))), at(34, flr(-0.18, 0.34)), at(38, DROP), at(E, READY_)],
        [AHEAD(0), (6, (3, 0.9, 2)), (12, (4, 1.1, 1.6)), (30, (4, 1.0, 1.4)), (36, (1, 0.7, 3)), AHEAD(E)]))
    # goes for it, it isn't there: right round the wrong way, down on his hands and knees, looking everywhere
    T = -2 * np.pi
    all4 = lambda i, s, y=0.27: (i, 0, y, -0.02, 1.12, s, 0)
    paw = flr(-0.16, 0.32)
    o["bk_spin"] = ("x_slip", "Spun the wrong way, on hands and knees", fall(43, M,
        [(0, *STAND), (2, -0.02, 0.41, -0.03, 0.15, -0.6, 0.18), (4, -0.02, 0.32, -0.03, 0.55, -1.4, 0.12), all4(6, -1.95, 0.24), all4(11, -2.2), all4(21, -2.1), all4(30, -2.0), (34, 0, 0.33, -0.03, 0.85, -1.2, 0), (38, 0, 0.38, -0.05, 0.5, -0.2, 0), (E, *STAND)],
        [(0, 0.15, 0, 0), (9, 0.25, 0, 0), (17, 0.1, 0.18, 0), (26, 0.1, -0.18, 0), (32, 0.2, 0, 0), (E, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (2, 0.20, 0.09, 0.02, 0.3), (4, 0.16, 0.07, -0.08, 0.7), (7, 0.14, 0.055, -0.28, 1.45), (30, 0.14, 0.055, -0.28, 1.45), (35, 0.18, FL, 0.04, 0.2), (E, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (3, 0.16, FL, -0.04, 0.7), (7, 0.15, 0.055, -0.28, 1.45), (31, 0.15, 0.055, -0.28, 1.45), (36, 0.19, 0.10, -0.06, 0.5), (39, 0.2, FL, 0.04, 0), (E, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(3, SPUN), at(8, paw), at(30, paw), at(34, DROP), at(E, READY_)], [at(0, READY_), at(3, SPUN), at(8, paw), at(30, paw), at(34, DROP), at(E, READY_)],
        [AHEAD(0), (4, (-3, 1, 1)), (13, (0, 0.9, 2)), AHEAD(E)]))
    return o


def stumbles():
    """Half a second, never down."""
    o = {}
    n, m = 17, [0, 5, 9, 13, 16]
    o["bk_reel"] = ("x_back", "Two steps the wrong way, arms going round", fall(n, m,
        [(0, *STAND), (4, -0.05, 0.42, -0.10, -0.12, 0, 0.34), (8, -0.03, 0.42, -0.12, -0.25, 0, 0.10), (12, 0, 0.39, -0.08, 0.12, 0, 0.10), (16, *STAND)], [(0, 0.15, 0, 0), (5, -0.15, 0, 0.18), (9, -0.2, 0, 0), (16, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (2, 0.2, FL, -0.04, 0.2), (5, 0.32, 0.10, -0.06, 0), (8, 0.28, FL, -0.10, 0), (16, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (3, 0.24, 0.16, 0.12, -0.2), (6, 0.02, 0.09, 0.08, 0), (9, 0.06, FL, 0.04, 0), (12, 0.14, 0.08, 0.04, 0.1), (15, 0.2, FL, 0.04, 0), (16, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(4, HIGH), at(7, FLAIL), at(11, ("c", *OUT)), at(16, READY_)], [at(0, READY_), at(3, ("c", *OUT)), at(6, HIGH), at(10, WIDE), at(16, READY_)], [AHEAD(0), (8, (2.0, 1.1, 3)), AHEAD(16)]))
    o["bk_hop"] = ("x_back", "Hops on one leg to stay up", fall(n, m,
        [(0, *STAND), (4, -0.07, 0.45, -0.03, 0.05, 0.1, 0.42), (7, -0.05, 0.50, -0.03, 0.05, 0.1, 0.34), (10, -0.04, 0.40, -0.05, 0.30, 0, 0.22), (16, *STAND)], [(0, 0.15, 0, 0), (5, 0, 0, -0.28), (9, 0.05, 0, -0.2), (16, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (4, 0.18, FL, 0.0, 0.2), (7, 0.20, 0.11, 0.0, 0.5), (10, 0.22, FL, 0.0, 0), (16, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (4, 0.40, 0.24, 0.02, 0.2), (8, 0.40, 0.26, 0.02, 0.2), (12, 0.26, 0.09, 0.04, 0), (15, 0.2, FL, 0.04, 0), (16, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(5, WIDE), at(9, WIDE), at(16, READY_)], [at(0, READY_), at(5, HIGH), at(9, WIDE), at(16, READY_)], [AHEAD(0), (8, (2.0, 1.0, 3)), AHEAD(16)]))
    tip = flr(-0.40, 0.16, (-0.2, -0.6, 0.7), (-0.7, 0.4, -0.5), 0.035)
    o["bk_dip"] = ("x_back", "Leg goes, a hand touches the floor", fall(n, m,
        [(0, *STAND), (4, -0.12, 0.32, -0.03, 0.55, 0, 0.42), (7, -0.13, 0.27, -0.03, 0.72, 0, 0.46), (11, -0.06, 0.34, -0.05, 0.50, 0, 0.2), (16, *STAND)], [(0, 0.15, 0, 0), (7, 0.2, 0, 0.26), (16, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (3, 0.28, 0.08, 0.0, 0), (6, 0.33, FL, 0.02, 0), (11, 0.30, FL, 0.02, 0), (14, 0.23, 0.07, -0.02, 0), (16, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (6, 0.24, FL, 0.04, 0.3), (16, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(5, tip), at(8, tip), at(12, ("c", *OUT)), at(16, READY_)], [at(0, READY_), at(5, BACKUP), at(9, BACKUP), at(16, READY_)], [AHEAD(0), (7, (2.0, 0.9, 3)), AHEAD(16)]))
    return o


def posters():
    """From the air (arms up, going for it) to the floor. He faces the man who does it to him."""
    o = {}
    AIR = (0, 0.55, 0.0, -0.10, 0, 0)
    UPARM = ("c", (-0.20, 1.12, 0.10), (0.0, 0.98, 0.15), (0, -0.2, 0.95), (-0.85, -0.2, 0.1))
    star = flr(-0.36, -0.52, (-0.55, 0.0, -0.8), (-0.8, 0.3, 0.2))
    slap = flr(-0.40, -0.30, (-0.8, 0.0, -0.5), (-0.3, 0.3, -0.8))
    # (A leg that goes where his body goes: `l` long, `z` in front of him, however far he has gone over.)
    def leg(i, h, z0, b, x, l=0.44, z=0.06):
        return (i, x, max(FL, h - l * np.cos(b) - z * np.sin(b)), z0 - l * np.sin(b) + z * np.cos(b), b)

    n, m = 43, [0, 10, 18, 30, 42]
    loose = ("c", (-0.34, 1.02, 0.16), (-0.6, 0.6, 0.5), (0.2, -0.5, 0.8), (-0.6, -0.5, -0.5))
    star = flr(-0.38, -0.50, (-0.6, 0.0, -0.8), (-0.8, 0.3, 0.2))
    # thrown back: feet off the floor, lands on his shoulders, slides on and turns as he slides
    o["pf_star"] = ("x_slip", "Thrown back off his feet, lands and slides on, turning", fall(n, m,
        [(0, *AIR), (3, 0, 0.64, -0.10, -0.45, 0, 0), (6, 0, 0.52, -0.26, -1.05, 0.1, 0.05), (10, 0, 0.13, -0.42, -1.62, 0.3, 0), (12, 0, 0.17, -0.47, -1.55, 0.5, 0), (15, 0, 0.09, -0.52, -1.52, 0.85, 0), (20, 0, 0.09, -0.56, -1.52, 1.2, 0), (30, 0, 0.09, -0.56, -1.44, 1.3, 0), (34, 0, 0.15, -0.40, -0.10, 0.8, 0), (37, 0, 0.25, -0.22, 0.70, 0.3, 0), (42, *STAND)],
        [(0, -0.1, 0, 0), (5, 0.35, 0, 0), (10, -0.1, 0, 0), (15, 0, 0, 0), (30, 0.08, 0, 0), (34, 0.45, 0, 0), (42, 0.15, 0, 0)], [(0, 0, 0, 0), (5, 0.15, 0, 0), (12, 0, 0, 0), (22, 0.05, 0.05, 0), (42, 0.05, 0, 0)],
        [(0, 0.13, FL + 0.10, -0.08, 0.9), (4, 0.18, 0.36, 0.34, -0.4), (7, 0.24, 0.50, 0.38, -0.9), (11, 0.29, 0.38, 0.34, -1.2), (15, 0.30, FL + 0.03, 0.37, -0.8), (30, 0.30, FL + 0.01, 0.37, -0.8), (34, 0.2, FL, 0.20, 0), (38, 0.2, 0.08, 0.06, 0.2), (42, 0.2, FL, -0.04, 0)],
        [(0, 0.13, FL + 0.10, -0.08, 0.9), (5, 0.18, 0.30, 0.36, -0.4), (8, 0.26, 0.48, 0.38, -0.9), (12, 0.31, 0.40, 0.32, -1.2), (17, 0.31, FL + 0.03, 0.36, -0.8), (30, 0.31, FL + 0.01, 0.36, -0.8), (33, 0.2, 0.07, 0.24, 0), (36, 0.2, FL, 0.14, 0), (42, 0.2, FL, 0.04, 0)],
        *[[at(0, UPARM), at(5, loose), at(11, star), at(16, star), at(30, star), at(33, flr(-0.40, -0.14, (-0.95, -0.1, -0.1))), at(36, ("c", *OUT)), at(39, DROP), at(42, READY_)]] * 2, [(0, (0, 1.6, 2)), (10, (0, 4, -1)), (20, (1.5, 5, 0)), (33, (0, 1.5, 3)), AHEAD(42)], own=True))
    # heels over head once, and down on his front
    R = 2 * np.pi
    H_ = [(0, 0.55, 0.0, -0.10), (2, 0.66, -0.06, -0.55), (4, 0.74, -0.14, -1.35), (6, 0.74, -0.22, -2.30), (8, 0.62, -0.28, -3.25), (10, 0.40, -0.32, -4.05), (12, 0.15, -0.34, -4.62)]
    fr2 = flr(-0.30, 0.36, (-0.2, 0.0, 0.97), (-0.8, 0.4, 0.2))
    lie2 = lambda i, y=0.10, b=1.50, t=-0.5: (i, 0, y, -0.36, b - R, t, 0)
    lo = lambda x, w, d=0: [(0, 0.13, FL + 0.10, -0.08, -0.1), *[leg(i, h, 0, b + 0.12 * d, w, 0.40) for i, h, z, b in H_[1:-1]], (13 + d, w, 0.10, -0.44, 1.45 - R), (30, w, 0.055, -0.44, 1.45 - R), (34, 0.16, 0.09, -0.12, 0.9 - R), (37 + d, 0.2, 0.06, 0.0, 0.2 - R), (42, 0.2, FL, x, -R)]
    o["pf_over"] = ("x_slip", "Heels over head once, and down on his front", fall(n, [0, 12, 17, 30, 42],
        [*[(i, 0, h, z, b, -0.04 * i, 0) for i, h, z, b in H_], lie2(14, 0.15), lie2(17), lie2(24, 0.10, 1.47), lie2(30), (34, 0, 0.25, -0.30, 1.10 - R, -0.4, 0), (38, 0, 0.35, -0.14, 0.62 - R, -0.1, 0), (42, 0, 0.42, -0.05, 0.30 - R, 0, 0)],
        [(0, -0.1, 0, 0), (4, 0.35, 0, 0), (9, 0.3, 0, 0), (13, -0.2, 0, 0), (17, -0.1, 0, 0), (24, -0.16, 0.05, 0), (30, -0.1, 0, 0), (42, 0.15, 0, 0)], [(0, 0, 0, 0), (5, 0.2, 0, 0), (13, -0.05, 0, 0), (42, 0.05, 0, 0)],
        lo(-0.04, 0.17), lo(0.04, 0.20, 1), *[[at(0, UPARM), at(4, loose), at(9, loose), at(14, fr2), at(30, fr2), at(34, flr(-0.22, 0.24)), at(38, DROP), at(42, READY_)]] * 2, [(0, (0, 1.6, 2)), (15, (0.5, 0.5, 3)), (24, (-0.8, 0.5, 3)), (34, (0, 0.6, 3)), AHEAD(42)], own=True))
    # folded in half, then let go: straight down like a sack, knees up, one bounce, and over on his side
    n, m = 37, [0, 9, 17, 24, 36]
    HUG = ("c", (-0.17, 0.62, 0.34), (0.3, -0.2, 0.93), (0.6, -0.7, 0.2), (-0.85, -0.2, -0.3))
    lay = ("c", (-0.20, 0.66, 0.30), (0.1, 0.2, 0.97), (0.5, -0.8, 0.2), (-0.8, -0.4, 0))
    side = lambda i, y=0.125, rr=1.30: (i, -0.06, y, -0.12, 0.10, 0.35, rr)
    o["pf_fold"] = ("x_slip", "Folded in half and dropped like a sack: one bounce, over on his side", fall(n, m,
        [(0, *AIR), (3, 0, 0.66, -0.12, 0.75, 0, 0), (6, 0, 0.50, -0.14, 0.60, 0, 0), (9, 0, 0.12, -0.13, 0.0, 0, 0), (12, 0, 0.24, -0.13, -0.15, 0.1, 0.12), (15, -0.03, 0.12, -0.13, 0.0, 0.25, 0.65), (18, -0.06, 0.13, -0.12, 0.10, 0.35, 1.25), side(21), side(24, 0.125, 1.22), (28, -0.02, 0.17, -0.10, 0.45, 0.2, 0.30), (31, 0, 0.27, -0.06, 0.65, 0, 0), (36, *STAND)],
        [(0, -0.1, 0, 0), (3, 0.6, 0, 0), (9, 0.55, 0, 0), (12, 0.35, 0, 0), (18, 0.40, 0, 0.1), (24, 0.35, 0, 0.1), (36, 0.15, 0, 0)], [(0, 0, 0, 0), (4, 0.35, 0, 0), (12, 0.2, 0, 0), (36, 0.05, 0, 0)],
        [(0, 0.13, 0.14, 0.0, 0.6), (4, 0.12, 0.52, 0.30, 0.2), (7, 0.12, 0.40, 0.24, 0.1), (10, 0.13, 0.20, 0.20, -0.2), (13, 0.13, 0.24, 0.20, -0.2), (16, 0.02, 0.10, 0.22, 0.2), (19, -0.22, 0.06, 0.20, 0.6), (24, -0.22, 0.06, 0.20, 0.6), (28, 0.14, FL, 0.10, 0), (32, 0.2, 0.07, 0.02, 0.1), (36, 0.2, FL, -0.04, 0)],
        [(0, 0.13, 0.14, 0.0, 0.6), (4, 0.12, 0.48, 0.32, 0.2), (7, 0.12, 0.36, 0.26, 0.1), (10, 0.13, 0.17, 0.22, -0.2), (13, 0.15, 0.24, 0.20, -0.2), (16, 0.24, 0.20, 0.22, 0.0), (19, 0.30, 0.15, 0.16, 0.4), (24, 0.30, 0.15, 0.16, 0.4), (28, 0.2, FL, 0.12, 0), (36, 0.2, FL, 0.04, 0)],
        *[[at(0, UPARM), at(4, HUG), at(7, HUG), at(12, ("c", *OUT)), at(18, lay), at(24, lay), at(28, flr(-0.24, 0.10)), at(32, DROP), at(36, READY_)]] * 2, [(0, (0, 1.6, 2)), (5, (0, 0.4, 2)), (12, (0, 1.2, 2)), (20, (-1, 0.6, 2)), AHEAD(36)]))
    # turned right round and dropped on his front
    n, e = 37, 36
    fl2 = flr(-0.30, 0.42, (-0.3, 0.0, 0.95), (-0.8, 0.4, 0.2))
    bel = lambda i, y=0.10, b=1.50: (i, 0, y, -0.02, b, 2.9, 0)
    lg = lambda x, d=0: [(0, 0.13, 0.12, 0.0, 0.6), (4, 0.18, 0.30, -0.22, 0.9), (8 + d, 0.18, 0.36, -0.36, 1.9), (14 + d, 0.17, 0.055, -0.46, 1.45), (24, 0.17, 0.055, -0.46, 1.45), (28, 0.17, 0.08, -0.12, 0.8), (31 + d, 0.2, 0.05, 0.0, 0.2), (36, 0.2, FL, x, 0)]
    ab = [at(0, UPARM), at(5, loose), at(9, fl2), at(24, fl2), at(27, flr(-0.22, 0.26)), at(31, DROP), at(36, READY_)]
    o["pf_belly"] = ("x_slip", "Turned round and dropped on his front", fall(n, [0, 9, 14, 24, 36],
        [(0, *AIR), (3, 0, 0.64, -0.04, 0.15, 1.0, 0.1), (6, 0, 0.44, -0.03, 0.85, 2.1, 0.05), bel(9), bel(11, 0.16), bel(13), bel(18, 0.10, 1.47), bel(24), (28, 0, 0.26, -0.03, 1.10, 3.8, 0), (32, 0, 0.35, -0.05, 0.6, 5.6, 0), (36, *STAND[:4], 2 * np.pi, 0)], [(0, -0.1, 0, 0), (7, -0.2, 0, 0), (12, -0.1, 0, 0), (18, -0.16, 0.06, 0), (24, -0.1, 0, 0), (36, 0.15, 0, 0)], C_,
        lg(-0.04), lg(0.04, 1), ab, ab, [(0, (0, 1.6, 2)), (4, (1.5, 1, 2)), (12, (1.2, 0.5, -3)), (20, (-0.4, 0.4, -3)), (28, (0, 0.6, -2)), AHEAD(36)]))
    # sat down where he stood, legs apart, arms in his lap, head going round
    n, m = 32, [0, 6, 11, 19, 31]
    lap = ("c", (-0.20, 0.54, 0.30), (0.2, -0.4, 0.9), (0.1, 0.9, 0.3), (-0.8, 0, -0.5))
    legs = lambda x: [(0, 0.2, FL, x, 0), (3, 0.24, 0.24, 0.20, -0.4), (6, 0.30, 0.20, 0.34, -0.8), (10, 0.31, FL + 0.01, 0.37, -0.7), (19, 0.31, FL + 0.01, 0.37, -0.7), (23, 0.2, FL, 0.14, 0), (27, 0.2, 0.07, 0.04, 0.1), (31, 0.2, FL, x, 0)]
    la = [at(0, READY_), at(3, HIGH), at(6, WIDE), at(10, lap), at(19, lap), at(23, flr(-0.24, -0.08)), at(27, DROP), at(31, READY_)]
    o["pf_sat"] = ("x_slip", "Sat down where he stood, seeing stars", fall(n, m,
        [(0, *STAND), (2, 0, 0.52, -0.08, -0.20, 0, 0), (4, 0, 0.42, -0.12, -0.35, 0, 0), (7, 0, 0.11, -0.13, -0.38, 0, 0), (9, 0, 0.19, -0.12, -0.20, 0, 0), (11, 0, 0.11, -0.12, -0.12, 0, 0), (13, 0, 0.11, -0.12, -0.08, 0, 0.10), (16, 0, 0.11, -0.12, -0.05, 0, -0.10), (19, 0, 0.11, -0.12, -0.08, 0, 0), (24, 0, 0.22, -0.08, 0.55, 0, 0), (27, 0, 0.33, -0.06, 0.55, 0, 0), (31, *STAND)], [(0, 0.15, 0, 0), (6, 0.2, 0, 0), (11, 0.25, 0, 0.1), (14, 0.3, 0, -0.1), (17, 0.25, 0, 0.08), (24, 0.35, 0, 0), (31, 0.15, 0, 0)], C_,
        legs(-0.04), legs(0.04), la, la, [AHEAD(0), (6, (0, 1.4, 3)), (9, (1.8, 1.3, 2)), (12, (1.4, 0.2, 2)), (15, (-1.4, 0.2, 2)), (18, (-1.8, 1.3, 2)), (21, (0, 1.6, 2)), AHEAD(31)]))
    rl = lambda x, d=0: [(0, 0.2, FL, x, 0), (3, 0.20, 0.26, 0.22, -0.4), (7 + d, 0.17, 0.52, 0.14, -1.0), (10 + d, 0.16, 0.46, 0.06, -0.9), (15, 0.19, 0.10, 0.36, -0.6), (18, 0.2, FL, 0.28, -0.1), (22, 0.2, FL, 0.14, 0), (27, 0.2, 0.06, 0.04, 0.1), (31, 0.2, FL, x, 0)]
    ra = [at(0, READY_), at(3, HIGH), at(7, slap), at(12, slap), at(16, WIDE), at(20, flr(-0.24, -0.12)), at(27, DROP), at(31, READY_)]
    o["pf_rock"] = ("x_slip", "Down, back onto his shoulders, and rocks up again", fall(n, [0, 6, 16, 19, 31],
        [(0, *STAND), (2, 0, 0.50, -0.08, -0.30, 0, 0), (4, 0, 0.40, -0.10, -0.75, 0, 0), (7, 0, 0.12, -0.10, -1.35, 0, 0), (10, 0, 0.13, -0.08, -1.75, 0, 0), (12, 0, 0.11, -0.06, -1.50, 0, 0), (16, 0, 0.11, -0.08, -0.45, 0, 0), (19, 0, 0.11, -0.08, -0.20, 0, 0), (24, 0, 0.22, -0.08, 0.55, 0, 0), (27, 0, 0.33, -0.06, 0.55, 0, 0), (31, *STAND)], [(0, 0.15, 0, 0), (9, 0.4, 0, 0), (16, 0.35, 0, 0), (24, 0.35, 0, 0), (31, 0.15, 0, 0)], C_,
        rl(-0.04), rl(0.04, 1), ra, ra, [AHEAD(0), (9, (0, 3, 1.5)), (17, (0, 1.2, 3)), AHEAD(31)]))
    # twirled like a top
    n, m = 22, [0, 6, 11, 14, 21]
    T = -2 * np.pi
    o["pf_top"] = ("x_back", "Twirled right round like a top", fall(n, m,
        [(0, *STAND), (3, -0.02, 0.46, -0.03, 0.0, -1.1, 0.14), (7, -0.02, 0.47, -0.03, -0.05, -3.1, 0.12), (11, -0.02, 0.44, -0.04, 0.05, -5.0, 0.16), (15, 0, 0.36, -0.06, 0.35, T + 0.2, 0.1), (18, 0, 0.38, -0.05, 0.35, T, 0), (21, *STAND[:4], T, 0)], [(0, 0.15, 0, 0), (7, -0.05, -0.2, 0), (15, 0.2, 0.1, 0), (21, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (3, 0.10, FL, 0.0, 0.5), (12, 0.10, FL, 0.0, 0.5), (15, 0.24, FL, -0.04, 0), (21, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (3, 0.16, 0.20, -0.06, 0.6), (11, 0.16, 0.20, -0.06, 0.6), (15, 0.26, FL, 0.06, 0), (21, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(3, SPUN), at(11, SPUN), at(15, ("c", *OUT)), at(21, READY_)], [at(0, READY_), at(3, SPUN), at(11, SPUN), at(15, ("c", *OUT)), at(21, READY_)], [AHEAD(0), (10, (-1, 1, 3)), AHEAD(21)]))
    T = -2 * np.pi
    o["pf_knee"] = ("x_back", "Spun off him onto one knee, a hand down", fall(n, m,
        [(0, *STAND), (3, -0.03, 0.42, -0.03, 0.05, -1.5, 0.22), (6, -0.04, 0.34, -0.02, 0.25, -3.2, 0.18), (10, -0.04, 0.245, -0.02, 0.55, T + 0.9, 0.12), (14, -0.04, 0.245, -0.02, 0.48, T + 0.2, 0.08), (18, 0, 0.36, -0.05, 0.45, T, 0), (21, *STAND[:4], T, 0)], [(0, 0.15, 0, 0), (9, 0.25, 0, 0.1), (21, 0.15, 0, 0)], C_,
        [(0, 0.2, FL, -0.04, 0), (3, 0.14, FL, 0, 0.5), (7, 0.15, 0.07, -0.22, 1.3), (14, 0.15, 0.07, -0.24, 1.3), (18, 0.19, 0.07, -0.08, 0.5), (21, 0.2, FL, -0.04, 0)], [(0, 0.2, FL, 0.04, 0), (3, 0.22, 0.14, 0, 0.3), (7, 0.20, FL, 0.17, 0), (14, 0.20, FL, 0.17, 0), (18, 0.2, 0.06, 0.08, 0), (21, 0.2, FL, 0.04, 0)],
        [at(0, READY_), at(3, SPUN), at(6, SPUN), at(10, flr(-0.30, 0.18)), at(14, flr(-0.30, 0.18)), at(18, DROP), at(21, READY_)], [at(0, READY_), at(3, SPUN), at(6, SPUN), at(10, HIGH), at(14, WIDE), at(21, READY_)], [AHEAD(0), (10, (1, 1, 3)), AHEAD(21)]))
    return o


def make():
    o = {}
    arcade_moves.Arc = Fallen
    for tag, part in (("break", breaks()), ("stumble", stumbles()), ("poster", posters())):
        for k, (like, says, m) in part.items():
            o[k] = dict(m, like=like, name=says, tags=[tag])
    return o


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    pack.write("nba-falls", make())
