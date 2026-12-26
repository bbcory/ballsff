"""Pack nfl-park: football at the Lot. Throws a man makes in the street because of what is in front of him: slung from the side on the run, flicked back
across his body, up and over the man who came free, to the short man without looking at him, and the pitch thrown like he means it. Every throw leaves at
frame 8, as all of them do; the ball is in his right hand. Only shown in Park (src/components/rebuild/gameday/park-moves.ts)."""
from pk_qb import ANK, AWAY, COCK, DOWN, FROM, HOLD, REST, act, np, running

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
    # one big step after it, both arms thrown long at the man, back leg off the ground: go
    return act(26, [(0, dict(h=(0, 0.44, 0), t=(0.22, 0, 0.1), b=(0.06, 0, 0), p=(0.18, ANK, 0.03, 0, 0.2), n=(0.18, ANK, -0.03, 0, 0.2), l=(0.05, 0.66, 0.19), r=(0.07, 0.66, 0.19), lp=(-0.7, 0.6, 0), rp=(-0.7, 0.6, 0), le=(1, 0, -0.3), re=(1, 0, -0.3), eye=(-3, 0.85, 2))),
        (3, dict(e="io", h=(0.045, 0.40, -0.02), t=(0.27, -0.10, 0.20), b=(0.08, -0.04, 0.16), l=(0.17, 0.635, 0.215), r=(0.01, 0.635, 0.25), n=(0.20, ANK + 0.05, 0.0, 0.2, 0.6))),
        (8, dict(e="io", h=(-0.13, 0.415, 0.05), t=(0.16, 0.20, -0.70), b=(0.02, 0.09, -0.38), n=(0.40, ANK, 0.08, 0, 1.0), p=(0.13, ANK + 0.05, -0.02, 0.9, -0.2), l=(-0.055, 0.86, 0.35), r=(0.145, 0.88, 0.36), lf=(-0.1, 0.45, 0.9), rf=(0.1, 0.45, 0.9), lp=(-0.5, 0.75, -0.2), rp=(-0.5, 0.75, -0.2))),
        (12, dict(e="io", h=(-0.17, 0.43, 0.05), p=(0.10, ANK + 0.13, -0.04, 1.1, -0.2))),
        (18, dict(e="io", h=(-0.13, 0.455, 0.03), p=(0.09, ANK, 0.0, 0.1, 0.1), l=(0.16, 0.66, 0.20), r=(0.24, 0.66, 0.18), t=(0.10, 0.05, -0.6), b=(0.04, 0, -0.2))),
        (25, dict(e="io", h=(-0.12, 0.485, 0.02), t=(0.06, 0, -0.45), b=(0.02, 0, -0.05), n=(0.33, ANK, 0.05, 0, 0.7), l=(0.255, 0.58, 0.06), r=(0.255, 0.58, 0.06), lf=(0, -0.2, 1), rf=(0, -0.2, 1), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0)))], tight=1.4).out()


INFO = dict(
    thRunSling=("thRunR", "Lot: slung from the side on the run"), thRunAcross=("thRunL", "Lot: flicked back across his body"), thLeap=("thDeep", "Lot: up and over the free man"),
    thPeekR=("thQuick", "Lot: no look, to the short man on his right"), thPeekL=("thQuick", "Lot: no look, to the short man on his left"), qbPitchLot=("qbPitch", "Lot: the pitch, thrown long"),
)
