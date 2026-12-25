"""Pack nfl-tackles: hits beyond the core ones (tackle.py, atackle.py), and what arcade football's rules ask for by name
(docs/arcade-gameplay-football.md): a tackler who comes low or square shows it, a missed one is plainly beaten and stays down,
the big hit and the hurdle that goes wrong. In a hit the runner is the first man, the tackler the second."""
from act import *
from atackle import GROUNDED, PI2, carrier, fight, into, tackler
from tackle import OFF

MOVES = {}
RUNNING = dict(t=(0.55, 0, 0), b=(0.15, 0, 0), l=(0.25, 0.70, 0.24), r=(0.25, 0.70, 0.24), eye=(0, 0.7, 4))
FLAT = dict(p=(0.12, 0.06, -0.48, 1.40, 0.1), n=(0.12, 0.06, -0.48, 1.40, 0.1))


def one(like, name, **kind):
    """hit = two men, made by phys.py. ground = he ends up lying where the game says he is, so his way there is part of the move."""
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def laid(m):
    o = m.out()
    o["h"] = o["h"] + np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1)
    o["path"] = o["path"] * 0
    return o


# ── he missed ───────────────────────────────────────────────────────────────
@one("miss1", "Whiff: dives at legs that aren't there", ground=True)
def tkWhLow():
    return laid(act(38, [(0, dict(RUNNING, h=(0, 0.41, 0), t=(0.80, 0, 0), l=(0.21, 0.84, 0.24), r=(0.21, 0.84, 0.24), p=(0.12, ANK, 0.12, 0, 0.1), n=(0.12, 0.13, -0.32, 0.9, 0.1))), (4, dict(e="io", h=(0, 0.35, 0.03), t=(1.12, 0, 0), l=(0.17, 0.97, 0.21), r=(0.17, 0.97, 0.21), p=(0.12, ANK, -0.269, 0.6, 0.1), n=(0.12, 0.17, -0.36, 1.2, 0.1), eye=(0, 0.25, 3))),
                         (8, dict(e="io", h=(0, 0.27, 0), t=(1.44, 0, 0), b=(-0.06, 0, 0), p=(0.12, 0.20, -0.46, 1.3, 0.1), n=(0.12, 0.24, -0.45, 1.3, 0.1))), (12, dict(FLAT, e="inn", h=(0, 0.105, 0), t=(1.53, 0, 0), p=(0.12, 0.13, -0.47, 1.4, 0.1), n=(0.12, 0.16, -0.46, 1.4, 0.1))),
                         (16, dict(FLAT, e="io", h=(0, 0.10, 0), t=(1.50, 0, 0), b=(0, 0, 0), l=(0.24, 0.95, 0.06), r=(0.24, 0.95, 0.06))), (23, dict(e="io", b=(-0.16, 0, 0.12), eye=(1.2, 0.5, 3))), (33, dict(e="io", b=(-0.04, 0, 0), eye=(0, 0.1, 3))), (37, dict(e="io"))],
                    vel=([(0, 3.0), (8, 2.6), (13, 0.8), (18, 0), (37, 0)], 0.0), tight=1.15))


@one("miss3", "Whiff: a big shoulder at nothing, and he sits down", ground=True)
def tkWhSquare():
    back = lambda a, b: ((0.28, 0.045, -0.26), (0.3, 0, -0.9), (0, -1, 0), (0.7, 0.5, -0.5), a, b)
    return laid(act(38, [(0, dict(RUNNING, h=(0, 0.45, 0), t=(0.55, -0.06, -0.20), b=(0.15, 0, -0.15), p=(0.15, ANK, 0.10, 0, 0.2), n=(0.14, 0.12, -0.28, 0.8, 0.2))), (4, dict(e="io", h=(0, 0.42, 0.06), t=(0.60, -0.14, -0.55), b=(0.20, 0, -0.45), l=(0.12, 0.72, 0.33), r=(0.34, 0.72, 0.14), p=(0.15, ANK, -0.243, 0.4, 0.2), n=(0.17, 0.16, 0.12, 0, 0.2), eye=(0, 0.6, 3))),
                         (9, dict(e="io", h=(0, 0.31, -0.04), t=(-0.14, -0.20, -0.42), b=(0.10, 0, -0.2), l=(0.40, 0.82, 0.14), r=(0.44, 0.84, 0.08), p=(0.17, 0.17, 0.30, 0, 0.3), n=(0.16, 0.14, 0.38, 0, 0.3))), (13, dict(e="inn", h=(0, 0.105, -0.02), t=(-0.56, 0, 0), b=(0.30, 0, 0), p=(0.18, ANK, 0.38, 0, 0.35), n=(0.18, ANK, 0.36, 0, 0.35), L=back(13, 39), R=back(13, 39), eye=(0, 0.7, 3))),
                         (17, dict(e="io", h=(0, 0.105, 0), t=(-0.46, 0, 0))), (25, dict(e="io", b=(0.30, 0, 0.35), eye=(3, 0.7, 0.6))), (33, dict(e="io", b=(0.36, 0, 0), eye=(0, 0.4, 3))), (37, dict(e="io"))],
                    vel=([(0, 2.8), (6, 2.1), (12, 0.6), (17, 0), (37, 0)], 0.0), tight=1.1))


@one("miss2", "Whiff: an arm across him, and down on all fours", ground=True)
def tkWhSide():
    kn = dict(p=(0.13, 0.065, -0.27, 1.30, 0.1), n=(0.13, 0.065, -0.30, 1.30, 0.1))
    dn = lambda x, z, a, b: ((x, 0.045, z), (0, 0, 1), (0, -1, 0), (0.7, 0.4, -0.5), a, b)
    return laid(act(36, [(0, dict(RUNNING, h=(0, 0.45, 0), t=(0.55, 0, 0.15), l=(0.33, 0.80, 0.24), p=(0.13, ANK, 0.12, 0, 0.1), n=(0.13, 0.12, -0.30, 0.9, 0.1))), (6, dict(e="io", h=(0, 0.38, 0.05), t=(0.86, -0.08, -0.30), b=(0.2, 0, -0.18), l=(0.14, 0.84, 0.35), r=(0.32, 0.66, 0.14), p=(0.13, ANK, -0.385, 0.7, 0.1), n=(0.14, 0.12, 0.06, 0, 0.1), eye=(-1, 0.6, 3))),
                         (10, dict(kn, e="io", h=(0, 0.30, 0), t=(1.05, -0.05, -0.2), b=(0.05, 0, 0), l=(0.24, 0.82, 0.34), r=(0.24, 0.82, 0.32), eye=(0, 0.4, 3))), (14, dict(kn, e="inn", h=(0, 0.255, 0), t=(1.18, 0, 0), b=(0.10, 0, 0), L=dn(0.22, 0.33, 14, 37), R=dn(0.22, 0.36, 13, 37))),
                         (19, dict(e="io", b=(0.24, 0, 0), eye=(0, 0.05, 1.2))), (28, dict(e="io", b=(0.02, 0, 0.1), eye=(1, 0.6, 3))), (35, dict(e="io", b=(0.14, 0, 0), eye=(0, 0.3, 3)))],
                    vel=([(0, 2.9), (6, 2.2), (12, 0.7), (16, 0), (35, 0)], 0.0), tight=1.1))


@one("miss4", "Flies past the passer, both arms out, and stumbles on")
def tkWhQb():
    return act(34, [(0, dict(RUNNING, h=(0, 0.45, 0), t=(0.40, 0, 0.2))), (4, dict(e="hit", h=(0, 0.47, 0.04), t=(0.42, -0.22, 0.40), b=(0.05, -0.10, 0.30), l=(0.34, 0.92, 0.30), r=(0.18, 0.88, 0.38), eye=(3, 0.9, 2))), (9, dict(e="io", h=(0, 0.42, 0.04), t=(0.78, -0.16, 0.10), b=(0.18, 0, 0), l=(0.34, 0.80, 0.24), r=(0.30, 0.74, 0.26), eye=(1, 0.5, 3))),
                    (15, dict(e="io", h=(0, 0.37, 0.03), t=(0.98, 0.10, -0.15), l=(0.32, 0.62, 0.24), r=(0.32, 0.62, 0.24), eye=(0, 0.4, 3))), (23, dict(e="io", h=(0, 0.41, 0), t=(0.60, 0, 0.1), b=(0.1, 0, 0), eye=(2, 0.8, 2))), (33, dict(RUNNING, e="io", h=(0, 0.46, 0), t=(0.36, 0, 0)))],
               vel=([(0, 3.0), (6, 2.9), (16, 2.2), (26, 1.2), (33, 1.0)], 0.0), plan=[("p", -1, 4, 0.10, 0.0), ("n", 6.5, 11, 0.13, 0.04), ("p", 13, 18, 0.13, 0.06), ("n", 20, 26, 0.12, 0.05), ("p", 28, 34, 0.10, 0.04)], tight=1.1).out()


# ── what he shows before he gets there ──────────────────────────────────────
@one("stLb3", "Ready to wrap: feet wide, arms open")
def tkReady():
    chop = lambda f, x: [(f + i, dict(e="io", **{x: (0.27, ANK + (0.055 if i == 2 else 0), 0.02, 0, 0.35)})) for i in (0, 2, 4)]
    keys = {0: dict(h=(0, 0.45, 0), t=(0.36, 0, 0), b=(0.1, 0, 0), p=(0.27, ANK, 0.02, 0, 0.35), n=(0.27, ANK, 0.02, 0, 0.35), l=(0.28, 0.68, 0.20), r=(0.28, 0.68, 0.20), lf=(0.35, 0.35, 0.85), rf=(0.35, 0.35, 0.85), lp=(-0.75, 0.1, 0.65), rp=(-0.75, 0.1, 0.65), le=(0.8, -0.5, -0.1), re=(0.8, -0.5, -0.1), eye=(0, 0.8, 4)),
            5: dict(e="hit", h=(0, 0.385, 0.02), t=(0.46, 0, 0), l=(0.37, 0.72, 0.25), r=(0.37, 0.72, 0.25)), 12: dict(e="io", h=(0.02, 0.395, 0.02), t=(0.44, 0.05, 0)), 19: dict(e="io", h=(-0.02, 0.385, 0.02), t=(0.46, -0.05, 0)), 25: dict(e="io", h=(0, 0.42, 0), t=(0.38, 0, 0), l=(0.31, 0.68, 0.22), r=(0.31, 0.68, 0.22))}
    for f, p in chop(6, "p") + chop(13, "n"):
        keys[f] = {**p, **keys.get(f, {})}
    return act(26, sorted(keys.items()), tight=1.1).out()


@one("stLb1", "The tell: dropping his pads, coming in low")
def tkLow():
    return act(24, [(0, dict(RUNNING, h=(0, 0.45, 0), t=(0.45, 0, 0))), (4, dict(e="hit", h=(0, 0.355, 0.03), t=(0.98, 0, 0), b=(0.16, 0, 0), l=(0.27, 0.66, 0.30), r=(0.27, 0.66, 0.30), eye=(0, 0.4, 3))), (12, dict(e="io", h=(0, 0.345, 0.04), t=(1.04, 0.05, 0))), (18, dict(e="io", h=(0, 0.355, 0.03), t=(1.00, -0.05, 0))), (23, dict(e="io"))],
               vel=([(0, 2.6), (23, 2.5)], 0.0), plan=[("n", -1, 3.5, 0.10, 0.0), ("p", 6, 10.5, 0.12, 0.02), ("n", 13, 17.5, 0.12, 0.02), ("p", 20, 24.5, 0.12, 0.02)], tight=1.2).out()


@one("stSafety", "The tell: stands up square, arms wide")
def tkSquare():
    w = dict(lf=(0.6, 0.3, 0.6), rf=(0.6, 0.3, 0.6), lp=(-0.5, 0.1, 0.8), rp=(-0.5, 0.1, 0.8), le=(0.8, -0.5, -0.2), re=(0.8, -0.5, -0.2))
    return act(24, [(0, dict(RUNNING, h=(0, 0.46, 0), t=(0.36, 0, 0))), (4, dict(w, e="hit", h=(0, 0.465, -0.02), t=(0.04, 0, 0), b=(0.02, 0, 0), l=(0.42, 0.74, 0.17), r=(0.42, 0.74, 0.17), eye=(0, 0.9, 4))), (12, dict(e="io", h=(0.03, 0.455, -0.02), t=(0.08, 0.08, 0))), (18, dict(e="io", h=(-0.03, 0.455, -0.02), t=(0.08, -0.08, 0))), (23, dict(e="io", h=(0, 0.455, 0), t=(0.12, 0, 0)))],
               vel=([(0, 1.9), (6, 0.8), (23, 0.8)], 0.0), plan=[("n", -1, 3, 0.2, 0.0), ("p", 4.5, 9.5, 0.22, 0.0), ("n", 8, 14, 0.22, 0.0), ("p", 13, 19, 0.22, 0.0), ("n", 18, 25, 0.22, 0.0)], tight=1.2).out()


# ── hits ────────────────────────────────────────────────────────────────────
@one("tkFront2", "The big hit: through his chest, feet off the grass, flat on his back", hit=True)
def tkHit():
    a = into(carrier(52, 2.0), ("sit", [(0, 0), (1, 0), (7, 1), (26, 0.8)]))
    b = into(tackler(52, 3.0, (-0.10, 0.52), PI2, 0.55, 0.43, wide=0.2), ("long", [(0, 0), (5, 0), (16, 0.6)]))
    return fight([a, b], [OFF(1, 1), OFF(3, 1)], [[(0, 0.22), (6, 0.10), (26, 0.05), (38, 0.006)], GROUNDED],
                 shoves=[(0, 2, 5, (0, 13, -34), ["chest", "neck", "armp", "armn", "hips"]), (0, 2, 5, (0, 12, -12), ["thighp", "thighn", "shinp", "shinn"]), (1, 2, 6, (0, 2, -6), None)], size=[1, 1.35])


@one("tkSide2", "The big hit from the side: carried off his feet", hit=True)
def tkHitSide():
    a = into(carrier(52, 2.2), ("curl", [(0, 0), (2, 0), (9, 1), (28, 0.7)]))
    b = into(tackler(52, 3.1, (0.50, -0.02), -PI2 * 0.5, 0.50, 0.44, wide=0.2), ("wrap", [(0, 0), (4, 0), (10, 1)]))
    return fight([a, b], [OFF(1, 1), OFF(3, 1)], [[(0, 0.22), (6, 0.10), (26, 0.05), (38, 0.006)], GROUNDED], grips=[(1, "handp", 0, "chest", 0.14, 4, 28), (1, "handn", 0, "chest", 0.14, 4, 28)],
                 shoves=[(0, 2, 5, (-26, 10, 2), None), (1, 2, 6, (-6, 3, 0), None)], size=[1, 1.35])


@one("tkSide3", "The hurdle that goes wrong: stood up under and turned right over", hit=True)
def tkFlipOver():
    a = into(carrier(54, 2.4), ("split", [(0, 0.7), (4, 1), (16, 1), (26, 0.3)]), ("sit", [(0, 0), (12, 0), (22, 0.7)]))
    a.h[:, 1] += 0.20
    b = into(tackler(54, 1.6, (0.02, 0.44), PI2, 0.80, 0.36, "waist"), ("wrap", [(0, 0), (4, 0), (12, 0.6)]))
    return fight([a, b], [OFF(1, 1), OFF(7, 3)], [[(0, 0.25), (8, 0.14), (26, 0.05), (38, 0.006)], [(0, 0.4), (14, 0.2), (32, 0.04), (42, 0.006)]],
                 shoves=[(0, 1, 6, (0, 15, 5), ["footp", "footn", "shinp", "shinn", "thighp", "thighn"]), (0, 1, 6, (0, -2, 7), ["chest", "neck", "top", "armp", "armn"])], size=[1, 1.3])


@one("tkGang1", "Caught from behind, finished from the side", hit=True)
def tkGang3():
    n = 54
    a = into(carrier(n, 2.2), ("long", [(0, 0), (7, 0), (17, 1)]))
    b = into(tackler(n, 2.7, (0.03, -0.35), 0.0, 0.45, 0.45, "waist"), ("waist", [(0, 0), (4, 0), (9, 1)]))
    # (The second one comes in tall, arms up and well off his own knees.)
    c = into(tackler(n, 2.4, (-0.46, 0.10), PI2 * 0.52, 0.20, 0.49, up=0.10), ("wrap", [(0, 0), (6, 0), (10, 0.5)]), ("long", [(0, 0), (9, 0), (17, 1)]))
    # (He goes down stretched out over the two of them, arms on in front of him.)
    for sd, x in (("p", 1), ("n", -1)):
        c.arm(sd, [(0, (x * 0.20, 0.92, 0.26))], [(0, (0, 0.6, 0.8))], [(0, (-x * 0.3, -0.7, 0.6))], [(0, (x * 0.8, -0.4, -0.4))], [(0, 0), (10, 0), (18, 1), (n - 1, 1)])
    return fight([a, b, c], [OFF(4), OFF(3), OFF(6)], [[(0, 0.2), (10, 0.07), (32, 0.03), (40, 0.006)], GROUNDED, [(0, 0.3), (12, 0.2), (26, 0.12), (38, 0.02), (46, 0.006)]],
                 grips=[(1, "handp", 0, "hips", 0.125, 2, 53), (1, "handn", 0, "hips", 0.125, 2, 53), (2, "handp", 0, "chest", 0.14, 7, 16), (2, "handn", 0, "chest", 0.14, 7, 16)],
                 shoves=[(1, 3, 12, (0, -4, 3), None), (2, 7, 14, (5, -4, 1), None)], size=[1, 1.1, 1.05])


# ── more ways down ──────────────────────────────────────────────────────────
def backed(n, v):
    """A runner stopped and walked back: his speed comes as keys and may go below nothing."""
    m = Man(n, v)
    m.steps([("n", -3, 3)], every=8)
    m.trunk([(0, 0.52), (6, 0.50), (n - 1, 0.50)], [(0, 0.2), (6, 0.02), (n - 1, 0.0)], back=0.14).legs().tuck().pump()
    return m.look()


@one("tkFront4", "Driven back three steps with the legs going, and dumped", hit=True)
def tkDrive():
    n = 58
    a = into(backed(n, [(0, 1.5), (4, 0.1), (8, -1.3), (16, -1.7), (n - 1, -1.7)]), ("sit", [(0, 0), (14, 0), (22, 0.9)]))
    b = into(tackler(n, 1.45, (0.07, 0.44), PI2, 0.42, 0.45, up=0.06), ("wrap", [(0, 0), (17, 0), (24, 0.8)]))
    return fight([a, b], [OFF(14, 3), OFF(15, 3)], [[(0, 0.3), (16, 0.14), (32, 0.04), (44, 0.006)], [(0, 0.35), (18, 0.16), (34, 0.03), (44, 0.006)]],
                 grips=[(1, "handp", 0, "hips", 0.125, 3, 38), (1, "handn", 0, "hips", 0.125, 3, 38)], shoves=[(0, 14, 20, (0, 1, -11), ["chest", "neck", "armp", "armn"]), (1, 14, 22, (0, -1, -6), None)], size=[1, 1.25])


@one("tkFront3", "Tripped by one hand: stumbles on and goes down full length", hit=True)
def tkTrip():
    a = into(carrier(52, 2.6), ("long", [(0, 0), (7, 0), (16, 1)]))
    b = into(tackler(52, 1.5, (0.24, 0.46), PI2 * 0.94, 1.0, 0.28, "low", wide=0.2), ("long", [(0, 0), (3, 0), (9, 0.9)]))
    return fight([a, b], [OFF(5, 3), OFF(1, 2)], [[(0, 0.25), (14, 0.12), (30, 0.04), (38, 0.006)], GROUNDED],
                 grips=[(1, "handn", 0, "footp", 0.07, 3, 7)], shoves=[(0, 5, 11, (-1, -1, 7), ["chest", "neck", "top"])], size=[1, 1.0])


@one("tkBack3", "Hauled down backwards from behind, on to the man who has him", hit=True)
def tkHaul():
    a = into(carrier(54, 1.9), ("sit", [(0, 0), (4, 0), (13, 1)]))
    b = into(tackler(54, 2.3, (0.12, -0.32), -0.15, 0.20, 0.49, "waist"), ("waist", [(0, 0), (4, 0), (9, 0.6)]), ("sit", [(0, 0), (9, 0), (18, 0.6)]))
    return fight([a, b], [OFF(3, 2), OFF(4, 3)], [[(0, 0.22), (10, 0.09), (30, 0.04), (40, 0.006)], GROUNDED],
                 grips=[(1, "handp", 0, "chest", 0.135, 2, 34), (1, "handn", 0, "chest", 0.135, 2, 34)], shoves=[(1, 4, 14, (5, -1, -12), None), (0, 4, 11, (3, 1, -9), ["chest", "neck", "armp", "armn"])], size=[1, 1.2])


@one("tkSwing", "Picked up from the side and thrown down", hit=True)
def tkToss():
    a = into(carrier(54, 1.8), ("split", [(0, 0), (4, 0), (12, 0.7), (26, 0.2)]), ("curl", [(0, 0), (16, 0), (26, 0.7)]))
    b = into(tackler(54, 1.6, (0.31, 0.04), -PI2 * 0.52, 0.42, 0.43, "waist"), ("wrap", [(0, 0), (4, 0), (10, 0.6)]))
    return fight([a, b], [OFF(2, 2), [(0, 1), (10, 0.7), (16, 0.2), (20, 0), (53, 0)]], [[(0, 0.22), (10, 0.12), (28, 0.05), (40, 0.006)], [(0, 0.4), (16, 0.2), (34, 0.04), (44, 0.006)]],
                 grips=[(1, "handp", 0, "hips", 0.13, 2, 13), (1, "handn", 0, "hips", 0.13, 2, 13)], shoves=[(0, 2, 8, (-3, 13, 0), None), (0, 9, 14, (-15, -4, 0), None), (0, 9, 14, (9, 0, 0), ["footp", "footn", "shinp", "shinn"])], size=[1, 1.4])


@one("tkFront2", "Sacked from in front: lifted and driven on to his back", hit=True)
def sack2():
    a = into(carrier(54, 0.2), ("sit", [(0, 0), (2, 0), (10, 1)]))
    b = into(tackler(54, 2.7, (0.05, 0.47), PI2, 0.58, 0.42, "waist"), ("wrap", [(0, 0), (4, 0), (10, 0.9)]))
    return fight([a, b], [OFF(1, 1), OFF(2, 2)], [[(0, 0.22), (10, 0.10), (28, 0.04), (40, 0.006)], GROUNDED],
                 grips=[(1, "handp", 0, "hips", 0.125, 2, 36), (1, "handn", 0, "hips", 0.125, 2, 36)], shoves=[(0, 2, 8, (0, 10, -14), None), (1, 2, 9, (0, 3, -7), None), (0, 9, 15, (0, -5, -6), ["chest", "neck", "armp", "armn"])], size=[1, 1.4])


@one("tkSwing", "Sacked from the side: caught high and slung round", hit=True)
def sack3():
    a = into(carrier(54, 0.3), ("long", [(0, 0), (5, 0), (14, 0.9)]))
    b = into(tackler(54, 2.5, (0.36, -0.10), -PI2 * 0.42, 0.28, 0.48, "wrap"), ("wrap", [(0, 0), (4, 0), (10, 1)]))
    return fight([a, b], [OFF(2, 2), OFF(3, 2)], [[(0, 0.22), (10, 0.08), (30, 0.03), (40, 0.006)], GROUNDED],
                 grips=[(1, "handp", 0, "chest", 0.135, 2, 32), (1, "handn", 0, "chest", 0.135, 2, 32)], shoves=[(1, 3, 13, (-5, 0, 6), None), (1, 10, 18, (-2, -3, 0), None)], size=[1, 1.35])
