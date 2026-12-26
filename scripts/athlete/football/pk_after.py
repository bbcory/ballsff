"""Pack nfl-after: from the whistle to the next huddle. Nobody stands about: a man is pulled up by one of his own, the one who hit him has
something to say about it, a beaten man walks off with his head down, two linemen let go of each other. When each is played, and by whom, is
gameday/after.ts's and stage3d.ts's say. `walk` = only from the waist up: he is walking meanwhile."""
from act import *
from amoves import GRASS, STAND, low_

MOVES = {}
UPR = dict(STAND, h=(0, 0.468, 0), p=(0.18, ANK, 0.05, 0, 0.35), n=(0.18, ANK, -0.04, 0, 0.35))
# How far in front of the man on the grass the one who helps him stands (heights, from where the first one's hips are). stage3d.ts: PULL.
AWAY = 0.84


def strolls(n, keys, **k):
    """The keys, on a man who is walking (what his legs do is only seen by itself: in a game they are his own)."""
    plan = [(s, 16 * i + o, 16 * i + o + 10, 0.10, 0.03) for i in range(-1, n // 16 + 2) for s, o in (("p", -4), ("n", 4))]
    keys = [(f, {a: b for a, b in p.items() if a not in ("p", "n")}) for f, p in keys]
    m = act(n, keys, vel=([(0, 0.72), (n - 1, 0.72)], 0.0), plan=sorted(plan, key=lambda x: x[1]), lift=0.06, **k)
    # (And his shoulders and arms go with it, whatever he is doing with them.)
    w = 2 * np.pi * (np.arange(n) - 4) / 32
    a = np.sin(w)
    m.h[:, 0] += 0.012 * a
    m.h[:, 1] += 0.007 * np.cos(2 * w)
    m.legs(0.16, 0.992)
    for b, ax, by in (("spine", Y, 0.07), ("chest", Y, 0.06), ("armp", X, 0.09), ("armn", X, -0.09), ("forep", X, 0.07), ("foren", X, -0.07)):
        m.q[:, I(b)] = mul(axis(ax, a * by), m.q[:, I(b)])
    return m


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


# ── pulled up: two moves, started together. Where their right hands meet is one place, for both ─────────────────────────
N_UP = 46
MEET = [(0, (0.0, 0.38, 0.28)), (11, (0.0, 0.40, 0.29)), (15, (0.0, 0.46, 0.36)), (24, (0.0, 0.64, 0.58)), (31, (0.0, 0.70, 0.58)), (N_UP - 1, (0.0, 0.70, 0.58))]
HOLD_ = [(0, 0), (2, 0), (12, 1), (30, 1), (41, 0), (N_UP - 1, 0)]


@one("upBack", "Pulled up off his back by a team mate", ground=True)
def afUp():
    n = N_UP
    m = act(n, [(0, dict(STAND, h=(0, 0.09, 0), t=(-1.45, 0, 0), b=(0.10, 0, 0), p=(0.15, 0.06, 0.44, 0, 0.3), n=(0.15, 0.06, 0.42, 0, 0.3), l=(0.33, 0.60, 0.05), r=(0.33, 0.60, 0.05), eye=(0, 2, 1))),
                (9, dict(e="io", h=(0, 0.11, 0.02), t=(-0.50, 0, 0.12), b=(0.38, 0, 0.12), p=(0.18, ANK, 0.36, 0, 0.3), n=(0.18, ANK, 0.33, 0, 0.3), l=(0.34, 0.52, -0.06), lf=(0.2, -0.4, 0.8), eye=(0, 0.9, 2))),
                (15, dict(e="io", h=(0, 0.15, 0.09), t=(0.02, 0, 0.10), b=(0.32, 0, 0.08), l=(0.33, 0.62, 0.10))), (24, dict(e="io", h=(0, 0.37, 0.28), t=(0.34, 0, 0), b=(0.14, 0, 0), l=(0.33, 0.66, 0.20))),
                (32, dict(e="io", h=(0, 0.468, 0.33), t=(0.10, 0, 0), b=(0.03, 0, 0), l=(0.31, 0.60, 0.12), eye=(0, 0.95, 2))), (n - 1, dict(STAND, e="io", h=(0, 0.468, 0.32), p=(0.18, ANK, 0.36, 0, 0.3), n=(0.18, ANK, 0.33, 0, 0.3)))], tight=1.0)
    m.hand("n", MEET, [(0, (0.1, 0.35, 0.9))], [(0, (0.9, 0, 0.1))], [(0, (-0.7, -0.6, -0.2))], HOLD_)
    return m.out()


@one("gsClap", "Pulls a team mate up off his back, and pats him on the shoulder", ground=True)
def afHelp():
    n = N_UP
    # (Seen from himself: the other man is AWAY in front of him, facing him.)
    meet = [(f, (-x, y, AWAY - z)) for f, (x, y, z) in MEET]
    m = act(n, [(0, dict(UPR)), (8, dict(e="io", h=(0, 0.39, 0.03), t=(0.74, 0, 0.18), b=(0.24, 0, 0.12), p=(0.17, ANK, 0.14, 0, 0.3), n=(0.19, ANK, -0.14, 0.15, 0.45), l=(0.32, 0.60, 0.08), eye=(0, 0.25, 1))),
                (14, dict(e="io", h=(0, 0.385, 0.0), t=(0.62, 0, 0.14))), (24, dict(e="io", h=(0, 0.425, -0.10), t=(0.02, 0, 0.10), b=(-0.02, 0, 0), eye=(0, 0.7, 1))), (31, dict(e="io", h=(0, 0.462, -0.03), t=(0.12, 0, 0), b=(0.04, 0, 0), l=(0.26, 0.76, 0.24), eye=(0, 0.95, 1.5))),
                (35, dict(e="io", l=(0.13, 0.88, 0.36), lf=(-0.2, 0.3, 0.9), lp=(-0.1, -0.95, 0.2), le=(0.9, -0.2, 0))), (38, dict(e="io", l=(0.15, 0.95, 0.33))), (41, dict(e="io", l=(0.13, 0.88, 0.36))), (n - 1, dict(UPR, e="io", h=(0, 0.462, 0), p=(0.17, ANK, 0.14, 0, 0.3), n=(0.19, ANK, -0.14, 0.15, 0.45), l=(0.24, 0.74, 0.20)))], tight=1.0)
    m.hand("n", meet, [(0, (0.1, -0.2, 0.95))], [(0, (0.9, 0.1, 0.1))], [(0, (-0.8, -0.2, -0.5))], HOLD_)
    return m.out()


# The same for a man on his face: he gets as far as a knee by himself, and the other one, in front of him, has a hand there for him.
AWAY2 = 0.80
N_UP2 = 54
MEET2 = [(0, (0.0, 0.46, 0.36)), (20, (0.0, 0.47, 0.36)), (25, (0.0, 0.52, 0.38)), (34, (0.0, 0.66, 0.42)), (40, (0.0, 0.70, 0.42)), (N_UP2 - 1, (0.0, 0.70, 0.42))]


@one("upFront", "Off his face on to a knee, and pulled up from there by a team mate", ground=True)
def afUp2():
    n = N_UP2
    m = act(n, [(0, dict(GRASS, L=(*low_(0.24, 0.27), 0, 22), R=(*low_(0.24, 0.27), 0, 11))), (9, dict(e="io", h=(0, 0.23, -0.05), t=(1.16, 0.04, 0), eye=(0, 0.4, 3))), (18, dict(e="io", h=(0.02, 0.29, -0.06), t=(0.80, -0.05, 0.12), p=(0.18, ANK, 0.10, 0, 0.35), r=(0.20, 0.74, 0.26), eye=(0, 0.8, 1.5))), (24, dict(e="io", h=(0.01, 0.31, -0.05), t=(0.62, 0, 0.12), l=(0.30, 0.62, 0.20))),
                (34, dict(e="io", h=(0, 0.42, 0.02), t=(0.34, 0, 0), b=(0.10, 0, 0), n=(0.18, ANK, -0.06, 0.1, 0.35))), (42, dict(e="io", h=(0, 0.468, 0.02), t=(0.10, 0, 0), b=(0.02, 0, 0), l=(0.31, 0.60, 0.12), eye=(0, 0.95, 2))), (n - 1, dict(STAND, e="io", h=(0, 0.466, 0.01), p=(0.18, ANK, 0.10, 0, 0.35), n=(0.18, ANK, -0.06, 0.1, 0.35)))], tight=1.0)
    m.hand("n", MEET2, [(0, (0.1, 0.35, 0.9))], [(0, (0.9, 0, 0.1))], [(0, (-0.7, -0.6, -0.2))], [(0, 0), (12, 0), (21, 1), (38, 1), (48, 0), (n - 1, 0)])
    return m.out()


@one("gsClap", "Has a hand there for a man on one knee, pulls him up and pats him on the shoulder", ground=True)
def afHelp2():
    n = N_UP2
    meet = [(f, (-x, y, AWAY2 - z)) for f, (x, y, z) in MEET2]
    m = act(n, [(0, dict(UPR)), (10, dict(e="io", h=(0, 0.42, 0.03), t=(0.50, 0, 0.14), b=(0.16, 0, 0.10), p=(0.17, ANK, 0.12, 0, 0.3), n=(0.19, ANK, -0.14, 0.15, 0.45), l=(0.32, 0.60, 0.08), eye=(0, 0.35, 1))), (18, dict(e="io", h=(0, 0.41, 0.02), t=(0.56, 0, 0.16))), (25, dict(e="io", h=(0, 0.41, -0.02), t=(0.42, 0, 0.12))), (34, dict(e="io", h=(0, 0.43, -0.09), t=(0.04, 0, 0.08), b=(-0.02, 0, 0), eye=(0, 0.7, 1))),
                (40, dict(e="io", h=(0, 0.462, -0.03), t=(0.12, 0, 0), b=(0.04, 0, 0), l=(0.13, 0.88, 0.34), lf=(-0.2, 0.3, 0.9), lp=(-0.1, -0.95, 0.2), le=(0.9, -0.2, 0), eye=(0, 0.95, 1.5))), (43, dict(e="io", l=(0.15, 0.95, 0.31))), (46, dict(e="io", l=(0.13, 0.88, 0.34))), (n - 1, dict(UPR, e="io", h=(0, 0.462, 0), p=(0.17, ANK, 0.12, 0, 0.3), n=(0.19, ANK, -0.14, 0.15, 0.45), l=(0.24, 0.74, 0.20)))], tight=1.0)
    m.hand("n", meet, [(0, (0.1, -0.1, 0.98))], [(0, (0.9, 0.1, 0.1))], [(0, (-0.8, -0.2, -0.5))], [(0, 0), (6, 0), (17, 1), (38, 1), (48, 0), (n - 1, 0)])
    return m.out()


# ── the man who hit him ─────────────────────────────────────────────────────
@one("gsLeg", "Stands over him, bends down and tells him about it: two jabs of a finger, and his arms thrown wide")
def afOver():
    dn = dict(r=(0.10, 0.64, 0.34), rf=(-0.1, -0.55, 0.8), rp=(-0.6, -0.6, -0.3), re=(1, 0.1, -0.2))
    bk = dict(r=(0.18, 0.80, 0.24), rf=(-0.1, 0.1, 0.95), rp=(-0.7, -0.5, 0), re=(1, 0.0, -0.3))
    return act(56, [(0, UPR), (7, dict(bk, e="io", h=(0.02, 0.42, 0.05), t=(0.46, 0.04, 0.12), b=(0.18, 0, 0.05), p=(0.23, ANK, 0.12, 0, 0.4), l=(0.36, 0.62, -0.04), lf=(0.3, -0.6, 0.6), eye=(0, 0.05, 0.9))),
                    (12, dict(dn, e="io", h=(0.0, 0.405, 0.07), t=(0.56, 0.02, 0.20))), (17, dict(bk, e="io", h=(0.02, 0.42, 0.05), t=(0.46, 0.05, 0.08))), (22, dict(dn, e="io", h=(-0.01, 0.40, 0.07), t=(0.58, -0.02, 0.20))), (27, dict(e="io")),
                    (36, dict(e="io", h=(0, 0.475, 0), t=(-0.04, 0, 0), b=(-0.10, 0, 0), l=(0.45, 0.70, 0.08), r=(0.45, 0.70, 0.08), lf=(0.8, 0.1, 0.5), rf=(0.8, 0.1, 0.5), lp=(0, 0.9, 0.3), rp=(0, 0.9, 0.3), le=(0.2, -0.9, -0.3), re=(0.2, -0.9, -0.3), eye=(0.6, 0.9, 3))), (43, dict(e="io", h=(0, 0.468, 0), t=(0.0, 0.03, 0.05))),
                    (55, dict(UPR, e="io", p=(0.23, ANK, 0.12, 0, 0.4)))], tight=1.0).out()


# ── walking ─────────────────────────────────────────────────────────────────
@one("idHips", "Beaten: walks off with his head down, a hand to his helmet, and shakes it", walk=True)
def afHang():
    hd = dict(h=(0, 0.455, -0.01), t=(0.30, 0, 0), b=(0.22, 0, 0), eye=(0, 0.15, 1.2))
    return strolls(74, [(0, UPR), (10, dict(hd, e="io")), (18, dict(e="io", r=(0.13, 1.00, 0.17), rf=(-0.5, 0.75, -0.2), rp=(-0.6, -0.1, -0.7), re=(0.9, 0.1, 0.4))), (27, dict(e="io", b=(0.24, 0, 0.12), eye=(0.45, 0.15, 1.1))), (34, dict(e="io", b=(0.24, 0, -0.12), eye=(-0.45, 0.15, 1.1))), (41, dict(e="io", b=(0.24, 0, 0.10), eye=(0.35, 0.15, 1.1))),
                    (50, dict(e="io", b=(0.22, 0, 0), eye=(0, 0.15, 1.2), r=(0.29, 0.60, 0.12), rf=(0.2, -0.7, 0.6), rp=(-0.9, -0.3, 0), re=(1, 0.1, -0.5))), (62, dict(e="io", t=(0.26, 0, 0), b=(0.16, 0, 0), eye=(0, 0.45, 2))), (73, dict(UPR, e="io"))], tight=0.8).out()


@one("gsCall", "Talks back over his shoulder walking off: a thumb at his own chest, and a hand that goes yap, yap", walk=True)
def afYap():
    back = dict(h=(0, 0.468, 0), t=(0.08, 0, 0.45), b=(-0.02, 0.04, 0.50), eye=(3.0, 0.95, -0.6))
    yap = lambda o: dict(e="io", l=(0.36, 0.84 + 0.03 * o, 0.12), lf=(0.6, 0.55 + 0.35 * o, 0.45 - 0.2 * o), lp=(0.2, -0.75 + 0.3 * o, 0.6), le=(0.5, -0.8, -0.2))
    return strolls(66, [(0, UPR), (9, dict(back, e="io", r=(0.07, 0.79, 0.21), rf=(-0.6, 0.6, 0.1), rp=(-0.1, 0.1, -0.95), re=(1, -0.1, 0.1))), (14, dict(e="io", r=(0.07, 0.81, 0.24))), (18, dict(e="io", r=(0.07, 0.79, 0.21))), (25, {**yap(0), "r": (0.31, 0.60, 0.12), "rf": (0.2, -0.7, 0.6), "rp": (-0.9, -0.3, 0), "re": (1, 0.1, -0.5)}),
                    (30, yap(1)), (35, yap(0)), (40, yap(1)), (45, yap(0)), (54, dict(UPR, e="io", t=(0.18, 0, 0.1))), (65, dict(UPR, e="io"))], tight=0.95).out()


@one("gsClap", "Two quick pats for the man beside him, walking", walk=True)
def afPat():
    on = dict(l=(0.40, 0.82, 0.17), lf=(0.75, 0.2, 0.55), lp=(0, -0.95, 0.1), le=(0.3, -0.6, -0.7))
    off = dict(l=(0.38, 0.91, 0.17))
    return strolls(40, [(0, UPR), (9, dict(on, **{"e": "io", "t": (0.16, 0.06, 0.25), "b": (0.06, 0.05, 0.12), "eye": (2.4, 0.85, 1.6)})), (13, dict(off, e="io")), (17, dict(e="io", l=on["l"])), (21, dict(off, e="io")), (25, dict(e="io", l=on["l"])), (39, dict(UPR, e="io"))], tight=1.0).out()


@one("frArms", "He wants a flag: both arms flung at the man who has him covered, then a hand on his own sleeve, tugging", walk=True)
def afFlag():
    up = dict(l=(0.40, 0.80, 0.20), r=(0.40, 0.80, 0.20), lf=(0.5, 0.35, 0.75), rf=(0.5, 0.35, 0.75), lp=(0, 0.9, 0.3), rp=(0, 0.9, 0.3), le=(0.3, -0.85, -0.4), re=(0.3, -0.85, -0.4))
    tug = lambda o: dict(e="io", r=(0.02 - 0.03 * o, 0.80 + 0.02 * o, 0.27), rf=(-0.85, 0.2, 0.35), rp=(-0.2, -0.5, -0.8), re=(0.9, -0.5, 0.1))
    return strolls(72, [(0, UPR), (8, dict(up, e="io", h=(0, 0.46, 0), t=(-0.02, 0, 0.10), b=(-0.12, 0, 0.10), eye=(1.4, 1.0, 3))), (15, dict(e="io", l=(0.36, 0.72, 0.22), r=(0.36, 0.72, 0.22))), (21, dict(e="io", l=(0.42, 0.84, 0.18), r=(0.42, 0.84, 0.18), b=(-0.14, 0, -0.06), eye=(-0.6, 1.0, 3))), (28, dict(e="io")),
                        (36, {**tug(0), "l": (0.30, 0.76, 0.24), "lf": (0.1, -0.2, 0.95), "lp": (-0.9, -0.2, 0.2), "le": (0.7, -0.7, -0.2), "t": (0.10, 0, 0), "b": (0.02, 0, 0)}), (41, tug(1)), (46, tug(0)), (51, tug(1)), (60, dict(UPR, e="io")), (71, dict(UPR, e="io"))], tight=0.95).out()


# ── two big men letting go of each other ────────────────────────────────────
@one("blPunch", "Off him: one last shove with both hands, and his palms up: what?", walk=True)
def afOff():
    return strolls(48, [(0, dict(UPR, l=(0.20, 0.76, 0.24), r=(0.20, 0.76, 0.24))), (5, dict(e="io", h=(0, 0.45, 0.03), t=(0.34, 0, 0), b=(0.10, 0, 0), l=(0.17, 0.80, 0.37), r=(0.17, 0.80, 0.37), lf=(0, 0.8, 0.5), rf=(0, 0.8, 0.5), lp=(0, -0.4, 0.9), rp=(0, -0.4, 0.9))), (10, dict(e="io", h=(0, 0.46, -0.03), t=(0.06, 0, 0), b=(-0.02, 0, 0), l=(0.27, 0.76, 0.22), r=(0.27, 0.76, 0.22))),
                    (18, dict(e="io", t=(0.02, 0.05, 0.12), b=(-0.08, 0, 0.08), l=(0.39, 0.74, 0.16), r=(0.39, 0.74, 0.16), lf=(0.6, 0.25, 0.7), rf=(0.6, 0.25, 0.7), lp=(0, 0.9, 0.25), rp=(0, 0.9, 0.25), le=(0.3, -0.85, -0.4), re=(0.3, -0.85, -0.4), eye=(1.2, 0.95, 3))), (28, dict(e="io", t=(0.04, -0.04, -0.10), b=(-0.06, 0, -0.06), eye=(-1.0, 0.95, 3))), (47, dict(UPR, e="io"))], tight=1.0).out()
