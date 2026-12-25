"""Arcade: hits by three and four men, and the pancake. Made like tackle.py's, with arcade.py's harder physics. Also the beat
in which a big hit hangs: the frames round the contact are played slower, for both men alike (`stop`)."""
import tackle
from tackle import OFF, PI2, carrier, fight, into, tackler
from phys import *

ALL = {}


def move(f):
    ALL[f.__name__] = f
    return f


N = 54
GROUNDED = [(0, 0.3), (12, 0.1), (32, 0.03), (40, 0.006)]


# one low in front, one high from each side: a pile
@move
def tkGang2():
    a = into(carrier(N, 1.6), ("curl", [(0, 0), (6, 0), (16, 1)]))
    b = into(tackler(N, 2.1, (0.06, 0.47), PI2, 0.72, 0.40), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    c = into(tackler(N, 2.5, (-0.46, 0.0), PI2 * 0.46, 0.38, 0.46, up=0.04), ("wrap", [(0, 0), (6, 0), (11, 1)]))
    d = into(tackler(N, 2.8, (0.60, -0.16), -PI2 * 0.40, 0.30, 0.48, up=0.05), ("wrap", [(0, 0), (8, 0), (14, 1)]))
    return fight([a, b, c, d], [OFF(2, 1), OFF(3, 1), OFF(4), OFF(7)], [[(0, 0.2), (8, 0.06), (32, 0.03), (40, 0.006)]] + [GROUNDED] * 3,
                 grips=[(1, "handp", 0, "hips", 0.12, 3, 36), (1, "handn", 0, "hips", 0.12, 3, 36), (2, "handp", 0, "chest", 0.13, 5, 34), (2, "handn", 0, "chest", 0.13, 5, 34), (3, "handp", 0, "chest", 0.15, 9, 32), (3, "handn", 0, "chest", 0.15, 9, 32)],
                 shoves=[(1, 2, 12, (0, 0.5, -8), None), (2, 5, 13, (7, -2, -2), None), (3, 8, 17, (-7, -3, -1), None)], size=[1, 1.15, 1.05, 1.0])


# caught round the waist from behind and folded forward by a second man high from the side
@move
def tkGang3():
    a = into(carrier(N, 2.2), ("long", [(0, 0), (7, 0), (17, 1)]))
    b = into(tackler(N, 2.7, (0.03, -0.35), 0.0, 0.45, 0.45, "waist"), ("waist", [(0, 0), (4, 0), (9, 1)]))
    c = into(tackler(N, 2.5, (-0.45, 0.10), PI2 * 0.52, 0.30, 0.48, up=0.05), ("wrap", [(0, 0), (6, 0), (12, 1)]))
    return fight([a, b, c], [OFF(4), OFF(3), OFF(5)], [[(0, 0.2), (10, 0.07), (32, 0.03), (40, 0.006)]] + [GROUNDED] * 2,
                 grips=[(1, "handp", 0, "hips", 0.125, 2, 34), (1, "handn", 0, "hips", 0.125, 2, 34), (2, "handp", 0, "chest", 0.14, 6, 32), (2, "handn", 0, "chest", 0.14, 6, 32)],
                 shoves=[(1, 3, 12, (0, -4, 3), None), (2, 6, 14, (6, -5, 1), None)], size=[1, 1.1, 1.05])


# hit so square and so hard from the side that he turns over in the air
@move
def tkFlip():
    a = into(carrier(N, 2.6), ("split", [(0, 0), (3, 0), (8, 1), (18, 1), (26, 0.3)]), ("sit", [(0, 0), (14, 0), (24, 0.7)]))
    b = into(tackler(N, 3.0, (0.36, 0.05), -PI2 * 0.5, 0.95, 0.30, "low"), ("low", [(0, 0), (3, 0), (8, 1)]))
    return fight([a, b], [OFF(2, 1), OFF(3, 1)], [[(0, 0.25), (8, 0.12), (24, 0.05), (36, 0.006)], GROUNDED],
                 shoves=[(0, 2, 6, (-13, 11, 0), ["footp", "footn", "shinp", "shinn", "thighp", "thighn"]), (0, 2, 6, (9, 4, 3), ["chest", "neck", "top", "armp", "armn"])], size=[1, 1.25])


# laid out for the line, ball reaching: a yard off the grass and no more
@move
def dive1():
    a = into(tackle.leap(38, 2.2, "long"), ("long", [(0, 0), (1, 0), (7, 1)]))
    a.arm("n", [(0, (-0.128, 0.735, 0.15)), (5, (-0.128, 0.735, 0.15)), (11, (-0.10, 1.02, 0.26))], [(0, (0.1, 0.9, 0.4))], [(0, (0.3, -0.5, 0.8))], [(0, (-0.7, -0.2, -0.5))], [(0, 0), (4, 0), (9, 1), (37, 1)])
    return fight([a], [OFF(2, 1)], [[(0, 0.4), (18, 0.25), (28, 0.06), (36, 0.02)]], shoves=[(0, 2, 6, (0, 13, 3), None), (0, 2, 6, (0, -5, 10), ["chest", "neck", "top", "armp", "armn"])])


# up and over the pile: knees tucked, over, and down on his shoulder. Half a second in the air
@move
def dive2():
    a = into(tackle.leap(40, 1.9, "split"), ("split", [(0, 0), (1, 0), (6, 1), (13, 1), (20, 0.2)]), ("long", [(0, 0), (11, 0), (19, 0.8)]))
    return fight([a], [OFF(2, 1)], [[(0, 0.4), (18, 0.25), (28, 0.05), (38, 0.02)]], shoves=[(0, 2, 6, (0, 17, 2), None), (0, 3, 7, (0, -4, 7), ["chest", "neck", "top", "armp", "armn"])])


# the pancake: the blocker (first) runs his man over backwards and lands on him
@move
def pnCake():
    n = 50
    a = into(tackler(n, 1.7, (0.0, 0.0), 0.0, 0.62, 0.42), ("wrap", [(0, 0), (8, 0), (16, 0.7)]))
    b = into(tackler(n, 0.1, (-0.03, 0.47), PI2, 0.30, 0.43), ("sit", [(0, 0), (3, 0), (9, 1)]))
    b.v[:] = -b.v * 9
    b.P = np.array([-0.03, 0.47]) + np.outer(np.arange(n) / 30.0, [0, 0.9])
    return fight([a, b], [OFF(6), OFF(2)], [GROUNDED, [(0, 0.3), (10, 0.09), (32, 0.03), (40, 0.006)]],
                 grips=[(0, "handp", 1, "chest", 0.13, 1, 22), (0, "handn", 1, "chest", 0.13, 1, 22)], shoves=[(1, 1, 6, (0, 3, 15), ["chest", "neck", "top", "armp", "armn", "hips"]), (0, 6, 14, (0, -3, 7), None)], size=[1.35, 1.1])


# how long the contact hangs (frames, extra), and round which frame
STOP = dict(tkFront2=(4, 4), tkSide3=(4, 4), sack1=(3, 4), tkFlip=(3, 4), tkFront1=(3, 2), tkFront3=(4, 2), tkGang1=(4, 2), tkGang2=(4, 3), tkSide1=(4, 2), pnCake=(4, 2), tkBack1=(5, 1), tkSwing=(5, 1))


def stop(name, men):
    if name not in STOP:
        return men
    at_, more = STOP[name]
    n = len(men[0]["q"])
    # one frame of the hit takes 1 + more; time slides into it and out of it
    slow = 1 / (1 + more * np.exp(-(((np.arange(4 * n) / 4) - at_) ** 2) / 1.2))
    t, i = [0.0], 0.0
    while t[-1] < n - 1:
        t.append(t[-1] + float(np.interp(t[-1], np.arange(4 * n) / 4, slow)))
    t = np.array(t[:-1] + [n - 1])
    out = []
    for m in men:
        a = np.minimum(np.floor(t).astype(int), n - 2)
        u = t - a
        o = dict(m)
        o["q"] = np.stack([slerp(m["q"][a, b], m["q"][a + 1, b], u) for b in range(NB)], 1)
        for k in ("h", "path"):
            o[k] = m[k][a] * (1 - u)[:, None] + m[k][a + 1] * u[:, None]
        o["c"] = m["c"][np.round(t).astype(int)]
        out.append(o)
    return out
