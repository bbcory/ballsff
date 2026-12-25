"""Pack nfl-quarterback: everything he does with it before it is gone. Slipping a free rusher (and the rusher going by), throws that
look like what they are (on a line, over the top, on the run either way, hit as he lets go), pumps, looking a man off, a slide, how he
stands and how he drops. The ball is in his right hand; both hands are on it whenever he isn't throwing. A throw leaves at frame 8.
  python scripts/athlete/football/pk_qb.py      (Blender's own Python is enough; nothing here needs Blender)"""
import os, sys

HERE_Q = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE_Q, os.path.join(HERE_Q, "..")]
import astand
from astand import *

PACK = {}


def qb(id_, like, title, **more):
    def keep(f):
        PACK[id_] = (f, like, title, more)
        return f

    return keep


# where he is before anything happens: side on, up on his toes, ball by his back shoulder
BALL = (-0.085, 0.79, 0.205)
SET = dict(h=(0, 0.45, -0.02), t=(0.09, 0.03, -0.62), b=(0.04, 0, 0.06), p=(0.17, ANK, 0.07, 0.1, 0.1), n=(0.18, ANK, -0.07, 0.15, 0.45), eye=(0.3, 0.95, 5))
S = lambda **k: {**SET, **k}


def both(m, keys, w=((0, 1),)):
    return two(m, [(f, tuple(p)) for f, p in keys], w)


def on(n, vel, keys, **k):
    """act() for a man the game carries sideways or ahead: each foot's place is given on the grass (left, up, ahead from where he
    began), so one that is down stays down."""
    m = Man(n, *vel, 0.0)
    out = []
    for f, q in keys:
        q = dict(q)
        for s in "pn":
            if s in q:
                a = q[s]
                q[s] = (SGN[s] * (a[0] - m.P[f, 0]), a[1], a[2] - m.P[f, 1], a[3], a[4])
        out.append((f, q))
    return act(n, out, vel=vel, **{"tight": 1.4, **k})


# ── slipping a man ──────────────────────────────────────────────────────────
def dodge(d):
    """A shove off the near foot and he is a yard over there, the ball tight, his eyes still up the field. d: 1 = to his left."""
    n, far = 24, 0.60 * d
    a, b = ("n", "p") if d > 0 else ("p", "n")
    A = 0.18 * SGN[a]
    B = 0.18 * SGN[b]
    keys = [
        (0, S(**{a: (A, ANK, 0.0, 0.1, 0.3), b: (B, ANK, 0.0, 0.1, 0.2)})),
        # (all of it in the first four frames: down, over, head and shoulders gone from where the man is aiming)
        (3, dict(e="hit", h=(0.075 * d, 0.375, -0.03), t=(0.20, -0.40 * d, -0.30), b=(0.12, -0.26 * d, 0.10), eye=(-0.5 * d, 0.9, 5), **{a: (A, ANK, 0.0, 0.55, 0.5), b: (B + 0.20 * d, ANK + 0.12, 0.05, 0.3, 0.2)})),
        (7, dict(e="snap", h=(0.02 * d, 0.40, -0.02), t=(0.22, -0.20 * d, -0.35), b=(0.12, -0.05 * d, 0.05), **{a: (A + 0.24 * d, ANK + 0.09, -0.03, 0.8, 0.4), b: (far + 0.17 * d, ANK, 0.05, 0.05, 0.2)})),
        (12, dict(e="hit", h=(0.05 * d, 0.385, -0.01), t=(0.16, 0.22 * d, -0.50), b=(0.08, 0.14 * d, 0.05), **{a: (far - 0.16 * d, ANK, -0.05, 0.1, 0.4), b: (far + 0.17 * d, ANK, 0.05, 0.05, 0.2)})),
        (18, S(e="io", **{a: (far - 0.16 * d, ANK, -0.05, 0.1, 0.4), b: (far + 0.17 * d, ANK, 0.05, 0.1, 0.2)})),
        (23, dict(e="io")),
    ]
    m = on(n, (0.0, [(0, 1.0 * d), (1, 1.85 * d), (9, 1.85 * d), (13, 0.0), (23, 0.0)]), keys)
    return both(m, [(0, BALL), (4, (-0.055, 0.775, 0.195)), (11, (-0.055, 0.765, 0.195)), (18, BALL), (23, BALL)]).out()


@qb("qbDodgeL", "juke1L", "Quarterback slips him to the left", tags=["dodge"])
def _():
    return dodge(1)


@qb("qbDodgeR", "juke1R", "Quarterback slips him to the right", tags=["dodge"])
def _():
    return dodge(-1)


@qb("qbDuck", "juke6L", "Quarterback ducks under him", tags=["dodge"])
def _():
    # down under the arm and out the other side to his left, both hands round it, and up again
    P, N = (0.70, ANK, 0.08, 0.05, 0.2), (0.37, ANK, -0.06, 0.15, 0.45)
    m = on(26, (0.0, [(0, 1.0), (1, 1.75), (8, 1.7), (13, 0.0), (25, 0.0)]), [
        (0, S(p=(0.17, ANK, 0.06, 0.1, 0.1), n=(-0.18, ANK, -0.06, 0.1, 0.4))),
        (3, dict(e="hit", h=(0.05, 0.395, -0.07), t=(0.60, -0.24, -0.20), b=(0.26, -0.10, 0.0), eye=(0.3, 0.75, 3), n=(-0.18, ANK, -0.06, 0.2, 0.4), p=(0.44, ANK + 0.05, 0.08, 0.2, 0.3))),
        (7, dict(e="snap", h=(0.02, 0.365, -0.05), t=(0.66, -0.05, -0.15), p=P, n=(0.06, ANK + 0.08, -0.06, 0.5, 0.4))),
        (11, dict(e="io", h=(0.03, 0.36, 0.0), t=(0.64, 0.12, -0.20), p=P, n=N)),
        (18, S(e="snap", h=(0, 0.47, -0.02), t=(0.02, 0.02, -0.55), p=P, n=N)),
        (25, S(e="io", p=P, n=N)),
    ])
    return both(m, [(0, BALL), (3, (-0.03, 0.86, 0.225)), (11, (-0.03, 0.84, 0.235)), (18, BALL), (25, BALL)]).out()


@qb("qbStepUp", "juke4L", "Quarterback steps up in the pocket", tags=["dodge"])
def _():
    # two quick ones up the middle, shoulders squeezed small between two men
    m = on(26, ([(0, 0.8), (3, 2.1), (9, 1.8), (14, 0.0), (25, 0)], 0.0), [
        (0, S(p=(0.15, ANK, 0.08, 0.1, 0.1), n=(-0.17, ANK, -0.08, 0.3, 0.4))),
        (5, dict(e="hit", h=(0.02, 0.40, 0.04), t=(0.40, 0.05, -0.95), b=(0.16, 0, -0.10), p=(0.13, ANK, 0.42, 0.0, 0.1), n=(-0.13, ANK + 0.03, 0.02, 0.8, 0.4))),
        (11, dict(e="snap", h=(0, 0.42, 0.02), t=(0.24, 0.02, -0.85), p=(0.13, ANK, 0.42, 0.2, 0.1), n=(-0.14, ANK, 0.56, 0.0, 0.5))),
        (17, S(e="hit", h=(0, 0.42, -0.05), t=(0.0, 0.06, -0.68), p=(0.16, ANK, 0.74, 0.0, 0.1), n=(-0.16, ANK, 0.56, 0.1, 0.45))),
        (25, S(e="io", p=(0.16, ANK, 0.74, 0.1, 0.1), n=(-0.16, ANK, 0.56, 0.15, 0.45))),
    ])
    return both(m, [(0, BALL), (6, (-0.03, 0.74, 0.185)), (12, (-0.03, 0.74, 0.185)), (18, BALL), (25, BALL)]).out()


@qb("qbSpinOut", "spin1R", "Quarterback spins out of it", tags=["dodge"])
def _():
    # all the way round over his left foot, back to the man, away to his right
    n = 26
    vel = (0.0, [(0, -0.6), (3, -1.7), (12, -1.8), (17, -0.2), (19, 0), (25, 0)])
    turns = [(0, 0.0), (3, 0.7), (13, 5.9), (16, 2 * np.pi), (25, 2 * np.pi)]
    yaw = -k1(turns, n) * -1
    P = Man(n, *vel, 0.0).P
    m = act(n, [(0, S(t=(0.09, 0.03, -0.3))), (4, dict(e="hit", h=(0, 0.40, 0), t=(0.30, 0.16, 0.15), b=(0.18, 0.1, 0.2), eye=(1.5, 0.85, 4))), (11, dict(e="io", h=(0, 0.41, 0), t=(0.30, -0.12, 0.1), b=(0.16, 0, 0.2), eye=(2.5, 0.9, 3))),
                (17, S(e="hit", h=(0, 0.40, -0.04), t=(0.10, 0.12, -0.55))), (25, S(e="io"))],
            vel=vel, yaw=[(i, float(v)) for i, v in enumerate(yaw)], tight=1.4, plan=[("n", -2, 2.5, 0.12, -0.02, 0.0), ("p", 0, 5.0, 0.10, 0.02, 0.0), ("n", 7.0, 11.0, 0.10, 0.0, 0.0), ("p", 11.5, 40, 0.14, 0.06, 0.0), ("n", 15.0, 40, 0.14, -0.06, 0.0)], every=9.0)
    return both(m, [(0, BALL), (4, (-0.03, 0.70, 0.18)), (13, (-0.03, 0.70, 0.18)), (19, BALL), (25, BALL)]).out()


OPEN = dict(lp=(-0.55, -0.55, 0.6), rp=(-0.55, -0.55, 0.6))


@qb("whQb", "bxTurned", "Rusher grabs at air and runs on by", tags=["whiff"])
def _():
    # both arms swung through where the quarterback was, nobody in them, and four steps to stop
    m = act(36, [
        (0, dict(h=(0, 0.44, 0.02), t=(0.42, 0, 0), b=(0.12, 0, 0), l=(0.27, 0.84, 0.24), r=(0.27, 0.84, 0.24), lf=(0.2, 0.3, 0.9), rf=(0.2, 0.3, 0.9), le=(1, -0.1, -0.2), re=(1, -0.1, -0.2), eye=(0.6, 0.75, 3), **OPEN)),
        (4, dict(e="hit", h=(0.03, 0.40, 0.05), t=(0.62, -0.16, 0.38), b=(0.20, -0.1, 0.40), r=(-0.02, 0.76, 0.34), rf=(-0.8, 0, 0.6), l=(0.33, 0.70, 0.10), eye=(1.6, 0.8, 2))),
        (11, dict(e="snap", h=(0, 0.375, 0.08), t=(0.95, 0.12, 0.15), b=(0.22, 0.1, 0.15), l=(0.37, 0.86, 0.17), r=(0.34, 0.80, 0.14), lf=(0.4, 0.0, 0.9), rf=(0.3, 0.0, 0.9), eye=(1.8, 0.6, 2.4))),
        (20, dict(e="io", h=(0, 0.42, -0.02), t=(0.34, -0.12, 0.40), b=(0.10, -0.05, 0.25), l=(0.35, 0.80, 0.02), r=(0.33, 0.68, 0.10), eye=(4, 0.9, 1.0))),
        (28, dict(e="io", h=(0, 0.46, 0), t=(0.22, 0, 0.42), b=(0.08, 0, 0.20), l=(0.28, 0.62, 0.10), r=(0.27, 0.62, 0.12), eye=(5, 0.95, -0.6))),
        (35, dict(e="io")),
    ], vel=([(0, 2.7), (8, 2.4), (18, 1.2), (27, 0.25), (30, 0), (35, 0)], 0.0), tight=1.3, plan=[("n", -3, 3, 0.05, 0), ("p", 5.5, 11, 0.07, 0.04), ("n", 14, 19.5, 0.09, 0.06), ("p", 23, 60, 0.11, 0.05), ("n", 28.5, 60, 0.11, -0.03)], every=9.0)
    return m.out()


@qb("whQbLow", "bxTurned", "Rusher dives in and has to catch himself", tags=["whiff"])
def _():
    # shoulders first at a man who has gone: a hand on the grass, and he pushes himself up again
    m = act(40, [
        (0, dict(h=(0, 0.43, 0.02), t=(0.55, 0, 0), b=(0.12, 0, 0), l=(0.25, 0.80, 0.27), r=(0.25, 0.80, 0.27), lf=(0, 0.2, 1), rf=(0, 0.2, 1), le=(1, 0, -0.2), re=(1, 0, -0.2), eye=(-0.5, 0.7, 3), **OPEN)),
        (5, dict(e="hit", h=(-0.03, 0.335, 0.06), t=(1.12, 0.20, -0.35), b=(0.16, 0.1, -0.30), l=(0.10, 0.82, 0.37), r=(0.32, 0.72, 0.12), eye=(-1.0, 0.45, 2.4))),
        (12, dict(e="io", h=(0, 0.325, 0.03), t=(1.20, -0.12, -0.10), b=(0.14, 0, -0.05), r=(0.37, 0.84, 0.02), eye=(0, 0.35, 1.8))),
        (21, dict(e="io", h=(0, 0.37, 0.0), t=(0.85, 0.10, -0.20), r=(0.36, 0.78, 0.08), l=(0.36, 0.86, 0.22), eye=(-0.8, 0.6, 2))),
        (30, dict(e="io", h=(0, 0.455, 0), t=(0.30, 0, -0.35), b=(0.08, 0, -0.18), l=(0.27, 0.61, 0.10), r=(0.27, 0.61, 0.10), eye=(-4, 0.9, 1))),
        (39, dict(e="io")),
    ], vel=([(0, 2.6), (6, 2.3), (16, 0.9), (24, 0.1), (27, 0), (39, 0)], 0.0), tight=1.3, plan=[("n", -14, -6, 0.05, 0), ("p", -3, 3.5, 0.05, 0), ("n", 7, 13, 0.08, 0.02), ("p", 16.5, 60, 0.10, 0.10), ("n", 24, 60, 0.12, -0.06)], every=9.0)
    # (Two frames of weight on his left hand.)
    g = m.P[14]
    spot = np.array([0.20 + g[0], 0.075, g[1] + 0.40])
    w = [(6, 0), (13, 1), (16, 1), (23, 0)]
    m.hand("p", spot - np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1), [(0, (0.15, -0.35, 0.9))], [(0, (0, -1, -0.2))], [(0, (0.8, 0.2, -0.5))], w)
    return m.out()


# ── throws: the ball leaves at frame 8 ──────────────────────────────────────
HOLD = dict(l=(0.085, 0.79, 0.25), r=(0.155, 0.815, 0.19), lf=(-0.2, 0.7, 0.6), rf=(0, 0.8, 0.4), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0.2), le=(1, -0.3, 0.1), re=(1, -0.2, 0))
COCK = dict(l=(0.10, 0.95, 0.30), lf=(0, 0.3, 0.95), lp=(-0.2, -1, 0), le=(1, 0, 0), r=(0.27, 0.89, -0.15), rf=(0.35, 0.75, -0.5), rp=(0.2, 0.4, 0.9), re=(1, 0.05, -0.35))
AWAY = dict(l=(0.32, 0.72, 0.05), lf=(0, 0, 1), le=(0.9, 0, -0.6), rf=(-0.1, 0.8, 0.55), rp=(0, -0.45, 0.9), re=(1, 0.2, 0.2))
DOWN = dict(rf=(-0.6, -0.75, 0.3), rp=(0.2, -0.3, -0.95), re=(1, 0, 0.5))
REST = dict(l=(0.255, 0.60, 0.09), r=(0.245, 0.60, 0.12), lf=(0, -0.1, 1), rf=(0, -0.1, 1), lp=(-0.9, -0.2, 0), rp=(-0.9, -0.2, 0), le=(0.8, 0, -0.5), re=(0.8, 0, -0.5))
FROM = dict(h=(0, 0.45, -0.03), t=(0.05, 0.05, -0.75), b=(0.02, 0, 0), p=(0.12, ANK, 0.06, 0.1, 0.1), n=(0.17, ANK, -0.08, 0.1, 0.5), eye=(0, 0.95, 6), **HOLD)


@qb("thBullet", "thOver", "A bullet, and he follows it", tags=["bullet"])
def _():
    # a long hard step, arm whipped flat, and his back leg comes right through after it
    return act(38, [(0, FROM),
        (3, dict(e="snap", h=(-0.06, 0.40, -0.10), t=(-0.03, 0.17, -0.88), b=(-0.08, 0.07, -0.20), p=(0.10, ANK + 0.13, 0.20, 0.2, 0.2), eye=(0, 0.92, 6), **{**COCK, "r": (0.265, 0.91, -0.02)})),
        (5, dict(e="io", p=(0.13, ANK, 0.34, 0, 0.05), h=(-0.02, 0.405, -0.02), t=(0.08, 0.06, -0.50), b=(0.0, 0.0, 0.0), r=(0.275, 0.96, 0.03), rf=(0.2, 0.85, -0.2), rp=(0.1, 0.2, 0.95), l=(0.20, 0.88, 0.22))),
        (8, dict(e="lin", h=(0.02, 0.405, 0.10), t=(0.28, -0.10, -0.06), b=(0.12, -0.08, 0.26), n=(0.15, ANK + 0.03, -0.12, 0.9, 0.2), r=(0.255, 0.96, 0.19), **AWAY)),
        (15, dict(e="io", h=(0.03, 0.395, 0.16), t=(0.70, -0.10, 0.46), b=(0.28, -0.08, 0.45), n=(0.14, ANK + 0.20, 0.02, 1.0, 0.1), r=(0.08, 0.76, 0.38), l=(0.35, 0.76, 0.03), eye=(0, 0.85, 6), **DOWN)),
        (23, dict(e="io", h=(0, 0.42, 0.22), t=(0.56, 0.06, 0.48), n=(0.15, ANK, 0.44, 0.0, 0.1), p=(0.13, ANK, 0.34, 0.5, 0.05), r=(0.18, 0.76, 0.31))),
        (31, dict(e="io", h=(0, 0.46, 0.30), t=(0.18, 0, 0.12), b=(0.08, 0, 0.05), p=(0.15, ANK, 0.34, 0.1, 0.2), **REST)), (37, dict(e="io"))], tight=1.35).out()


@qb("thLob", "thTouch", "A lob, up over everybody", tags=["lob"])
def _():
    # leaning right back, front knee up, the arm straight up over the top: it goes to the sky
    return act(40, [(0, FROM),
        (3, dict(e="hit", h=(-0.05, 0.41, -0.12), t=(-0.28, 0.20, -0.70), b=(-0.16, 0.10, -0.16), p=(0.11, ANK + 0.20, 0.20, 0.4, 0.1), eye=(0, 1.5, 5), **{**COCK, "r": (0.24, 0.91, -0.07)})),
        (8, dict(e="inn", h=(-0.02, 0.475, -0.10), t=(-0.26, 0.12, -0.05), b=(-0.10, 0.10, 0.20), p=(0.09, ANK + 0.32, 0.27, 0.3, 0.0), n=(0.17, ANK + 0.02, -0.08, 0.35, 0.4), r=(0.10, 1.19, 0.10), eye=(0, 1.9, 5), **AWAY)),
        (12, dict(e="hit", h=(-0.02, 0.49, -0.09), t=(-0.20, 0.10, 0.10), b=(-0.04, 0.06, 0.25), r=(0.08, 1.20, 0.15), rf=(-0.1, 0.35, 0.95), rp=(0, -0.95, 0.25), l=(0.30, 0.66, 0.04))),
        (19, dict(e="io", p=(0.10, ANK + 0.27, 0.24, 0.45, 0.0), eye=(0, 1.7, 5))),
        (25, dict(e="io", h=(0, 0.45, -0.01), t=(0.08, 0.02, 0), b=(0.04, 0, 0.05), p=(0.14, ANK, 0.16, 0, 0.1), n=(0.17, ANK, -0.08, 0.4, 0.4), r=(0.22, 0.88, 0.22), rf=(0, 0.5, 0.85), rp=(-0.4, -0.7, 0.5))),
        (33, dict(e="io", h=(0, 0.47, 0.02), eye=(0, 1.1, 6), **REST)), (39, dict(e="io"))], tight=1.3).out()


@qb("thFloat", "thTouch", "Drops it in the bucket", tags=["touch"])
def _():
    # soft: hardly a wind-up, up on his toes, and the hand left hanging out there
    return act(38, [(0, FROM),
        (3, dict(e="hit", h=(-0.03, 0.42, -0.06), t=(0.0, 0.12, -0.75), b=(-0.05, 0.04, -0.14), p=(0.11, ANK + 0.06, 0.16, 0.2, 0.1), eye=(0, 1.1, 6), l=(0.07, 0.80, 0.27), r=(0.22, 0.90, -0.02), rf=(0.1, 0.9, -0.2), rp=(0, 0.2, 1), re=(1, -0.1, 0.1))),
        (5, dict(e="io", p=(0.13, ANK, 0.24, 0, 0.05))),
        (8, dict(e="inn", h=(0, 0.50, 0.05), t=(0.10, -0.04, 0.05), b=(0.04, 0, 0.25), p=(0.13, ANK, 0.24, 0.35, 0.05), n=(0.16, ANK + 0.05, -0.08, 0.95, 0.2), r=(0.13, 1.09, 0.22), l=(0.13, 0.72, 0.20), lf=(-0.5, 0.4, 0.75), rf=(0, 0.8, 0.6), rp=(0, -0.6, 0.8), re=(1, 0, 0.2))),
        (12, dict(e="hit", h=(0, 0.505, 0.08), t=(0.14, -0.06, 0.15), b=(0.06, 0, 0.30), r=(0.11, 1.01, 0.33), rf=(0, -0.45, 0.9), rp=(0, -0.9, -0.45))),
        (20, dict(e="io", h=(0, 0.48, 0.07), p=(0.13, ANK, 0.24, 0.1, 0.05), r=(0.12, 0.95, 0.31))),
        (29, dict(e="io", h=(0, 0.465, 0.08), t=(0.12, 0, 0.05), b=(0.05, 0, 0.05), n=(0.17, ANK, -0.06, 0.2, 0.2), **REST)), (37, dict(e="io"))], tight=1.3).out()


@qb("thJump", "thDeep", "Jumps and throws", tags=["jump"])
def _():
    # up off both feet to see over the line, and down again after it has gone
    return act(36, [(0, FROM),
        (3, dict(e="hit", h=(-0.02, 0.385, -0.03), t=(0.14, 0.08, -0.66), b=(0.05, 0.04, -0.20), p=(0.13, ANK, 0.06, 0.2, 0.1), n=(0.16, ANK, -0.08, 0.3, 0.4), **{**COCK, "l": (0.13, 0.82, 0.28), "r": (0.25, 0.90, -0.08)})),
        (8, dict(e="io", h=(0, 0.605, 0.0), t=(0.02, -0.06, 0.0), b=(0.04, -0.04, 0.34), p=(0.13, ANK + 0.18, 0.10, 0.9, 0.1), n=(0.14, ANK + 0.12, -0.14, 1.1, 0.2), r=(0.14, 1.12, 0.19), **AWAY)),
        (12, dict(e="io", h=(0.02, 0.575, 0.03), t=(0.30, -0.08, 0.36), b=(0.20, -0.05, 0.36), p=(0.16, ANK + 0.12, 0.13, 0.6, 0.2), n=(0.17, ANK + 0.12, -0.16, 1.1, 0.2), r=(0.05, 0.74, 0.36), l=(0.36, 0.78, 0.02), **DOWN)),
        (16, dict(e="inn", h=(0.02, 0.42, 0.05), t=(0.42, 0.0, 0.30), b=(0.16, 0, 0.15), p=(0.18, ANK, 0.12, 0.0, 0.2), n=(0.18, ANK, -0.05, 0.3, 0.3), r=(0.14, 0.68, 0.28), l=(0.34, 0.68, 0.04))),
        (20, dict(e="snap", h=(0, 0.40, 0.04))),
        (28, dict(e="io", h=(0, 0.465, 0.03), t=(0.14, 0, 0.05), b=(0.06, 0, 0.05), n=(0.18, ANK, -0.05, 0.1, 0.3), **REST)), (35, dict(e="io"))], tight=1.4).out()


@qb("thShovel", "thSide", "Shovels it out from under a man", tags=["hot"])
def _():
    # no time: down low and underhand, off the wrong foot
    return act(30, [(0, FROM),
        (3, dict(e="hit", h=(-0.04, 0.385, -0.06), t=(0.28, 0.20, -0.58), b=(0.12, 0.12, -0.22), n=(0.22, ANK, -0.10, 0.1, 0.5), l=(0.24, 0.80, 0.18), lf=(0, 0.5, 0.85), r=(0.28, 0.62, 0.0), rf=(0.1, -0.70, 0.70), rp=(-0.15, 0.55, 0.8), re=(0.8, 0, -0.6))),
        (8, dict(e="inn", h=(0.0, 0.365, 0.07), t=(0.50, 0.22, 0.0), b=(0.14, 0.08, 0.20), n=(0.16, ANK, 0.26, 0.0, 0.2), p=(0.13, ANK, 0.06, 0.6, 0.1), l=(0.33, 0.80, 0.06), r=(0.20, 0.70, 0.36), rf=(0, 0.2, 1), rp=(-0.3, 0.92, 0.2), re=(1, -0.2, -0.2), le=(0.9, 0, -0.6))),
        (12, dict(e="hit", h=(0.02, 0.38, 0.10), t=(0.46, 0.24, 0.30), b=(0.10, 0.05, 0.25), r=(0.12, 0.84, 0.37), rf=(-0.1, 0.8, 0.6), rp=(-0.3, 0.55, -0.75))),
        (22, dict(e="io", h=(0, 0.45, 0.12), t=(0.18, 0, 0.05), b=(0.06, 0, 0), p=(0.15, ANK, 0.06, 0.2, 0.2), **REST)), (29, dict(e="io"))], tight=1.4).out()


@qb("thNoLook", "thQuick", "Looks one way, throws the other", tags=["look"])
def _():
    # eyes and chin stay on the man over there. The arm knows where it is going
    return act(32, [(0, {**FROM, "eye": (4, 0.95, 4)}),
        (3, dict(e="hit", h=(-0.03, 0.42, -0.06), t=(0.06, 0.16, -0.62), b=(0.0, 0.08, -0.10), p=(0.16, ANK + 0.05, 0.12, 0.2, 0.3), eye=(6, 0.95, 2.5), **{**COCK, "l": (0.20, 0.72, 0.22), "r": (0.27, 0.88, -0.06)})),
        (5, dict(e="io", p=(0.18, ANK, 0.17, 0, 0.35))),
        (8, dict(e="inn", h=(0.03, 0.45, 0.02), t=(0.10, -0.12, 0.10), b=(0.04, -0.10, 0.30), n=(0.17, ANK, -0.08, 0.6, 0.4), r=(0.25, 0.92, 0.20), **{**AWAY, "l": (0.29, 0.62, 0.05)})),
        (12, dict(e="hit", h=(0.04, 0.44, 0.03), t=(0.12, -0.16, 0.20), b=(0.06, -0.08, 0.30), r=(0.14, 0.78, 0.38), rf=(-0.35, -0.45, 0.85), rp=(0.1, -0.85, -0.5))),
        (19, dict(e="io", r=(0.17, 0.74, 0.33))),
        (25, dict(e="io", h=(0, 0.465, 0), t=(0.10, 0, 0.0), b=(0.04, 0, 0.05), n=(0.17, ANK, -0.08, 0.1, 0.4), eye=(1.5, 0.95, 5), **REST)), (31, dict(e="io"))], tight=1.35).out()


@qb("thHit", "thBack", "Hit just as he lets it go", ground=True, tags=["hit"])
def _():
    # it is gone, and so is he: folded up in the middle and driven back three steps
    vel = ([(0, 0.0), (7, 0.0), (10, -1.7), (15, -1.5), (24, -0.2), (27, 0), (41, 0)], 0.0)
    return on(42, vel, [(0, {**FROM, "p": (0.12, ANK, 0.06, 0.1, 0.1), "n": (-0.17, ANK, -0.08, 0.1, 0.5)}),
        (3, dict(e="snap", h=(-0.04, 0.42, -0.07), t=(-0.03, 0.16, -0.62), b=(-0.06, 0.06, -0.16), p=(0.11, ANK + 0.10, 0.16, 0.3, 0.2), n=(-0.17, ANK, -0.08, 0.1, 0.5), **{**COCK, "r": (0.26, 0.89, -0.05), "l": (0.10, 0.90, 0.29)})),
        (8, dict(e="lin", h=(0.01, 0.46, 0.0), t=(0.04, -0.06, 0.0), b=(0.02, -0.04, 0.22), p=(0.13, ANK, 0.18, 0, 0.1), n=(-0.16, ANK, -0.08, 0.5, 0.3), r=(0.16, 1.03, 0.17), **{**AWAY, "l": (0.26, 0.80, 0.17)})),
        # (hips back, head and arms left where they were)
        (13, dict(e="io", h=(0.0, 0.40, -0.10), t=(0.66, 0.10, 0.16), b=(0.36, 0.05, 0.15), p=(0.13, ANK + 0.10, 0.12, -0.3, 0.1), n=(-0.16, ANK, -0.20, 0.5, 0.3), r=(0.24, 0.98, 0.34), l=(0.28, 0.96, 0.31), rf=(0.1, -0.1, 1), lf=(0.1, -0.1, 1), rp=(-0.2, -0.95, 0), lp=(-0.2, -0.95, 0), eye=(0, 0.6, 3))),
        (19, dict(e="io", h=(0.0, 0.395, -0.03), t=(0.35, -0.18, 0.05), b=(0.22, -0.1, 0.05), p=(0.15, ANK, -0.52, 0.3, 0.2), n=(-0.16, ANK + 0.07, -0.42, 0.3, 0.3), r=(0.36, 0.90, 0.18), l=(0.37, 0.92, 0.13), rf=(0.5, 0.1, 0.85), lf=(0.5, 0.1, 0.85))),
        (24, dict(e="io", h=(0, 0.40, 0.0), t=(0.40, 0.05, 0.05), b=(0.14, 0, 0), p=(0.16, ANK, -0.52, 0.1, 0.2), n=(-0.17, ANK, -0.78, 0.4, 0.3), eye=(0, 0.85, 5))),
        (34, dict(e="io", h=(0, 0.46, 0.0), t=(0.22, 0, 0.05), b=(0.08, 0, 0), n=(-0.17, ANK, -0.78, 0.2, 0.3), **REST)), (41, dict(e="io"))], tight=1.35).out()


@qb("thHitSide", "thBack", "Hit from the side as he throws", ground=True, tags=["hit"])
def _():
    # clipped on his right shoulder: spun half away and staggering off to his left
    vel = (0.0, [(0, 0.0), (7, 0.0), (10, 1.18), (16, 0.96), (24, 0.1), (27, 0), (39, 0)])
    return on(40, vel, [(0, {**FROM, "p": (0.12, ANK, 0.06, 0.1, 0.1), "n": (-0.17, ANK, -0.08, 0.1, 0.5)}),
        (3, dict(e="snap", h=(-0.05, 0.42, -0.06), t=(0.0, 0.17, -0.58), b=(-0.03, 0.06, -0.12), p=(0.11, ANK + 0.06, 0.12, 0.2, 0.2), n=(-0.17, ANK, -0.08, 0.1, 0.5), **{**COCK, "r": (0.26, 0.89, -0.05), "l": (0.10, 0.90, 0.29)})),
        (8, dict(e="lin", h=(0.03, 0.45, 0.0), t=(0.10, -0.18, 0.0), b=(0.06, -0.12, 0.20), p=(0.13, ANK, 0.15, 0, 0.1), n=(-0.17, ANK, -0.08, 0.5, 0.3), r=(0.19, 1.00, 0.18), **{**AWAY, "l": (0.29, 0.80, 0.14)})),
        (13, dict(e="io", h=(0.08, 0.41, 0.0), t=(0.22, 0.38, 0.40), b=(0.14, 0.24, 0.25), n=(-0.10, ANK + 0.10, -0.06, 0.6, 0.2), r=(0.16, 0.86, 0.34), rf=(0, 0.2, 1), l=(0.37, 0.84, 0.12), lf=(0.4, 0.3, 0.8), eye=(0, 0.8, 4))),
        (19, dict(e="io", h=(0.03, 0.39, 0.02), t=(0.36, -0.34, 0.45), b=(0.12, -0.16, 0.2), n=(0.13, ANK, 0.02, 0.0, 0.2), p=(0.37, ANK + 0.08, 0.10, 0.4, 0.2), r=(0.33, 0.76, 0.14), rf=(0.4, -0.1, 0.9), l=(0.30, 0.69, 0.16))),
        (26, dict(e="io", h=(0.03, 0.39, 0.0), t=(0.34, 0.06, 0.20), b=(0.10, 0, 0.1), p=(0.54, ANK, 0.08, 0.0, 0.3), n=(0.13, ANK, 0.02, 0.4, 0.2))),
        (32, dict(e="io", h=(0, 0.455, 0.0), t=(0.18, 0, 0.05), b=(0.06, 0, 0), n=(0.17, ANK, 0.0, 0.1, 0.3), **REST)), (39, dict(e="io"))], tight=1.35).out()


def running(id_, n, keys, lift=0.06):
    """Running legs, and from the waist up what `keys` say."""
    r = astand.goRun()
    b = act(n, keys, tight=1.35)
    i = np.arange(n) % len(r["q"])
    o = Man(n, 0.0)
    o.q, o.h = b.q.copy(), r["h"][i].copy()
    low = [0] + [ID[x + s] for x in ("thigh", "shin", "foot", "toe") for s in "pn"]
    o.q[:, low] = r["q"][i][:, low]
    o.h[:, 1] += lift * np.exp(-((np.arange(n) - 7.5) / 3.0) ** 2)
    return o.out(c_=np.zeros(n, int))


def onrun(way):
    # way 1: to his right, off his front foot, a flick past his ear. −1: to his left, all of it from round his own shoulders
    if way > 0:
        keys = [(0, dict(t=(0.10, 0.0, -0.15), b=(0.10, 0, -0.15), eye=(0.5, 0.95, 6), **HOLD)),
                (3, dict(e="hit", t=(0.05, 0.10, -0.10), b=(0.0, 0.14, -0.50), l=(0.10, 0.74, 0.23), lf=(-0.6, 0.4, 0.7), r=(0.27, 0.93, -0.06), rf=(0.2, 0.9, -0.3), rp=(0.1, 0.3, 0.95), re=(1, 0, -0.1))),
                (8, dict(e="inn", b=(0.10, 0.10, 0.10), r=(0.20, 1.04, 0.22), l=(0.12, 0.71, 0.20), rf=(0, 0.8, 0.6), rp=(0, -0.5, 0.85), re=(1, 0.1, 0.2))),
                (12, dict(e="hit", b=(0.16, 0.06, 0.28), r=(0.15, 0.86, 0.38), rf=(-0.2, -0.5, 0.85), rp=(0.1, -0.85, -0.5))),
                (18, dict(e="io", r=(0.18, 0.78, 0.33))), (27, dict(e="io", b=(0.10, 0, 0), eye=(0, 0.95, 6), **REST))]
    else:
        keys = [(0, dict(t=(0.10, 0.0, 0.0), b=(0.10, 0, 0.10), eye=(0, 0.95, 6), **HOLD)),
                (3, dict(e="hit", b=(-0.08, -0.05, -0.62), l=(0.17, 0.92, 0.27), lf=(0, 0.4, 0.9), lp=(-0.3, -0.9, 0), le=(1, 0, 0), r=(0.24, 0.94, -0.12), rf=(0.2, 0.85, -0.45), rp=(0.2, 0.35, 0.9), re=(1, 0.05, -0.35))),
                (8, dict(e="inn", b=(0.16, -0.26, 0.42), r=(0.09, 1.13, 0.17), l=(0.35, 0.74, 0.0), lf=(0.2, 0, 1), le=(0.9, 0, -0.6), rf=(-0.2, 0.85, 0.5), rp=(0, -0.45, 0.9), re=(1, 0.25, 0.2))),
                (12, dict(e="hit", b=(0.36, -0.16, 0.62), r=(0.03, 0.73, 0.35), l=(0.36, 0.78, -0.02), **DOWN)),
                (18, dict(e="io", r=(0.07, 0.72, 0.33), b=(0.24, -0.08, 0.40))), (27, dict(e="io", b=(0.10, 0, 0), **REST))]
    return keys


@qb("thRunFlick", "thRunR", "On the move to his right, a flick", tags=["run"])
def _():
    return running("r", 28, onrun(1), 0.03)


@qb("thRunWhip", "thRunL", "On the move to his left, right round himself", tags=["run"])
def _():
    return running("l", 28, onrun(-1), 0.09)


@qb("thAwayHigh", "thAway", "Throws it away, over the bench", tags=["away"])
def _():
    # nobody there: leans back and slings it, side arm, up into the seats. The hand stays up: that's that
    return running("a", 30, [(0, dict(t=(0.10, 0.0, -0.10), b=(0.08, 0, -0.10), eye=(-2, 1.0, 5), **HOLD)),
        (3, dict(e="hit", b=(-0.06, 0.24, -0.55), l=(0.24, 0.74, 0.20), lf=(0, 0.3, 0.95), r=(0.35, 0.76, -0.10), rf=(0.6, 0.35, -0.5), rp=(-0.1, 0.5, 0.85), re=(0.9, -0.1, -0.5))),
        (8, dict(e="inn", b=(-0.10, 0.22, 0.10), l=(0.30, 0.66, 0.04), le=(0.9, 0, -0.6), r=(0.36, 0.98, 0.16), rf=(0.5, 0.7, 0.5), rp=(-0.3, -0.3, 0.9), re=(0.9, -0.4, 0.1), eye=(-3, 1.4, 5))),
        (12, dict(e="hit", b=(-0.04, 0.10, 0.32), r=(0.20, 1.09, 0.25), rf=(-0.2, 0.85, 0.5), rp=(-0.5, -0.5, -0.7))),
        (19, dict(e="io", r=(0.22, 1.02, 0.24), eye=(-2, 1.2, 5))), (29, dict(e="io", b=(0.10, 0, 0), eye=(0, 0.9, 6), **REST))], 0.02)


# ── selling it ──────────────────────────────────────────────────────────────
BACK = {k: HOLD[k] for k in HOLD}


@qb("qbPumpBig", "qbPump", "A pump with all of his arm", tags=["pump"])
def _():
    # the whole throw, step and shoulders and all, but the ball stops by his ear and comes home
    m = act(30, [(0, FROM),
        (5, dict(e="io", h=(-0.05, 0.42, -0.10), t=(-0.03, 0.17, -0.82), b=(-0.06, 0.07, -0.20), p=(0.12, ANK + 0.12, 0.14, 0.3, 0.1), **{**COCK, "r": (0.26, 0.86, -0.06), "rf": (0.2, 0.85, -0.3)})),
        (14, dict(e="lin", h=(0.02, 0.405, 0.09), t=(0.24, -0.08, -0.20), b=(0.11, -0.04, 0.12), p=(0.13, ANK, 0.28, 0, 0.05), n=(0.16, ANK, -0.09, 0.7, 0.3), l=(0.24, 0.76, 0.18), lf=(0, 0.1, 1), le=(0.9, 0, -0.5), r=(0.22, 0.97, 0.13), rf=(-0.1, 0.85, 0.5), rp=(0, -0.2, 0.98), re=(1, 0.1, 0.2))),
        (16, dict(e="io")),
        (24, {**FROM, "e": "io", "p": (0.13, ANK, 0.20, 0.0, 0.1), "h": (0, 0.42, 0.0)}), (29, dict(e="io", h=(0, 0.45, 0.02)))], tight=1.45)
    return both(m, [(0, BALL), (29, BALL)], [(0, 0), (16, 0), (24, 1), (29, 1)]).out()


@qb("qbPumpShort", "qbPump", "A quick pump, shoulders only", tags=["pump"])
def _():
    # chest and front shoulder snap round, elbows in: just enough
    m = act(20, [(0, S()), (3, dict(e="hit", h=(-0.02, 0.41, -0.05), t=(0.0, 0.10, -0.85), b=(-0.02, 0.04, -0.20))),
        (7, dict(e="hit", h=(0.02, 0.40, 0.05), t=(0.34, -0.08, -0.05), b=(0.16, -0.05, 0.28), p=(0.17, ANK, 0.15, 0.0, 0.1), eye=(0.8, 0.95, 5))), (9, dict(e="io")), (15, S(e="snap", p=(0.17, ANK, 0.09, 0.05, 0.1))), (19, dict(e="io"))], tight=1.6)
    return both(m, [(0, BALL), (3, (-0.13, 0.86, 0.17)), (7, (-0.075, 0.95, 0.25)), (10, (-0.075, 0.94, 0.25)), (16, BALL), (19, BALL)]).out()


def lookoff(d):
    n = 34
    m = act(n, [(0, S()), (6, dict(e="hit", h=(0.03 * d, 0.43, 0.0), t=(0.12, -0.10 * d, -0.62 + 0.55 * d), b=(0.05, -0.04 * d, 0.22 * d), p=(0.17, ANK, 0.05, 0.1, 0.1 + 0.25 * d), eye=(6 * d, 0.95, 3))), (15, dict(e="io", h=(0.035 * d, 0.44, 0.01))),
        # (and back the other way in a blink)
        (22, dict(e="snap", h=(-0.03 * d, 0.415, -0.02), t=(0.10, 0.10 * d, -0.70 - 0.22 * d), b=(0.05, 0.05 * d, -0.12 * d), p=(0.17, ANK, 0.07, 0.1, 0.1), eye=(-3.5 * d, 0.95, 4))), (27, S(e="io")), (33, dict(e="io"))], tight=1.35)
    return both(m, [(0, BALL), (6, (-0.075, 0.82, 0.21)), (15, (-0.075, 0.81, 0.21)), (22, (-0.09, 0.80, 0.20)), (28, BALL), (33, BALL)]).out()


@qb("qbLookL", "qbPump", "Looks a man off to the left", tags=["look"])
def _():
    return lookoff(1)


@qb("qbLookR", "qbPump", "Looks a man off to the right", tags=["look"])
def _():
    return lookoff(-1)


# ── giving himself up ───────────────────────────────────────────────────────
@qb("slideTuck", "slide", "Slides feet first, ball held high", ground=True, tags=["slide"])
def _():
    # one leg folded under him, the other out in front, sat back on his hip, free hand up behind for balance
    n = 44
    P = dict(rf=(-0.55, 0.7, 0.45), rp=(-0.4, 0.3, -0.87), re=(0.95, -0.5, -0.3))
    vel = ([(0, 2.9), (6, 2.8), (12, 2.2), (22, 0.8), (31, 0.05), (33, 0), (43, 0)], 0.0)
    m = act(n, [
        (0, dict(h=(0, 0.46, 0), t=(0.16, 0, 0), b=(0.10, 0, 0), p=(0.09, 0.14, 0.12, 0.3, 0.0), n=(0.10, ANK + 0.02, 0.0, 0.5, 0.05), l=(0.26, 0.70, 0.08), r=(0.15, 0.74, 0.17), eye=(0, 0.9, 6), **P)),
        (8, dict(e="io", h=(0, 0.33, -0.04), t=(-0.35, 0.10, 0.10), b=(0.10, 0.05, 0), p=(0.10, 0.17, 0.42, -0.35, 0.05), n=(0.13, 0.10, 0.18, 0.7, 0.2), l=(0.38, 0.88, -0.02), lf=(0.6, 0.5, 0.3), lp=(-0.1, -0.7, 0.7))),
        (16, dict(e="io", h=(0, 0.105, -0.08), t=(-0.62, 0.14, 0.15), b=(0.16, 0.05, 0), p=(0.09, 0.105, 0.43, -0.45, 0.05), n=(0.17, 0.075, 0.16, 1.25, 0.5), l=(0.37, 0.92, -0.06), eye=(0, 0.7, 5))),
        (28, dict(e="io", h=(0, 0.095, -0.08), t=(-0.42, 0.08, 0.15), b=(0.24, 0.05, 0), p=(0.09, 0.075, 0.43, -0.40, 0.05), l=(0.36, 0.84, -0.02))),
        (36, dict(e="io", h=(0, 0.095, -0.05), t=(-0.12, 0.05, 0.12), b=(0.26, 0, 0), l=(0.30, 0.66, 0.06), lf=(0.3, -0.4, 0.85), eye=(0.8, 0.8, 5))),
        (43, dict(e="io", t=(-0.08, 0.05, 0.12)))], vel=vel, tight=1.3)
    m.c[:] = 0
    m.c[0:2] = 2
    return m.out()


# ── standing in there ───────────────────────────────────────────────────────
def stand_(n, k, high, turn, bow, wide, lift, ball, looks, sway=0.03, bob=0.02, drift=0.012):
    def f(a):
        K = sum(v * bump(a, x, 0.75) for x, v in looks)
        return dict(h=(sway * s_(a), high + bob * abs(s_(k * a)), -0.01), t=(bow, 0.05 * s_(a) - 0.05 * K, turn + 0.36 * K), b=(0.05, -0.05 * s_(a), 0.10 + 0.12 * K),
                    p=(wide, ANK + lift * up(a, k), 0.07, 0.7 * up(a, k) + 0.1, 0.1), n=(wide, ANK + lift * up(a, k, np.pi), -0.08, 0.7 * up(a, k, np.pi) + 0.1, 0.45), eye=(5 * K, 0.95, 5))
    m = loops(n, f, tight=2.0)
    t = np.arange(n) / n * 2 * np.pi
    return two(m, np.stack([ball[0] + drift * np.sin(t), ball[1] + drift * np.sin(2 * t), np.full(n, ball[2])], 1)).out()


@qb("pkBounce", "pkHold1", "In the pocket, on his toes", tags=["pocket"])
def _():
    return stand_(72, 7, 0.462, -0.55, 0.05, 0.155, 0.055, (-0.10, 0.86, 0.195), ((1.4, 0.8), (3.9, -0.8)), 0.022, 0.034, 0.014)


@qb("pkCalm", "pkHold2", "In the pocket, all the time in the world", tags=["pocket"])
def _():
    # tall and slow: weight from one foot to the other, reading the field
    return stand_(120, 3, 0.478, -0.70, 0.0, 0.20, 0.022, (-0.07, 0.72, 0.205), ((0.9, 1.1), (2.4, 0.3), (4.3, -1.0)), 0.040, 0.012, 0.02)


@qb("pkTight", "pkHold2", "In the pocket, men all round him", tags=["pocket", "heat"])
def _():
    # small: knees bent, chin down, both arms wrapped round it, eyes everywhere
    return stand_(56, 5, 0.392, -0.40, 0.42, 0.185, 0.050, (-0.03, 0.73, 0.180), ((0.8, 0.9), (2.2, -0.8), (4.6, 0.8)), 0.030, 0.022, 0.012)


# ── dropping back: the core's backpedal, and the ground it covers in one round ──────────────────────────────────────────
def drop(id_, open_, stance, high, bounce, bow, wide, lift, heel, push, back):
    n, far = 18, -0.92
    astand.SWING[id_] = astand.SWING["goBack"]
    r = astand.gait(id_, n, far, stance, high, bounce, bow, wide, lift, heel, 0.4, 0.2, coil=0.12, sway=0.02, tip=0.05, back=back, land=0.45, push=push, split=0.06)
    astand.STRIDE.pop(id_, None)
    m = Man(n, 0.0)
    m.q, m.h, m.c = np.array(r["q"], float), np.array(r["h"], float), np.array(r["c"]).astype(int)
    m.q[:, ID["spine"]] = mul(axis(Y, np.full(n, open_)), m.q[:, ID["spine"]])
    t = np.arange(n) / n * 2 * np.pi
    m = two(m, np.stack([-0.08 + 0.022 * np.sin(t), 0.79 + 0.012 * np.sin(2 * t), np.full(n, 0.20)], 1))
    m.head([(i, (0.0, 0.95, 6.0)) for i in range(n)], 0.92)
    return dict(q=m.q, h=m.h, c=m.c, v=(0.0, far * 30 / n))


@qb("dpDeep", "goBack", "Drops back in long strides", tags=["drop"])
def _():
    return drop("dpDeep", -0.55, 0.36, 0.445, 0.030, 0.10, 0.10, 0.13, 0.13, 0.7, 0.02)


@qb("dpQuick", "goBack", "Drops back, feet close to the grass", tags=["drop"])
def _():
    return drop("dpQuick", -0.35, 0.50, 0.425, 0.012, 0.20, 0.13, 0.05, 0.03, 0.35, 0.08)


# ── the snap and the fake ───────────────────────────────────────────────────
@qb("qbSnapHigh", "qbSnap", "Takes a high snap", tags=["snap"])
def _():
    U = dict(lf=(-0.05, 0.85, 0.5), rf=(-0.05, 0.85, 0.5), lp=(-0.7, 0, 0.7), rp=(-0.7, 0, 0.7), le=(1, -0.3, 0.1), re=(1, -0.3, 0.1))
    m = act(18, [(0, dict(h=(0, 0.44, -0.02), t=(0.24, 0, 0), b=(0.12, 0, 0), p=(0.19, ANK, 0.04, 0, 0.3), n=(0.19, ANK, -0.03, 0, 0.3), l=(0.075, 0.88, 0.29), r=(0.075, 0.88, 0.29), eye=(0, 1.0, 4), **U)),
        (5, dict(e="snap", h=(0, 0.505, -0.03), t=(-0.04, 0, 0), b=(0.0, 0, 0), l=(0.075, 1.01, 0.22), r=(0.075, 1.01, 0.22), p=(0.19, ANK, 0.04, 0.35, 0.3), n=(0.19, ANK, -0.03, 0.35, 0.3), eye=(0, 1.3, 3))),
        (13, dict(e="hit", h=(0, 0.45, -0.02), t=(0.08, 0.04, -0.62), b=(0.04, 0, 0), p=(0.17, ANK, 0.07, 0.1, 0.1), n=(0.18, ANK, -0.07, 0.15, 0.45), eye=(0.3, 0.95, 5), **HOLD)), (17, dict(e="io"))], tight=1.7)
    return both(m, [(0, BALL), (17, BALL)], [(0, 0), (7, 0), (13, 1), (17, 1)]).out()


@qb("qbFakeHide", "qbHand", "Fakes it, and hides it on his hip", tags=["fake"])
def _():
    # shows it to the back with one arm, pulls it, and turns away with it behind his leg
    n = 40
    m = act(n, [(0, dict(h=(0, 0.45, 0), t=(0.20, 0, -0.2), b=(0.10, 0, 0), p=(0.17, ANK, 0.05, 0, 0.2), n=(0.17, ANK, -0.05, 0, 0.4), l=(0.10, 0.70, 0.2), r=(0.10, 0.70, 0.22), lp=(-0.7, 0.3, 0.2), rp=(-0.6, 0.6, 0.2), le=(1, -0.3, -0.3), re=(1, -0.3, -0.3), eye=(-1, 0.7, 2))),
        (6, dict(e="hit", h=(-0.04, 0.385, 0.02), t=(0.42, 0.14, -0.62), b=(0.16, 0.05, -0.20), n=(0.23, ANK, 0.06, 0, 0.6), l=(0.30, 0.70, 0.06), lf=(0.1, -0.3, 0.95), r=(0.16, 0.64, 0.36), rf=(0, 0.05, 1), eye=(-1.6, 0.6, 2))),
        (11, dict(e="io")),
        # (down behind his hip, back of his shoulders to them, looking at nothing)
        (18, dict(e="snap", h=(0.02, 0.44, 0.02), t=(0.26, -0.05, 0.42), b=(0.10, 0, 0.15), n=(0.20, ANK, 0.02, 0.2, 0.4), p=(0.17, ANK, 0.09, 0, 0.2), r=(0.245, 0.545, -0.01), rf=(0.0, -0.85, 0.5), rp=(-0.95, 0, 0.1), re=(0.7, 0, -0.7), l=(0.17, 0.66, 0.26), lf=(-0.4, 0.1, 0.9), lp=(-0.5, -0.85, 0), eye=(2.5, 0.75, 4))),
        (29, dict(e="io", h=(-0.01, 0.455, 0.02), t=(0.20, 0.03, 0.36), eye=(1.8, 0.9, 5))),
        (39, dict(e="io", h=(0, 0.465, 0.01), t=(0.12, 0, 0.05), l=(0.10, 0.68, 0.23), r=(0.18, 0.66, 0.18), rf=(-0.1, 0.5, 0.85), lf=(-0.2, 0.5, 0.85), re=(1, -0.2, -0.4), eye=(0.3, 0.95, 5)))], tight=1.4)
    return both(m, [(0, BALL), (39, BALL)], [(0, 0), (30, 0), (37, 1), (39, 1)]).out()


if __name__ == "__main__":
    import pack

    out = {}
    for k, (f, like, title, more) in PACK.items():
        r = dict(f())
        m = dict(q=r["q"], h=r["h"], c=r.get("c_", r["c"]), like=like, name=title, **more)
        if like.startswith(("pk", "go")):
            m["loop"] = True
        if "v" in r:
            m["v"] = r["v"]
        elif "path" in r and np.abs(r["path"]).max() > 1e-6 and not m.get("loop"):
            m["path"] = r["path"]
        out[k] = m
    print(len(out), "moves")
    pack.write("nfl-quarterback", out)
