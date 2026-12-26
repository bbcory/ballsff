"""Pack nfl-park: football at the Lot. Throws a man makes in the street because of what is in front of him: slung from the side on the run, flicked back
across his body, up and over the man who came free, to the short man without looking at him, and the pitch thrown like he means it. Every throw leaves at
frame 8, as all of them do; the ball is in his right hand. Only shown in Park (src/components/rebuild/gameday/park-moves.ts)."""
import two_catches as C
from pk_qb import ANK, AWAY, COCK, DOWN, FROM, HOLD, REST, act, np, running
from two_kit import P, draw, two

MOVES = {}


def move(f):
    MOVES[f.__name__] = f
    return f


def legs(m):
    """(Running legs are the game's own: these are only what is under him if he stops.)"""
    if "c_" in m:
        m["c"] = m.pop("c_")
    return m


@move
def thRunSling():
    # to his right, no time to set: the arm comes round flat at his ribs, wrist last, and wraps his far hip
    return legs(running("s", 27, [(0, dict(t=(0.12, 0.02, -0.10), b=(0.10, 0, -0.12), eye=(-0.6, 0.95, 6), **HOLD)),
        (3, dict(e="hit", t=(0.14, 0.14, -0.10), b=(0.06, 0.20, -0.58), l=(0.13, 0.76, 0.24), lf=(-0.5, 0.35, 0.8), lp=(-0.5, -0.8, 0), r=(0.375, 0.74, -0.06), rf=(0.78, 0.30, -0.50), rp=(0.15, 0.55, 0.8), re=(0.9, -0.2, -0.4))),
        (8, dict(e="inn", t=(0.18, 0.16, 0.05), b=(0.12, 0.20, 0.22), l=(0.30, 0.68, 0.05), lf=(0, 0, 1), le=(0.9, 0, -0.6), r=(0.385, 0.775, 0.17), rf=(0.52, 0.12, 0.84), rp=(-0.75, 0.25, 0.55), re=(0.9, -0.45, 0.0))),
        (12, dict(e="hit", t=(0.20, 0.06, 0.12), b=(0.18, 0.06, 0.58), r=(0.075, 0.71, 0.375), rf=(-0.80, -0.15, 0.6), rp=(-0.35, -0.55, -0.75), re=(1, -0.1, 0.35))),
        (18, dict(e="io", r=(0.145, 0.69, 0.375), b=(0.14, 0.02, 0.38))), (22, dict(e="io", r=(0.26, 0.655, 0.29), b=(0.12, 0.01, 0.20))), (26, dict(e="io", t=(0.12, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **{**REST, "r": (0.275, 0.61, 0.14)}))], 0.04))


@move
def thRunAcross():
    # his legs go one way, the ball the other: chest wrung open, and only the forearm throws it, past his far ear
    return legs(running("x", 28, [(0, dict(t=(0.10, 0.0, 0.0), b=(0.10, 0, 0.05), eye=(1.0, 0.95, 5), **HOLD)),
        (3, dict(e="hit", t=(0.04, -0.06, 0.05), b=(-0.02, -0.08, -0.16), l=(0.21, 0.80, 0.20), lf=(-0.2, 0.5, 0.85), lp=(-0.7, -0.7, 0), r=(0.215, 0.965, 0.02), rf=(0.12, 0.95, -0.25), rp=(-0.1, 0.25, 0.95), re=(1, 0.1, 0.25), eye=(2.0, 0.95, 5))),
        (8, dict(e="inn", t=(0.06, -0.14, 0.10), b=(0.08, -0.16, 0.40), l=(0.33, 0.70, 0.0), lf=(0.2, -0.1, 1), le=(0.9, 0, -0.6), r=(0.035, 1.045, 0.245), rf=(-0.45, 0.78, 0.42), rp=(-0.45, -0.45, 0.78), re=(0.9, 0.05, 0.45), eye=(3.0, 0.95, 5))),
        (11, dict(e="hit", b=(0.12, -0.14, 0.52), r=(-0.05, 0.90, 0.335), rf=(-0.70, -0.40, 0.60), rp=(-0.30, -0.80, -0.5), re=(0.95, -0.15, 0.35))),
        (17, dict(e="io", r=(-0.03, 0.87, 0.33), b=(0.12, -0.10, 0.46))), (27, dict(e="io", t=(0.10, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **REST))], 0.05))


@move
def thLeap():
    # he waits for the man, goes straight up, knees to his belly, and throws it down over the top of him
    return act(34, [(0, FROM),
        (3, dict(e="hit", h=(-0.01, 0.355, -0.05), t=(0.22, 0.05, -0.52), b=(0.08, 0.04, -0.18), p=(0.15, ANK, 0.08, 0.25, 0.1), n=(0.17, ANK, -0.09, 0.35, 0.35), eye=(0, 0.9, 5), **{**COCK, "l": (0.13, 0.84, 0.27), "r": (0.25, 0.91, -0.07)})),
        (8, dict(e="io", h=(0.0, 0.70, -0.05), t=(-0.10, -0.03, 0.0), b=(0.02, -0.03, 0.36), p=(0.11, ANK + 0.40, 0.23, 0.55, 0.05), n=(0.15, ANK + 0.27, -0.10, 1.15, 0.2), r=(0.125, 1.215, 0.17), eye=(0, 0.75, 4), **AWAY)),
        (12, dict(e="io", h=(0.01, 0.665, -0.05), t=(0.24, -0.06, 0.34), b=(0.20, -0.04, 0.38), p=(0.14, ANK + 0.30, 0.22, 0.45, 0.1), n=(0.17, ANK + 0.22, -0.12, 1.1, 0.2), r=(0.04, 0.84, 0.375), l=(0.36, 0.84, 0.02), **DOWN)),
        (17, dict(e="inn", h=(0.01, 0.425, -0.01), t=(0.40, 0.0, 0.26), b=(0.16, 0, 0.12), p=(0.18, ANK, 0.13, 0.0, 0.2), n=(0.19, ANK, -0.07, 0.25, 0.35), r=(0.15, 0.68, 0.29), l=(0.35, 0.70, 0.05))),
        (20, dict(e="snap", h=(0, 0.385, 0.0))),
        (27, dict(e="io", h=(0, 0.462, 0.01), t=(0.12, 0, 0.04), b=(0.06, 0, 0.03), n=(0.18, ANK, -0.05, 0.1, 0.3), eye=(0, 0.95, 6), **REST)), (33, dict(e="io"))], tight=1.45).out()


@move
def thPeekR():
    # chin on his left shoulder, all eyes for the man over there. The short man on his right gets it from the hip
    return act(30, [(0, {**FROM, "eye": (3.5, 0.95, 4)}),
        (3, dict(e="hit", h=(-0.02, 0.425, -0.04), t=(0.10, 0.06, -0.30), b=(0.02, 0.10, -0.22), p=(0.17, ANK + 0.03, 0.10, 0.15, 0.3), eye=(6, 0.98, 1.6), l=(0.15, 0.72, 0.23), lf=(-0.5, 0.2, 0.85), r=(0.30, 0.66, 0.02), rf=(0.45, -0.35, 0.8), rp=(-0.45, 0.75, 0.45), re=(0.85, 0, -0.6))),
        (5, dict(e="io", p=(0.19, ANK, 0.12, 0, 0.35))),
        (8, dict(e="inn", h=(0.025, 0.43, 0.0), t=(0.12, 0.08, -0.16), b=(0.05, 0.10, -0.06), n=(0.18, ANK, -0.06, 0.35, 0.5), r=(0.385, 0.725, 0.17), rf=(0.80, 0.30, 0.52), rp=(-0.30, 0.85, 0.05), re=(0.9, -0.3, -0.3), l=(0.22, 0.64, 0.18))),
        (12, dict(e="hit", h=(0.03, 0.435, 0.0), r=(0.375, 0.80, 0.185), rf=(0.70, 0.62, 0.35), rp=(-0.55, 0.45, -0.7), eye=(6, 1.0, 1.4))),
        (18, dict(e="io", r=(0.36, 0.77, 0.18), eye=(5, 0.98, 2.4))),
        (24, dict(e="io", h=(0, 0.46, 0), t=(0.10, 0, 0.0), b=(0.04, 0, 0.0), n=(0.17, ANK, -0.08, 0.1, 0.4), eye=(-1.5, 0.95, 5), **REST)), (29, dict(e="io"))], tight=1.35).out()


@move
def thPeekL():
    # the same to his left: eyes off to the right, the ball pushed across under his chin
    return act(30, [(0, {**FROM, "eye": (-3.5, 0.95, 4)}),
        (3, dict(e="hit", h=(0.02, 0.425, -0.04), t=(0.08, -0.05, -0.30), b=(0.02, -0.08, -0.26), p=(0.16, ANK + 0.03, 0.10, 0.15, 0.1), eye=(-6, 0.98, 1.6), l=(0.24, 0.70, 0.16), lf=(0, 0.1, 1), le=(0.9, 0, -0.5), r=(0.205, 0.785, 0.17), rf=(-0.10, 0.88, 0.45), rp=(-0.92, 0.05, 0.38), re=(1, -0.2, -0.15))),
        (5, dict(e="io", p=(0.18, ANK, 0.12, 0, 0.15))),
        (8, dict(e="inn", h=(-0.03, 0.43, 0.0), t=(0.10, -0.10, -0.12), b=(0.05, -0.10, -0.04), n=(0.17, ANK, -0.06, 0.45, 0.3), eye=(-6, 0.98, 0.9), r=(-0.02, 0.79, 0.325), rf=(-0.86, 0.35, 0.36), rp=(-0.30, -0.35, 0.88), re=(0.95, -0.15, 0.3), l=(0.31, 0.62, 0.05))),
        (12, dict(e="hit", h=(-0.03, 0.435, 0.0), r=(-0.055, 0.775, 0.32), rf=(-0.80, -0.38, 0.46), rp=(-0.1, -0.88, -0.45), eye=(-6, 1.0, 0.9))),
        (18, dict(e="io", r=(-0.04, 0.76, 0.32), eye=(-6, 0.98, 1.6))),
        (24, dict(e="io", h=(0, 0.46, 0), t=(0.10, 0, 0.0), b=(0.04, 0, 0.0), n=(0.17, ANK, -0.08, 0.1, 0.4), eye=(1.5, 0.95, 5), **REST)), (29, dict(e="io"))], tight=1.35).out()


@move
def qbPitchLot():
    # sinks over his feet with the ball still in the middle of him, then one long push at the man, both hands under it all the way: the game lets it go at frame 7,
    # and that is where his arms are longest. No wind-up to the other hip: the ball can't keep up with that
    return act(26, [(0, dict(h=(0, 0.44, 0), t=(0.22, 0, 0.1), b=(0.06, 0, 0), p=(0.18, ANK, 0.03, 0, 0.2), n=(0.18, ANK, -0.03, 0, 0.2), l=(0.05, 0.66, 0.19), r=(0.07, 0.66, 0.19), lp=(-0.7, 0.6, 0), rp=(-0.7, 0.6, 0), le=(1, 0, -0.3), re=(1, 0, -0.3), eye=(-3, 0.85, 2))),
        (2, dict(e="io", h=(0.01, 0.405, 0.0), t=(0.25, 0, 0.02), b=(0.07, 0, 0.0), l=(0.05, 0.655, 0.21), r=(0.07, 0.655, 0.21), n=(0.22, ANK + 0.04, 0.0, 0.2, 0.6))),
        (8, dict(e="io", h=(-0.12, 0.40, 0.05), t=(0.20, 0.18, -0.60), b=(0.04, 0.08, -0.30), n=(0.38, ANK, 0.08, 0, 1.0), p=(0.13, ANK + 0.04, -0.02, 0.8, -0.2), l=(-0.03, 0.78, 0.37), r=(0.11, 0.78, 0.38), lf=(-0.1, 0.35, 0.93), rf=(0.1, 0.35, 0.93), lp=(-0.55, 0.75, -0.1), rp=(-0.55, 0.75, -0.1))),
        (13, dict(e="io", h=(-0.17, 0.43, 0.05), p=(0.10, ANK + 0.13, -0.04, 1.1, -0.2), l=(-0.05, 0.86, 0.36), r=(0.15, 0.87, 0.37))),
        (19, dict(e="io", h=(-0.13, 0.455, 0.03), p=(0.09, ANK, 0.0, 0.1, 0.1), l=(0.16, 0.66, 0.20), r=(0.24, 0.66, 0.18), t=(0.10, 0.05, -0.6), b=(0.04, 0, -0.2))),
        (25, dict(e="io", h=(-0.12, 0.485, 0.02), t=(0.06, 0, -0.45), b=(0.02, 0, -0.05), n=(0.33, ANK, 0.05, 0, 0.7), l=(0.255, 0.58, 0.06), r=(0.255, 0.58, 0.06), lf=(0, -0.2, 1), rf=(0, -0.2, 1), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0)))], tight=1.4).out()


# ── catches: the ball is in his hands at frame 11, as in all of them ─────────────────────────────────────────────────────
A = C.A


@move
def ctLotOver():
    # one hand over the top of the man in front of him, the other flat on that man's shoulder, one knee up
    return C.leap("ctLotOver", (-0.03, 1.235, 0.27), "up", (0.10, -0.06, 0.10), (0.02, -0.06, 0.34), ((0.13, 0.33, 0.17, 0.35), (0.10, 0.07, -0.17, 1.15)), 0.83, hands="r", eye=(-0.3, 2.0, 1.4), elbow=(1, 0.05, 0.1), hold=16,
                  other=dict(l=(0.17, 0.885, 0.335), lf=(-0.25, 0.25, 0.95), lp=(0.0, -0.95, 0.25), le=(1, -0.2, -0.1)))


@move
def ctLotFence():
    # both toes scraping, whole body hung out over the edge, then the flat of his hand into the fence to stop himself
    n, tuck = 36, (13, 19)
    m = draw(n, [(0, dict(h=(0, 0.475, 0), t=(0.20, -0.05, 0), b=(0.08, 0, 0), eye=(2, 1.4, 1.5), **C.LOOSE)),
                 (A - 3, dict(e="snap", h=(0.10, 0.435, 0), t=(0.02, -0.60, 0.10), b=(-0.02, -0.18, 0.16), eye=(1.4, 1.4, 0.9), **C.on((0.16, 1.16, 0.22), "up"))), (A + 1, dict(e="io")),
                 (17, dict(e="io", h=(0.11, 0.415, 0.0), t=(0.16, -0.34, 0.12), b=(0.16, 0.02, 0.10), eye=(1.2, 0.8, 0.6), **{**C.on(C.CHEST, "hug", "r"), "l": (0.35, 0.80, 0.16), "lf": (0.35, 0.75, 0.45), "lp": (0.95, -0.1, 0.1), "le": (0.7, -0.4, -0.6)})),
                 (21, dict(e="hit", h=(0.13, 0.43, 0.0), t=(0.14, -0.22, 0.10), b=(0.10, 0.08, 0.06), l=(0.415, 0.86, 0.12), lf=(0.15, 0.95, 0.15), lp=(0.98, 0.0, 0.1), le=(0.6, -0.6, -0.5))),
                 (28, dict(e="io", h=(0.02, 0.455, 0.02), t=(0.20, 0.03, 0), b=(0.12, 0, 0), eye=(0, 0.9, 5), **C.AWAY, l=(0.36, 0.72, 0.10), lf=(0.4, 0.2, 0.9), lp=(0.3, -0.9, 0.1), le=(0.8, -0.1, -0.6))), (n - 1, dict(e="io", h=(0, 0.485, 0), t=(0.22, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **C.AWAY, **C.FREE))],
             ([(0, 1.0), (A, 0.35), (21, 0.15), (35, 0.6)], [(0, 1.15), (A, 0.55), (19, 0.35), (24, 0.0), (35, -0.25)]), [("n", -1, 18, 0.15, -0.10, 0.1), ("p", 2, 19, 0.0, -0.05, 0.2), ("p", 23, 30, 0.14, 0.03, 0.3), ("n", 26, 34, 0.10, 0.02)], tight=1.15, every=9, push=1.4, swing=0.3, wrist=C.k1(C.grip_(n, tuck), n))
    return C.done("ctLotFence", m, tuck)


@move
def ctLotPop():
    # down on one hip under it, the front foot digs in, and what he had left stands him straight up again: he was never really down
    n, tuck = 36, (15, 20)
    vel = ([(0, 2.6), (A, 2.6), (14, 0.7), (25, 0.4), (30, 1.2), (35, 2.0)], 0.0)  # (as the game carries him: it holds him half a second)
    m = act(n, [(0, P(two(r=(0.23, 0.74, 0.28), rf=(0, 0.55, 0.85), rp=(-0.95, -0.1, 0.1), re=(1, 0.0, -0.4)), h=(0, 0.45, 0), t=(0.30, 0, 0), b=(0.12, 0, 0), p=(0.16, ANK + 0.03, 0.08, 0.3, 0.3), n=(0.10, ANK, -0.10, 0.6, 0), eye=(0, 0.8, 2))),
        (5, dict(e="io", h=(0, 0.31, -0.03), t=(0.24, 0, 0.05), b=(0.10, 0, 0), p=(0.25, ANK + 0.03, 0.38, 0.0, 0.5), n=(0.13, ANK + 0.03, -0.18, 1.0, 0.2), **C.on((-0.08, 0.84, 0.46), "basket"))),
        (A - 2, dict(e="io", h=(0.02, 0.165, -0.05), t=(0.36, 0.06, 0.10), b=(0.22, 0, 0.0), p=(0.25, ANK + 0.02, 0.45, -0.25, 0.5), n=(0.17, ANK + 0.035, -0.16, 1.35, 0.5), eye=(0, 0.35, 1.2), **C.on((-0.08, 0.66, 0.50), "basket"))),
        (A + 2, dict(e="io", h=(0.02, 0.145, -0.05), t=(0.14, 0.04, 0.02), **C.on((-0.09, 0.80, 0.40), "basket"))),
        (17, dict(e="io", h=(0.01, 0.15, -0.02), t=(0.10, 0.04, 0.0), b=(0.12, 0, 0), p=(0.25, ANK, 0.41, -0.05, 0.5), n=(0.16, ANK + 0.03, -0.14, 1.3, 0.4), eye=(0, 0.7, 2.5), **{**C.on(C.CHEST, "hug"), "l": (0.12, 0.90, 0.27), "lf": (-0.7, 0.35, 0.6), "lp": (-0.4, -0.5, -0.75), "le": (1, 0.35, 0.05)})),
        (22, dict(e="io", h=(0, 0.31, 0.04), t=(0.32, 0, 0), b=(0.08, 0, 0), p=(0.19, ANK, 0.22, 0.1, 0.3), n=(0.12, ANK + 0.05, -0.12, 1.0, 0.1), eye=(0, 0.9, 5), l=(0.20, 0.80, 0.28), lf=(-0.3, 0.4, 0.85), lp=(-0.6, -0.5, -0.4), le=(1, 0.25, 0.0))),
        (27, dict(e="io", h=(0, 0.465, 0.04), t=(0.22, 0, 0), b=(0.08, 0, 0), p=(0.11, ANK, -0.04, 0.6, 0), n=(0.12, ANK + 0.07, 0.08, 0.3, 0), **C.AWAY, **C.GUARDL)),
        (35, dict(e="io", h=(0, 0.485, 0.02), t=(0.26, 0, 0), b=(0.10, 0, 0), p=(0.10, ANK + 0.06, 0.05, 0.5, 0), n=(0.10, ANK, -0.02, 0.2, 0), eye=(0, 0.95, 6), **C.AWAY, **C.FREE))], vel=vel, tight=1.3)
    return C.done("ctLotPop", m, tuck)


# ── after a big one: it is over, he has it under his right arm, and the other hand does the talking ──────────────────────
BALLR = dict(r=(0.150, 0.735, 0.165), rf=(-0.62, 0.62, 0.48), rp=(-0.35, 0.35, -0.87), re=(0.95, -0.55, -0.35))
UPR = dict(h=(0, 0.475, 0), t=(0.08, 0, 0), b=(0.04, 0, 0), p=(0.15, ANK, 0.04, 0, 0.25), n=(0.15, ANK, -0.04, 0, 0.25), eye=(0, 0.95, 5), l=(0.27, 0.58, 0.05), lf=(0, -0.3, 1), lp=(-0.9, 0, 0), le=(0.8, 0, -0.6))


@move
def clLotHere():
    # stamps, and points at the very spot. Twice. Everybody saw it
    n = 48
    D = dict(lf=(0.12, -0.92, 0.38), lp=(-0.9, -0.1, 0.1), le=(0.9, 0.1, -0.5))
    return act(n, [(0, P(UPR, **BALLR)),
        (6, dict(e="hit", h=(-0.03, 0.475, -0.01), t=(0.02, 0.06, -0.10), p=(0.17, ANK + 0.16, 0.12, 0.2, 0.2), l=(0.30, 0.93, 0.18), lf=(0.1, 0.8, 0.5), lp=(-0.8, 0, -0.5))),
        (11, dict(e="snap", h=(0.02, 0.415, 0.03), t=(0.34, -0.05, 0.12), b=(0.16, 0, 0.10), p=(0.18, ANK, 0.14, 0, 0.2), eye=(0.5, 0.1, 1.0), l=(0.24, 0.52, 0.32), **D)),
        (18, dict(e="io", h=(0.015, 0.43, 0.02), eye=(0.3, 0.9, 4), l=(0.26, 0.60, 0.29))),
        (24, dict(e="snap", h=(0.02, 0.41, 0.03), b=(0.18, 0, 0.12), l=(0.24, 0.51, 0.33))),
        (32, dict(e="io", h=(0, 0.455, 0.01), t=(0.10, 0.04, 0.05), b=(0.0, 0.05, 0.05), eye=(0.8, 1.0, 4), l=(0.29, 0.66, 0.20), lf=(0.2, 0.2, 0.95))),
        (n - 1, P(UPR, e="io", **BALLR))], tight=1.2).out()


@move
def clLotDust():
    # calm as you like: looks down at the ball, then dusts it off, twice, and nods
    n = 56
    B = dict(lf=(-0.85, 0.05, 0.45), lp=(-0.2, -0.55, -0.8), le=(0.9, 0.2, -0.1))
    return act(n, [(0, P(UPR, **BALLR)),
        (8, dict(e="io", h=(0.02, 0.47, -0.02), t=(0.04, -0.03, 0.06), b=(0.12, 0, -0.05), n=(0.17, ANK, 0.05, 0, 0.45), eye=(-0.5, 0.72, 0.8), l=(0.10, 0.84, 0.27), **B)),
        (13, dict(e="hit", h=(0.028, 0.462, -0.02), l=(-0.015, 0.815, 0.285), b=(0.15, 0.02, -0.12), eye=(-0.4, 0.62, 0.8))), (18, dict(e="io", h=(0.012, 0.474, -0.02), l=(0.12, 0.85, 0.27), b=(0.09, 0, 0.0), eye=(-0.3, 0.80, 0.9))),
        (23, dict(e="hit", h=(0.03, 0.46, -0.02), l=(-0.015, 0.81, 0.285), b=(0.15, 0.02, -0.12), eye=(-0.4, 0.62, 0.8))), (28, dict(e="io", l=(0.17, 0.83, 0.25))),
        (36, dict(e="hit", h=(-0.02, 0.475, -0.03), t=(-0.03, 0.04, 0), b=(-0.06, 0.03, 0.05), eye=(0.6, 1.15, 3), l=(0.31, 0.66, 0.10), lf=(0.5, -0.2, 0.85), lp=(-0.3, 0.9, 0), le=(0.8, 0, -0.6))),
        (42, dict(e="io", h=(-0.035, 0.462, -0.02), b=(-0.02, 0.05, 0.0), eye=(0.6, 0.65, 2.5), l=(0.30, 0.63, 0.12))), (48, dict(e="io", h=(-0.005, 0.478, -0.02), b=(-0.07, 0, 0.05), eye=(0.6, 1.15, 3), l=(0.32, 0.67, 0.08))),
        (n - 1, P(UPR, e="io", **BALLR))], tight=1.15).out()


INFO = dict(
    thRunSling=("thRunR", "Lot: slung from the side on the run"), thRunAcross=("thRunL", "Lot: flicked back across his body"), thLeap=("thDeep", "Lot: up and over the free man"),
    thPeekR=("thQuick", "Lot: no look, to the short man on his right"), thPeekL=("thQuick", "Lot: no look, to the short man on his left"), qbPitchLot=("qbPitch", "Lot: the pitch, thrown long"),
    ctLotOver=("ctOneUp", "Lot: one hand over the man in front"), ctLotFence=("ctToe", "Lot: toes down, hand into the fence"), ctLotPop=("ctSlide", "Lot: down for it and straight up again"),
    clLotHere=("gsPoint", "Lot: right here"), clLotDust=("gsPoint", "Lot: dusts it off"),
)
