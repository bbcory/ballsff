"""Two men and the grass. The runner is the first man, the tackler the second; both live in one space whose middle is where
the runner was at the hit and whose front is the way he was going. Contact is in the first frames: the game starts these at
the hit. L = the tackler comes from the runner's left (the game mirrors for the right, ball and all)."""
import hashlib, inspect, os, pickle, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from phys import *

PI2 = np.pi


def pose(n, kind):
    """A shape to go down in."""
    m = Man(n, 0.0)
    m.steps([("p", -9, n + 9, 0.03, 0.0), ("n", -9, n + 9, 0.03, 0.0)])
    tuck = True
    if kind == "curl":  # knees up, head tucked, free hand out to land on
        m.set_foot("p", [(0, (0.09, 0.20, 0.05))], 0.5).set_foot("n", [(0, (-0.08, 0.12, -0.16))], 0.7)
        m.trunk(0.53, 0.0, back=0.45)
        arm = ((0.20, 0.72, 0.24), (0.1, 0.4, 0.9), (-0.2, -0.6, 0.75))
    elif kind == "long":  # stretched out going forward
        m.set_foot("p", [(0, (0.08, 0.10, -0.16))], 0.9).set_foot("n", [(0, (-0.07, 0.05, -0.03))], 0.7)
        m.trunk(0.55, 0.0, back=0.0)
        arm = ((0.17, 0.93, 0.24), (0.1, 0.7, 0.7), (-0.1, -0.7, 0.7))
    elif kind == "sit":  # going over backwards
        m.set_foot("p", [(0, (0.10, 0.20, 0.24))], 0.0).set_foot("n", [(0, (-0.09, 0.12, 0.17))], 0.1)
        m.trunk(0.53, 0.0, back=0.38)
        arm = ((0.27, 0.70, 0.04), (0.6, -0.3, 0.3), (0, -0.9, -0.4))
    elif kind == "split":  # legs taken: one up behind, folded over the hit
        m.set_foot("p", [(0, (0.10, 0.28, -0.22))], 1.2).set_foot("n", [(0, (-0.09, 0.16, -0.20))], 1.0)
        m.trunk(0.53, 0.1, back=0.35)
        arm = ((0.18, 0.86, 0.25), (0.1, 0.5, 0.85), (-0.1, -0.8, 0.5))
    elif kind in ("wrap", "waist", "low"):  # round him: head to the side, back flat, arms closing, legs behind
        tuck = False
        m.set_foot("p", [(0, (0.10, 0.10, -0.15))], 0.8).set_foot("n", [(0, (-0.10, 0.05, 0.02))], 0.5)
        m.trunk(0.53, 0.12, back=0.2)
        y = {"wrap": 0.76, "waist": 0.72, "low": 0.74}[kind]
        for s, x in (("p", 1), ("n", -1)):
            m.arm(s, [(0, (x * 0.075, y, 0.255))], [(0, (-x * 0.75, 0.05, 0.65))], [(0, (-x * 0.6, 0, -0.75))], [(0, (x * 0.85, -0.3, 0.2))])
    m.legs(0.2)
    if tuck:
        m.tuck()
        m.arm("p", [(0, arm[0])], [(0, arm[1])], [(0, arm[2])], [(0, (0.6, -0.3, -0.6))])
    return m


def into(m, *poses):
    """From running to a shape, and on to the next: (pose, keys)…"""
    for p, keys in poses:
        o = pose(m.n, p)
        w = k1(keys, m.n)
        m.q = np.stack([slerp(m.q[:, b], o.q[:, b], w) for b in range(NB)], 1)
    return m


def carrier(n, v=2.0, side=0.0, first="n", yaw=0.0):
    m = Man(n, [(0, v), (n - 1, v)], side, yaw)
    m.steps([(first, -3, 3)], every=9.5)
    m.trunk(0.52, 0.2, back=0.14).legs().tuck().pump()
    return m.look()


def tackler(n, v, where, yaw, bow=0.5, high=0.43, arms="wrap", first="p", wide=0.28, up=0.0):
    """Comes from `where` going the way he faces (yaw), low, arms open and then round."""
    m = Man(n, 0.0, 0.0, yaw, where)
    y = float(yaw)
    m.v = np.tile([np.sin(y) * v, np.cos(y) * v], (n, 1))
    m.P = np.array(where, float) + np.outer(np.arange(n) / 30.0, m.v[0])
    m.sp = np.full(n, v)
    m.steps([(first, -2, 3.5)], every=8)
    m.trunk(high, bow, back=0.18, swing=0.6).legs()
    lo = {"wrap": 0.74, "waist": 0.70, "low": 0.74}[arms]
    for s, x in (("p", 1), ("n", -1)):
        m.arm(s, [(0, (x * wide, lo + up, 0.22)), (3, (x * 0.20, lo + up, 0.27)), (6, (x * 0.07, lo + up, 0.255))], [(0, (0, 0.2, 1)), (6, (-x * 0.75, 0.05, 0.65))], [(0, (-x * 0.95, 0, 0.1)), (6, (-x * 0.6, 0, -0.75))], [(0, (x * 0.8, -0.45, -0.1))])
    return m.look([(0, (0, 0.72, 4))])


def men(*m):
    if len(m) == 1:
        return [m[0].out()]
    return [m[0].out(role="RB")] + [b.out(role=f"LB{i + 1}") for i, b in enumerate(m[1:])]


OFF = lambda c, e=2: [(0, 1), (c, 1), (c + e, 0), (c + e + 1, 0)]


N = 50
ALL = {}


def move(f):
    ALL[f.__name__] = f
    return f


# 1 form tackle, square: shoulder into his middle, arms round, runs his feet, plants him on his back
@move
def tkFront1():
    a = into(carrier(N, 1.5), ("sit", [(0, 0), (2, 0), (8, 1)]))
    b = into(tackler(N, 2.2, (0.03, 0.47), PI2, 0.62, 0.42), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [OFF(1, 1), OFF(1, 1)], [[(0, 0.2), (6, 0.05), (20, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.12), (30, 0.03), (36, 0.006)]],
                            grips=[(1, "handp", 0, "hips", 0.115, 3, 34), (1, "handn", 0, "hips", 0.115, 3, 34)], shoves=[(1, 2, 12, (0, 1.0, -7), None), (0, 2, 8, (0, 1.5, -13), ["hips", "chest", "thighp", "thighn", "neck"])], size=[1, 1.15])


# 2 the big one: up through his chest, off his feet
@move
def tkFront2():
    a = into(carrier(N, 2.1), ("sit", [(0, 0), (1, 0), (6, 1), (20, 1)]))
    b = into(tackler(N, 3.2, (-0.015, 0.52), PI2, 0.44, 0.45, wide=0.2), ("curl", [(0, 0), (3, 0), (10, 0.7)]))
    return fight([a, b], [OFF(1, 1), OFF(1, 1)], [[(0, 0.2), (4, 0.03), (22, 0.03), (32, 0.006)], [(0, 0.4), (8, 0.15), (25, 0.03), (36, 0.006)]],
                            shoves=[(1, 1, 4, (0, 6, -10), None), (0, 2, 5, (0, 9, -44), ["chest", "neck", "armp", "armn", "hips"])], size=[1, 1.3])


# 3 legs taken out: low, and he goes over the top
@move
def tkFront3():
    a = into(carrier(N, 2.4), ("split", [(0, 0), (2, 0), (7, 1), (16, 1), (22, 0.3)]), ("long", [(0, 0), (12, 0), (20, 0.8)]))
    b = into(tackler(N, 2.0, (0.05, 0.50), PI2, 0.95, 0.29, "low"), ("low", [(0, 0), (3, 0), (7, 1)]))
    return fight([a, b], [OFF(1, 1), OFF(1, 1)], [[(0, 0.2), (6, 0.08), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]],
                            grips=[(1, "handp", 0, "shinn", 0.08, 3, 16), (1, "handn", 0, "shinp", 0.08, 3, 16)], shoves=[(0, 2, 7, (0, 2, 7), ["chest", "neck", "armp", "armn"])], size=[1, 1.1])


# 4 from the side, wrapped and rolled
@move
def tkSide1():
    a = into(carrier(N, 2.2), ("curl", [(0, 0), (4, 0), (12, 1)]))
    b = into(tackler(N, 2.6, (0.33, -0.02), -PI2 * 0.40, 0.55, 0.42), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [OFF(1), OFF(2)], [[(0, 0.2), (8, 0.06), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "hips", 0.12, 3, 36), (1, "handn", 0, "hips", 0.12, 3, 36)], shoves=[(1, 2, 8, (-9, 0, 3), None)], size=[1, 1.1])


# 5 side, at the ankles: tripped and stretched out
@move
def tkSide2():
    a = into(carrier(N, 2.7), ("long", [(0, 0), (3, 0), (10, 1)]))
    b = into(tackler(N, 2.4, (0.38, -0.08), -PI2 * 0.36, 1.05, 0.25, "low"), ("low", [(0, 0), (2, 0), (6, 1)]))
    return fight([a, b], [OFF(2), OFF(2)], [[(0, 0.2), (8, 0.09), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.08), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "footn", 0.06, 3, 20), (1, "handn", 0, "footp", 0.06, 3, 20)], size=[1, 1.0])


# 6 side, shoulder through him: knocked sideways off his feet
@move
def tkSide3():
    a = into(carrier(N, 2.2), ("sit", [(0, 0), (2, 0), (9, 0.8)]))
    b = into(tackler(N, 3.3, (0.40, 0.02), -PI2 * 0.52, 0.45, 0.45, wide=0.2), ("curl", [(0, 0), (4, 0), (12, 0.8)]))
    return fight([a, b], [OFF(2, 1), OFF(2, 1)], [[(0, 0.2), (6, 0.04), (30, 0.03), (36, 0.006)], [(0, 0.35), (10, 0.12), (30, 0.03), (36, 0.006)]],
                           shoves=[(1, 1, 5, (-24, 5, 0), None), (0, 2, 5, (-22, 5, 0), ["chest", "neck", "armp", "armn", "hips"])], size=[1, 1.25])


# 7 run down from behind: arms round his waist, slides down his legs, both fall forward
@move
def tkBack1():
    a = into(carrier(N, 2.6), ("long", [(0, 0), (6, 0), (15, 1)]))
    b = into(tackler(N, 2.9, (0.03, -0.33), 0.0, 0.42, 0.46, "waist"), ("waist", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [OFF(3), OFF(2)], [[(0, 0.2), (10, 0.08), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.08), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "hips", 0.125, 2, 12), (1, "handn", 0, "hips", 0.125, 2, 12), (1, "handp", 0, "shinp", 0.08, 13, 34), (1, "handn", 0, "shinn", 0.08, 13, 34)], shoves=[(1, 3, 12, (0, -5, -3), None)], size=[1, 1.0])


# 8 from behind at full stretch: one hand gets a foot
@move
def tkBack2():
    a = into(carrier(N, 2.9), ("long", [(0, 0), (4, 0), (12, 1)]))
    b = into(tackler(N, 3.1, (0.02, -0.60), 0.0, 0.95, 0.30, "low", wide=0.12, up=0.12), ("long", [(0, 0), (3, 0), (8, 1)]))
    return fight([a, b], [OFF(3), OFF(1)], [[(0, 0.2), (10, 0.09), (30, 0.03), (36, 0.006)], [(0, 0.4), (16, 0.2), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "footn", 0.06, 2, 7)], shoves=[(0, 3, 7, (0, -2, -8), ["footn", "shinn"]), (0, 4, 9, (0, -3, 5), ["chest", "neck", "top"])], size=[1, 1.0])


# 9 up on his back and ridden down: a short gain finished the hard way
@move
def tkBack3():
    a = into(carrier(N, 1.4), ("curl", [(0, 0), (10, 0), (18, 1)]))
    a.lean("spine", X, [(0, 0), (6, 0.25), (16, 0.3)])
    b = into(tackler(N, 2.1, (0.09, -0.28), -0.25, 0.22, 0.52, "wrap", up=0.05), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [[(0, 1), (6, 0.5), (9, 0), (49, 0)], OFF(2)], [[(0, 0.25), (12, 0.12), (30, 0.03), (36, 0.006)], [(0, 0.3), (14, 0.12), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "chest", 0.13, 2, 36), (1, "handn", 0, "chest", 0.13, 2, 36)], shoves=[(1, 2, 14, (-3, -3, 3), None)], size=[1, 1.05])


# 10 spun down: caught round the shoulders on the run and swung round
@move
def tkSwing():
    a = into(carrier(N, 2.1), ("sit", [(0, 0), (4, 0), (14, 0.9)]))
    b = into(tackler(N, 1.9, (0.27, 0.16), -PI2 * 0.62, 0.32, 0.47, "wrap"), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [OFF(2), OFF(3)], [[(0, 0.2), (8, 0.07), (30, 0.03), (36, 0.006)], [(0, 0.3), (14, 0.14), (30, 0.03), (36, 0.006)]],
                           grips=[(1, "handp", 0, "chest", 0.13, 2, 30), (1, "handn", 0, "chest", 0.13, 2, 30)], shoves=[(1, 3, 13, (6, -1, 11), None), (1, 9, 18, (5, -5, 0), None)], size=[1, 1.25])


# 11 two of them: one low in front, one high from the other side
@move
def tkGang1():
    a = into(carrier(N, 1.7), ("curl", [(0, 0), (4, 0), (14, 1)]))
    b = into(tackler(N, 2.2, (0.12, 0.46), PI2 * 1.06, 0.6, 0.42), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    c = into(tackler(N, 2.6, (-0.44, -0.05), PI2 * 0.42, 0.35, 0.47, up=0.04), ("wrap", [(0, 0), (5, 0), (10, 1)]))
    return fight([a, b, c], [OFF(1, 1), OFF(1, 1), OFF(3)], [[(0, 0.2), (8, 0.06), (30, 0.03), (36, 0.006)]] + [[(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]] * 2,
                 grips=[(1, "handp", 0, "hips", 0.12, 3, 34), (1, "handn", 0, "hips", 0.12, 3, 34), (2, "handp", 0, "chest", 0.13, 4, 34), (2, "handn", 0, "chest", 0.13, 4, 34)], shoves=[(1, 2, 11, (0, 0, -11), None), (2, 4, 12, (8, -2, -3), None)], size=[1, 1.1, 1.05])


# 12 stood up, fought for it, and brought down slowly backwards
@move
def tkFront4():
    a = into(carrier(N, 0.9), ("curl", [(0, 0), (8, 0.3), (16, 1)]), ("sit", [(0, 0), (14, 0), (22, 0.8)]))
    b = into(tackler(N, 1.3, (0.06, 0.40), PI2 * 0.96, 0.38, 0.47, up=0.03), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [[(0, 1), (3, 0.6), (9, 0.25), (12, 0), (49, 0)], [(0, 1), (2, 0.3), (9, 0.1), (12, 0), (49, 0)]], [[(0, 0.3), (14, 0.16), (30, 0.03), (36, 0.006)], [(0, 0.35), (16, 0.16), (30, 0.03), (36, 0.006)]],
                 grips=[(1, "handp", 0, "chest", 0.13, 2, 34), (1, "handn", 0, "hips", 0.13, 2, 34)], shoves=[(1, 6, 18, (4, -1, -10), None)], size=[1, 1.2])


# 13 the passer from his blind side: ball still up, folded in half
@move
def sack1():
    a = into(carrier(N, 0.3), ("curl", [(0, 0), (4, 0), (12, 1)]))
    b = into(tackler(N, 2.9, (0.10, -0.46), -0.12, 0.5, 0.44, "waist"), ("waist", [(0, 0), (4, 0), (9, 1)]))
    return fight([a, b], [OFF(1), OFF(1, 1)], [[(0, 0.2), (8, 0.06), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]],
                 grips=[(1, "handp", 0, "hips", 0.12, 3, 34), (1, "handn", 0, "hips", 0.12, 3, 34)], shoves=[(1, 1, 7, (0, 0, 14), None)], size=[1, 1.35])


# ── by himself ──────────────────────────────────────────────────────────────
def leap(n, v, shape, high=0.5, bow=0.35, up=1.0, off=3):
    m = carrier(n, v)
    m.trunk([(0, high), (n - 1, high)], [(0, bow), (off, bow + 0.25)], back=0.1).legs().tuck().pump()
    return m


# a runner laid out for the line, ball reaching
@move
def dive1():
    a = into(leap(40, 3.0, "long"), ("long", [(0, 0), (1, 0), (7, 1)]))
    a.arm("n", [(0, (-0.128, 0.735, 0.15)), (5, (-0.128, 0.735, 0.15)), (11, (-0.05, 0.99, 0.23))], [(0, (0.1, 0.9, 0.4))], [(0, (0.3, -0.5, 0.8))], [(0, (-0.7, -0.2, -0.5))], [(0, 0), (4, 0), (9, 1), (39, 1)])
    return fight([a], [OFF(2, 1)], [[(0, 0.4), (18, 0.25), (28, 0.05), (36, 0.01)]], shoves=[(0, 2, 6, (0, 11, 6), None), (0, 2, 6, (0, -5, 10), ["chest", "neck", "top", "armp", "armn"])])


# up and over the pile
@move
def dive2():
    a = into(leap(44, 2.4, "split"), ("split", [(0, 0), (1, 0), (6, 1), (18, 1), (26, 0.2)]), ("long", [(0, 0), (16, 0), (26, 0.8)]))
    return fight([a], [OFF(2, 1)], [[(0, 0.4), (22, 0.25), (32, 0.05), (40, 0.01)]], shoves=[(0, 2, 7, (0, 17, 5), None), (0, 3, 7, (0, -3.5, 8), ["chest", "neck", "top", "armp", "armn"])])


# down over his shoulder, wrapped round the ball
@move
def dive3():
    a = into(leap(42, 2.6, "curl"), ("curl", [(0, 0), (1, 0), (7, 1)]))
    return fight([a], [OFF(2, 1)], [[(0, 0.4), (20, 0.3), (30, 0.06), (38, 0.01)]], shoves=[(0, 2, 6, (0, 6, 4), None), (0, 2, 7, (3, -14, 9), ["chest", "neck", "top", "armn"])])


# a quarterback giving himself up, feet first
@move
def slide():
    a = into(leap(42, 2.6, "sit", 0.47, 0.05), ("sit", [(0, 0), (1, 0), (6, 1)]))
    a.set_foot("p", [(0, (0.09, 0.20, 0.38))], 0.0).set_foot("n", [(0, (-0.08, 0.26, 0.10))], 0.6)
    return fight([a], [OFF(1, 2)], [[(0, 0.4), (30, 0.25), (41, 0.1)]], shoves=[(0, 1, 6, (0, -3, 30), ["hips", "thighp", "thighn", "footp", "shinp", "footn", "shinn"]), (0, 1, 7, (0, -5, -26), ["chest", "neck", "top", "armp", "armn"])], ground_mu=0.35)


def getup(back, n=20):
    """Off the grass in a hurry: from his front, or from his back."""
    m = Man(n, 0.0)
    m.steps([("p", -9, n + 9), ("n", -9, n + 9)])
    if back:
        m.trunk([(0, 0.09), (5, 0.12), (9, 0.26), (13, 0.42), (19, 0.50)], [(0, -1.45), (4, -0.7), (8, 0.35), (12, 0.65), (19, 0.28)], back=[(0, 0.1), (5, 0.45), (12, 0.3), (19, 0.12)])
        m.set_foot("p", [(0, (0.09, 0.05, 0.44)), (6, (0.08, 0.045, 0.14)), (12, (0.06, 0.045, 0.02)), (19, (0.05, 0.05, 0.08))], [(0, 0), (19, 0)])
        m.set_foot("n", [(0, (-0.09, 0.05, 0.42)), (5, (-0.10, 0.06, 0.20)), (10, (-0.09, 0.06, -0.14)), (19, (-0.05, 0.08, -0.22))], [(0, 0), (8, 0.6), (12, 0.9), (19, 0.9)])
        hands = {"p": [(0, (0.24, 0.05, -0.18)), (6, (0.20, 0.35, 0.10)), (12, (0.16, 0.45, 0.25)), (19, (0.17, 0.62, 0.15))], "n": [(0, (-0.24, 0.03, -0.20)), (7, (-0.24, 0.03, -0.16)), (12, (-0.2, 0.40, 0.08)), (19, (-0.18, 0.60, -0.03))]}
    else:
        m.trunk([(0, 0.10), (4, 0.20), (8, 0.34), (12, 0.43), (19, 0.50)], [(0, 1.5), (4, 1.2), (8, 0.95), (12, 0.6), (19, 0.3)], back=[(0, 0.0), (5, 0.1), (19, 0.12)])
        m.set_foot("p", [(0, (0.09, 0.06, -0.48)), (4, (0.10, 0.12, -0.30)), (8, (0.07, 0.045, 0.0)), (19, (0.05, 0.05, 0.05))], [(0, 1.4), (5, 0.8), (8, 0), (19, 0)])
        m.set_foot("n", [(0, (-0.08, 0.06, -0.50)), (6, (-0.08, 0.06, -0.40)), (12, (-0.06, 0.06, -0.30)), (19, (-0.05, 0.12, -0.20))], [(0, 1.4), (8, 1.2), (19, 0.9)])
        hands = {"p": [(0, (0.18, 0.03, 0.24)), (5, (0.17, 0.03, 0.25)), (10, (0.17, 0.25, 0.26)), (19, (0.17, 0.60, 0.14))], "n": [(0, (-0.18, 0.03, 0.24)), (7, (-0.17, 0.03, 0.25)), (12, (-0.18, 0.28, 0.15)), (19, (-0.18, 0.60, -0.03))]}
    m.legs()
    for s, x in (("p", 1), ("n", -1)):
        m.hand(s, hands[s], [(0, (x * 0.2, 0.0, 1.0)), (10, (0, -0.2, 1)), (19, (0, 0.3, 0.9))], [(0, (0, -1, 0)), (8, (0, -1, 0)), (16, (-x, 0, 0))], [(0, (x * 0.7, 0.5, -0.5))])
    return m.look([(0, (0, 0.5, 3))])


def rises(o, t, back, over=7):
    """He gets up from where he landed, t frames in."""
    u = getup(back)
    n = t + u.n
    q, h = np.zeros((n, NB, 4)), np.zeros((n, 3))
    q[: o.n], h[: o.n] = o.q[:n], o.h[:n]
    if n > o.n:
        q[o.n :], h[o.n :] = o.q[-1], o.h[-1]
    up = rot(o.q[t, 0], [0, 1.0, 0]) * (-1 if back else 1)
    yaw = np.arctan2(up[0], up[2])
    at0 = o.h[t] * [1, 0, 1] - rot(axis(Y, np.array(yaw)), u.h[0]) * [1, 0, 1]
    uq = u.q.copy()
    uq[:, 0] = mul(axis(Y, np.full(u.n, yaw)), uq[:, 0])
    uh = rot(axis(Y, np.full(u.n, yaw)), u.h) + at0
    w = ease((np.arange(u.n) + 1) / over)
    q[t:] = np.stack([slerp(q[t:, b], uq[:, b], w) for b in range(NB)], 1)
    h[t:] = h[t:] * (1 - w[:, None]) + uh * w[:, None]
    m = Man.__new__(Man)
    m.n, m.q, m.h, m.c, m.P, m.yaw = n, q, h, np.zeros(n, int), np.zeros((n, 2)), np.zeros(n)
    return [m]


# missed: a tackler flat on his face where the runner was
@move
def miss1():
    b = into(tackler(34, 3.1, (0, 0), 0.0, 0.9, 0.34, "low", wide=0.13, up=0.1), ("long", [(0, 0), (1, 0), (6, 1)]))
    return rises(fight([b], [OFF(1, 1)], [[(0, 0.4), (18, 0.25), (28, 0.06)]], shoves=[(0, 1, 5, (0, -4, 5), None)])[0], 13, False)


# missed: slid off him, rolls through on a shoulder
@move
def miss2():
    b = into(tackler(34, 2.6, (0, 0), 0.0, 0.7, 0.40, "waist"), ("curl", [(0, 0), (2, 0), (9, 1)]))
    return rises(fight([b], [OFF(1, 1)], [[(0, 0.4), (18, 0.25), (28, 0.06)]], shoves=[(0, 1, 6, (13, -5, 0), ["chest", "neck", "top", "armp"]), (0, 2, 7, (-7, 3, 2), ["footp", "footn", "shinp", "shinn"])])[0], 13, False)


# run over: straight back on to his backside, feet in the air
@move
def miss3():
    b = into(tackler(34, 0.8, (0, 0), 0.0, 0.35, 0.45, "wrap"), ("sit", [(0, 0), (1, 0), (6, 1)]))
    return rises(fight([b], [OFF(0, 1)], [[(0, 0.3), (16, 0.16), (28, 0.06)]], shoves=[(0, 0, 4, (3, 5, -27), ["chest", "neck", "top", "armp", "armn"]), (0, 0, 4, (0, 2, -14), ["hips", "thighp", "thighn"])])[0], 14, True)


# stiff-armed: head pushed down and away, goes over sideways
@move
def miss4():
    b = into(tackler(34, 1.8, (0, 0), 0.0, 0.5, 0.43, "wrap"), ("curl", [(0, 0), (2, 0), (10, 0.7)]))
    return rises(fight([b], [OFF(1, 1)], [[(0, 0.3), (18, 0.2), (28, 0.06)]], shoves=[(0, 1, 6, (-17, -9, -13), ["top", "neck", "armp", "chest"])])[0], 15, True)


def cached(moves, file, part, of, wrap=lambda f: [f()]):
    """Only what changed since last time is worked out again (kept outside the repo)."""
    d = os.path.join(REPO, "../source/football/cache")
    os.makedirs(d, exist_ok=True)
    src = open(file, encoding="utf8").read()
    # what a move leans on: the shared scripts, and everything in its file that isn't a move itself
    base = "".join(open(os.path.join(HERE_F, f), encoding="utf8").read() for f in ("kit.py", "phys.py", "act.py")) + re.sub(r"@move\ndef \w+\(\):\n(?:(?: .*)?\n)*", "", src)
    if not file.endswith("tackle.py"):
        base += "".join(inspect.getsource(f) for f in (pose, into, getup, rises))
    out = {}
    for i, (k, f) in enumerate(moves.items()):
        if i % of != part:
            continue
        p = os.path.join(d, f"{k}-{hashlib.sha1((base + inspect.getsource(f)).encode()).hexdigest()[:12]}.pkl")
        if not os.path.exists(p):
            with open(p, "wb") as o:
                pickle.dump(wrap(f), o)
        out[k] = pickle.load(open(p, "rb"))
    return out


def make(part=0, of=1):
    return cached(ALL, __file__, part, of, lambda f: men(*f()))


if __name__ == "__main__":
    # blender -b --python tackle.py -- 1/4 makes a quarter of them
    a = [x for x in sys.argv if re.fullmatch(r"\d+/\d+", x)]
    p, o = map(int, a[0].split("/")) if a else (0, 1)
    save(make(p, o), f"tackle{p}" if a else "tackle")
