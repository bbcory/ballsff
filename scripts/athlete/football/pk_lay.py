"""Pack nfl-lay: tackles out of the corner's dive (ONE ON ONE, run-after.ts). The older ones have a tackler who comes on his feet; after our lunge he stood up again
beside the man for a moment. Here frame 0 is ovLunge laid out in the air, his head goes PAST the man and his shoulder into him, and both go on the way they were running:
a man at ten yards a second doesn't stop where he is hit. The runner is the first man, the corner the second, from his left or from behind (the stage turns it over)."""
from hits import *
from act import *

MOVES = {}
# (Nobody sees them lie longer than this: he is up again 0.85 seconds after the hit.)
LAID = [(0, 0.5), (12, 0.2), (22, 0.07), (31, 0.02), (37, 0.006)]


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def diver(n, v, where, yaw, hit=3, high=((0, 0.46), (6, 0.40), (14, 0.20)), over=((0, 1.12), (6, 1.16), (14, 1.40)), shape="waist", turn=0.0, tip=0.0, close=0.11, lo=0.75):
    """In the air already, chest down and both arms out; from frame `hit` on they close. `v`: speed along his way, keys."""
    s = np.concatenate([[0], np.cumsum(k1(v, n)[:-1] + np.diff(k1(v, n)) / 2) / 30])
    m = Man(n, 0.0, 0.0, yaw, where)
    m.P = np.array(where, float) + np.outer(s, [np.sin(yaw), np.cos(yaw)])
    m.v = np.gradient(m.P, axis=0) * 30
    m.sp = np.hypot(*m.v.T)
    m.steps([], every=8) if False else None
    m.trunk(list(high), list(over), tip=tip, turn=turn, back=0.06, swing=0.1, lean=0.0)
    # (Legs behind him, a little apart, the one higher than the other.)
    co, si = np.cos(yaw), np.sin(yaw)
    for s_, x, y0 in (("p", 1, 0.30), ("n", -1, 0.24)):
        lx, lz, ly = x * 0.09 + 0 * s, k1([(0, -0.42), (8, -0.44), (16, -0.47)], n), k1([(0, y0), (8, y0 - 0.06), (16, 0.10), (n - 1, 0.07)], n)
        m.ank[s_] = np.stack([m.P[:, 0] + co * lx + si * lz, ly, m.P[:, 1] - si * lx + co * lz], 1)
        m.pit[s_], m.fyaw[s_] = np.full(n, 1.15), np.full(n, float(yaw))
    m.c[:] = 0
    m.legs(0.10, 0.992)
    for s_, x in (("p", 1), ("n", -1)):
        m.arm(s_, [(0, (x * 0.20, 1.04, 0.18)), (hit, (x * 0.24, lo + 0.10, 0.30)), (hit + 6, (x * close, lo, 0.30))], [(0, (0, 0.8, 0.6)), (hit + 6, (-x * 0.75, 0.1, 0.65))], [(0, (-x * 0.9, 0, 0.2)), (hit + 6, (-x * 0.6, 0, -0.75))],
              [(0, (x * 0.8, -0.5, -0.2))], [(0, 1), (n - 1, 1)])
    m.look([(0, (0, 0.8, 4)), (hit + 2, (0, 0.5, 3))])
    return limbs(m, shape, [(0, 0), (hit + 11, 1), (n - 1, 1)])


def clear(b, t0, t1):
    """His hands past his helmet, not in it: in the heap the man on top of them pushes them there."""
    return reach(b, ((0, 0), (t0, 0), (t1, 1)), at=(0.25, 0.86, 0.30), up=(-0.1, 0.7, 0.7))


def ball_out(a, t0, t1):
    """The arm with the ball goes out in front of him, the other one to the grass."""
    n = a.n
    a.arm("n", [(0, (-0.128, 0.735, 0.15)), (t0, (-0.128, 0.735, 0.15)), (t1, (-0.09, 1.03, 0.24))], [(0, (0.1, 0.9, 0.4))], [(0, (0.3, -0.5, 0.8))], [(0, (-0.7, -0.2, -0.5))], [(0, 0), (t0, 0), (t1, 1), (n - 1, 1)])
    a.arm("p", [(0, (0.36, 0.90, 0.16))], [(0, (0.5, 0.75, 0.4))], [(0, (0, -0.5, 0.8))], [(0, (0.8, -0.4, -0.4))], [(0, 0), (t0, 0), (t1 + 1, 1), (n - 1, 1)])
    return a


# ── from the side ───────────────────────────────────────────────────────────
@one("tkSide1", "Dive from the side: shoulder into his hip, both arms round his thighs, they go over together and slide", hit=True)
def lySide():
    n = 38
    # (He slides on out of the arms: getting up he would stand in the man under him.)
    a = limbs(runner(n, [(0, 2.9), (3, 2.4), (n - 1, 2.0)], [(0, 0.2), (4, 0.30)], [(0, 0.52), (4, 0.50)]), "split", [(0, 0), (3, 0.3), (9, 0.6), (18, 0.55), (n - 1, 0.55)])
    flung(a, 3, 14, 0.07, ((0.62, 0, 0.78), 1.40), (-0.95, 2.3), low=0.15, snap=1.3)
    b = diver(n, [(0, 3.1), (4, 2.5), (11, 1.6), (15, 0.3), (18, 0)], (0.42, -0.36), -0.62, hit=3)
    a, b = fight([a, b], [PIN(n, 15, 2), PIN(n, 12, 3)], [LAID, LAID], grips=[(1, "handp", 0, "thighp", 0.12, 4, 13), (1, "handn", 0, "thighn", 0.13, 5, 13)], size=[1, 1.15], ground_mu=0.42)
    return [reach(apart(a, 0.35, [(0, 0), (8, 0), (18, 0.8), (37, 1)]), ((0, 0), (12, 0), (22, 1)), at=(0.36, 0.84, 0.14), sides="p", up=(0.5, 0.7, 0.4)), clear(apart(b, 0.20, [(0, 0), (4, 0), (9, 0.6), (22, 1)]), 2, 8)]


@one("tkSide2", "The big one from the side: off both feet, two yards through the air with the corner on his ribs, and they skid", hit=True)
def lyBig():
    n = 38
    a = limbs(runner(n, [(0, 2.8), (3, 2.2), (n - 1, 2.0)], [(0, 0.2), (3, 0.05)], [(0, 0.52)]), "sit", [(0, 0), (2, 0.1), (7, 0.7), (16, 0.3), (n - 1, 0.1)])
    flung(a, 2, 16, 0.20, ((0.18, 0, 0.98), 1.50), (-1.75, 1.75), low=0.15, snap=1.5)
    b = diver(n, [(0, 3.4), (3, 3.0), (12, 2.2), (17, 0.7), (22, 0)], (0.46, -0.24), -0.95, hit=2, high=((0, 0.50), (6, 0.54), (17, 0.26)), over=((0, 1.05), (6, 0.95), (17, 1.35)), lo=0.76)
    a, b = fight([a, b], [PIN(n, 16, 2), PIN(n, 15, 2)], [LAID, LAID], grips=[(1, "handp", 0, "chest", 0.15, 4, 12)], size=[1, 1.35], ground_mu=0.38)
    return [apart(a, 0.26, [(0, 0), (6, 0), (17, 1)]), clear(apart(b, 0.24, [(0, 0), (7, 0), (14, 1)]), 7, 14)]


# ── from behind ─────────────────────────────────────────────────────────────
@one("tkBack1", "Dive from behind, arms round his waist: he drags the man on three steps, his knees go, and he reaches out with the ball", hit=True)
def lyDrag():
    n = 38
    v = [(0, 2.9), (4, 2.0), (12, 1.6), (20, 1.1), (27, 0.2), (31, 0), (n - 1, 0)]
    a = limbs(runner(n, v, [(0, 0.2), (5, 0.42), (13, 0.62), (20, 0.95)], [(0, 0.52), (5, 0.47), (13, 0.43), (20, 0.36)]), "long", [(0, 0), (16, 0), (24, 1), (n - 1, 1)])
    ball_out(a, 13, 21)
    flung(a, 17, 25, 0.03, (X, 0.55), (0, 1.35), low=0.15, snap=1.2)
    b = diver(n, [(0, 3.1), (4, 2.0), (12, 1.6), (20, 1.1), (27, 0.3), (32, 0)], (0.15, -0.55), -0.06, hit=3, high=((0, 0.46), (5, 0.38), (14, 0.27), (22, 0.18)), over=((0, 1.12), (5, 0.98), (14, 1.10), (22, 1.40)))
    a, b = fight([a, b], [PIN(n, 23, 3), PIN(n, 19, 4)], [[(0, 0.45), (22, 0.12), (33, 0.02), (37, 0.006)]] * 2, grips=[(1, "handp", 0, "hips", 0.13, 3, 32), (1, "handn", 0, "hips", 0.13, 3, 32)], size=[1, 1.0], ground_mu=0.45)
    return [apart(a, 0.24, [(0, 0), (14, 0), (25, 1)]), clear(apart(b, 0.24, [(0, 0), (12, 0), (20, 1)]), 9, 15)]


@one("tkFront3", "By the ankle: the corner lands on his belly with a hand round his foot, two long stumbling steps, and he is down full length", hit=True)
def lyAnkle():
    n = 38
    v = [(0, 3.0), (5, 2.5), (13, 2.0), (22, 1.2), (29, 0.2), (33, 0), (n - 1, 0)]
    a = limbs(runner(n, v, [(0, 0.2), (5, 0.55), (10, 0.78), (16, 0.98)], [(0, 0.52), (5, 0.48), (11, 0.44), (16, 0.42)]), "long", [(0, 0), (10, 0), (18, 1), (n - 1, 1)])
    ball_out(a, 9, 18)
    flung(a, 13, 24, 0.06, (X, 0.62), (0, 2.0), low=0.15, snap=1.15)
    b = diver(n, [(0, 3.0), (5, 2.5), (13, 1.9), (18, 0.7), (24, 0)], (0.17, -0.66), -0.05, hit=1, high=((0, 0.44), (5, 0.24), (9, 0.145)), over=((0, 1.14), (5, 1.40), (9, 1.50)), shape="long", close=0.10, lo=1.02)
    a, b = fight([a, b], [PIN(n, 23, 3), PIN(n, 15, 3)], [[(0, 0.4), (24, 0.12), (33, 0.02), (37, 0.006)], LAID], grips=[(1, "handn", 0, "footp", 0.08, 3, 15)], size=[1, 1.0], ground_mu=0.42)
    return [apart(a, 0.22, [(0, 0), (12, 0), (24, 1)]), apart(b, 0.20, [(0, 0), (5, 0), (15, 1)])]


# ── on his feet: he has run him down without a dive (nearly every second tackle) ──────────────────────────────────────────────────────────────────────────
# (As fast as the two of them run, and they go down going on. In all of them the corner ends up BEHIND or beside the man: he gets up first, and his feet must have grass.)
@one("tkSide1", "Run down from the side: arms round his waist, two steps leaning on each other, and they tip over together and slide", hit=True)
def lyWrap():
    n = 38
    a = limbs(runner(n, [(0, 2.9), (6, 2.3), (12, 2.0), (n - 1, 1.7)], [(0, 0.2), (6, 0.34), (12, 0.50)], [(0, 0.52), (6, 0.48), (12, 0.43)]), "split", [(0, 0), (11, 0.1), (18, 0.55), (n - 1, 0.5)])
    flung(a, 11, 20, 0.04, ((0.55, 0, 0.84), 1.30), (-0.70, 2.0), low=0.15, snap=1.2)
    b = comer(n, [(0, 3.0), (6, 2.4), (12, 2.0), (17, 0.8), (22, 0)], (0.29, -0.18), -0.11, [(0, 0.48), (8, 0.42), (18, 0.18)], [(0, 0.40), (8, 0.68), (18, 1.38)], arms="waist", shape="waist", at=(9, 16), up=0.07)
    a, b = fight([a, b], [PIN(n, 18, 2), PIN(n, 13, 3)], [LAID, LAID], grips=[(1, "handp", 0, "hips", 0.13, 3, 15), (1, "handn", 0, "hips", 0.13, 3, 15)], size=[1, 1.1], ground_mu=0.42)
    return [apart(a, 0.30, [(0, 0), (12, 0), (22, 1)]), clear(apart(b, 0.20, [(0, 0), (12, 0), (22, 1)]), 14, 20)]


@one("tkBack3", "Run down from behind: up on his back, arms round his shoulders; he carries him three steps, his legs give, and the man slides off beside him", hit=True)
def lyRide():
    n = 38
    v = [(0, 2.9), (6, 2.2), (14, 1.8), (22, 1.3), (n - 1, 1.0)]
    a = limbs(runner(n, v, [(0, 0.2), (5, 0.48), (12, 0.80), (20, 1.02)], [(0, 0.52), (6, 0.46), (14, 0.41)]), "long", [(0, 0), (15, 0), (23, 1), (n - 1, 1)])
    ball_out(a, 14, 21)
    flung(a, 16, 25, 0.03, (X, 0.52), (-0.15, 1.7), low=0.15, snap=1.2)
    b = comer(n, [(0, 3.0), (6, 2.3), (14, 1.8), (20, 0.9), (26, 0)], (0.08, -0.32), 0.10, [(0, 0.50), (6, 0.60), (14, 0.52), (24, 0.17)], [(0, 0.28), (6, 0.52), (14, 0.85), (24, 1.42)], tip=[(0, 0), (14, 0), (24, 0.25)], shape="wrap", at=(3, 9), up=0.04)
    a, b = fight([a, b], [PIN(n, 23, 3), PIN(n, 16, 3)], [[(0, 0.45), (22, 0.12), (33, 0.02), (37, 0.006)]] * 2, grips=[(1, "handp", 0, "chest", 0.14, 3, 17), (1, "handn", 0, "chest", 0.14, 3, 17)], size=[1, 1.0], ground_mu=0.45)
    return [apart(a, 0.24, [(0, 0), (14, 0), (25, 1)]), clear(apart(b, 0.22, [(0, 0), (12, 0), (24, 1)]), 17, 23)]


@one("tkSwing", "Run down from the side: caught round the chest at full speed, the two of them wheel half round each other and land one behind the other", hit=True)
def lyWheel():
    n = 38
    # (He lets go of him half-way round: they end a body apart, or the man would get up in his arms.)
    a = swung(limbs(runner(n, [(0, 2.9), (5, 2.2), (n - 1, 1.8)]), "split", [(0, 0), (5, 0.2), (11, 0.5), (19, 0.2), (n - 1, 0.2)]), [(0, 0), (3, 0), (18, 1.7), (n - 1, 1.7)])
    flung(a, 7, 19, 0.07, ((-0.45, 0, 0.89), 1.40), (-0.70, 2.55), snap=1.1)
    b = comer(n, [(0, 3.0), (5, 2.3), (11, 1.5), (15, 0.3), (18, 0)], (0.30, -0.08), -0.16, [(0, 0.48), (8, 0.45), (19, 0.17)], [(0, 0.34), (8, 0.20), (19, -0.80)], turn=[(0, 0), (8, 0.6), (19, 1.4)], tip=[(0, 0), (8, 0), (19, 0.35)], shape="sit", at=(8, 17), up=0.04)
    a, b = fight([a, b], [PIN(n, 19, 2), PIN(n, 17, 3)], [LAID, LAID], grips=[(1, "handp", 0, "chest", 0.14, 3, 9), (1, "handn", 0, "chest", 0.14, 3, 9)], size=[1, 1.2], ground_mu=0.42)
    return [apart(a, 0.26, [(0, 0), (8, 0), (19, 1)]), reach(apart(b, 0.20, [(0, 0), (8, 0), (20, 1)]), [(0, 0), (1, 0), (6, 1), (37, 1)])]


# ── two men, and from in front (five on five and TWO ON TWO) ────────────────────────────────────────────────────────────────────────────────────────────
@one("tkGang1", "Two men: one round his waist from behind, the other into his ribs from the far side; he drags them two steps, and all three go down going on", hit=True)
def lyTwo():
    n = 38
    a = limbs(runner(n, [(0, 2.8), (6, 2.0), (13, 1.6), (n - 1, 1.4)], [(0, 0.2), (6, 0.42), (13, 0.68)], [(0, 0.52), (6, 0.47), (13, 0.42)]), "long", [(0, 0), (12, 0), (20, 1), (n - 1, 1)])
    ball_out(a, 13, 20)
    flung(a, 13, 23, 0.03, ((0.96, 0, -0.28), 0.80), (0.10, 1.75), low=0.15, snap=1.2)
    b = comer(n, [(0, 3.0), (6, 2.1), (13, 1.6), (18, 0.6), (23, 0)], (0.13, -0.36), -0.03, [(0, 0.47), (7, 0.38), (16, 0.20)], [(0, 0.42), (7, 0.80), (16, 1.36)], arms="waist", shape="waist", at=(4, 11), up=0.04)
    c = comer(n, [(0, 2.9), (6, 2.0), (14, 1.6), (20, 0.7), (25, 0)], (-0.36, -0.10), 0.16, [(0, 0.49), (8, 0.48), (19, 0.22)], [(0, 0.32), (8, 0.56), (19, 1.34)], at=(9, 17), up=0.05)
    men = fight([a, b, c], [PIN(n, 21, 2), PIN(n, 14, 3), PIN(n, 15, 3)], [LAID] * 3, grips=[(1, "handp", 0, "hips", 0.13, 3, 14), (1, "handn", 0, "hips", 0.13, 3, 14), (2, "handp", 0, "chest", 0.14, 4, 15)], size=[1, 1.05, 1.0], ground_mu=0.42)
    return [apart(men[0], 0.26, [(0, 0), (12, 0), (23, 1)]), clear(apart(men[1], 0.22, [(0, 0), (12, 0), (22, 1)]), 8, 14), clear(apart(men[2], 0.22, [(0, 0), (12, 0), (23, 1)]), 8, 14)]


@one("tkFront3", "From in front at his shins: the man throws himself low, takes both feet away, and he flies over him full length, the ball out", hit=True)
def lyScoop():
    n = 38
    a = limbs(runner(n, [(0, 2.9), (4, 2.4), (n - 1, 1.9)], [(0, 0.2), (4, 0.45)], [(0, 0.52), (4, 0.50)]), "long", [(0, 0), (4, 0.1), (13, 1), (n - 1, 1)])
    ball_out(a, 6, 14)
    flung(a, 4, 18, 0.13, ((0.99, 0, 0.10), 1.08), (-0.05, 2.7), low=0.15, snap=1.25)
    b = comer(n, [(0, 2.4), (4, 1.4), (9, 0.4), (13, 0)], (0.04, 0.66), PI2, [(0, 0.34), (4, 0.24), (9, 0.145)], [(0, 1.00), (4, 1.32), (9, 1.50)], arms="low", shape="long", at=(1, 8))
    a, b = fight([a, b], [PIN(n, 17, 2), PIN(n, 10, 3)], [LAID, LAID], grips=[(1, "handp", 0, "footn", 0.09, 3, 7)], size=[1, 1.1], ground_mu=0.45)
    return [apart(a, 0.24, [(0, 0), (6, 0), (17, 1)]), apart(b, 0.22, [(0, 0), (4, 0), (12, 1)])]


# ── the lunge that a cut has answered: he comes out of it on his own, the way he was going, and is on his feet again as the rules let him run ────────────────
RUN = dict(e="io", h=(0, 0.50, 0.02), t=(0.42, 0, 0), b=(0.12, 0, 0), l=(0.21, 0.70, 0.20), r=(0.22, 0.66, -0.10), lf=(-0.2, 0.6, 0.7), rf=(0, -0.5, 0.7), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.6, -0.6), re=(0.6, -0.3, -0.8), eye=(0, 0.8, 4))
OUT = dict(e="io", h=(0, 0.44, -0.20), t=(1.16, 0, 0), b=(0.02, 0, 0), l=(0.19, 1.09, 0.18), r=(0.17, 1.10, 0.16), lf=(-0.15, 0.55, 0.82), rf=(-0.15, 0.55, 0.82), lp=(-0.9, 0, 0.2), rp=(-0.9, 0, 0.2), le=(0.7, -0.6, -0.2), re=(0.7, -0.6, -0.2), eye=(0, 0.6, 3))
LEG = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
ALL = lambda n: [(0, 1), (n - 1, 1)]


@one("miss1", "Beaten: lands on his chest with his arms shut on nothing, slides, and springs up off both hands", walk=True)
def lsFace():
    n = 30
    pit = [(0, 1.1), (6, 1.4), (13, 1.4), (19, 0.8), (n - 1, 0.4)]
    return act(n, [(0, dict(OUT)), (5, dict(e="io", h=(0, 0.17, -0.10), t=(1.46, 0, 0), b=(-0.10, 0, 0), l=(0.05, 1.02, 0.20), r=(0.05, 0.98, 0.23), lf=(-0.9, 0.2, 0.3), rf=(-0.9, 0.2, 0.3), lp=(0, -0.5, -0.8), rp=(0, -0.5, -0.8))),
                   (12, dict(e="io", h=(0, 0.145, -0.04), t=(1.45, 0, 0.05), b=(-0.16, 0, 0), l=(0.27, 0.84, 0.16), r=(0.27, 0.82, 0.16), lf=(-0.1, 0.8, 0.5), rf=(-0.1, 0.8, 0.5), lp=(0, -0.4, 0.9), rp=(0, -0.4, 0.9), eye=(0, 0.7, 3))),
                   (18, dict(e="io", h=(0, 0.32, -0.02), t=(1.10, 0, 0), b=(0.05, 0, 0), l=(0.24, 0.78, 0.38), r=(0.24, 0.78, 0.38))), (23, dict(e="io", h=(0, 0.42, 0.02), t=(0.74, 0, 0), b=(0.14, 0, 0), l=(0.25, 0.70, 0.20), r=(0.25, 0.66, 0.02))), (n - 1, dict(RUN))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.25,
               feet=[("p", LEG([(0, 0.10, 0.32, -0.68), (6, 0.12, 0.22, -0.56), (11, 0.12, 0.10, -0.52), (19, 0.10, 0.13, -0.02), (24, 0.09, 0.12, -0.10), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, ALL(n)),
                     ("n", LEG([(0, 0.10, 0.34, -0.60), (6, 0.12, 0.30, -0.52), (12, 0.12, 0.16, -0.50), (18, 0.10, 0.10, -0.34), (24, 0.09, 0.20, 0.10), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, ALL(n))]).out()


@one("miss2", "Beaten: goes over his shoulder out of the lunge, once right round, and comes up running", walk=True)
def lsRoll():
    # (His eyes go round with him: held on a spot in front of him his head would flip over half-way.)
    n = 34
    tuck = dict(l=(0.20, 0.72, 0.30), r=(0.20, 0.70, 0.30), lf=(-0.7, 0.2, 0.6), rf=(-0.7, 0.2, 0.6), lp=(-0.2, -0.6, -0.7), rp=(-0.2, -0.6, -0.7), le=(0.8, -0.4, 0), re=(0.8, -0.4, 0))
    pit = [(0, 1.1), (8, 1.4), (17, 0.3), (20, 0.0), (n - 1, 0.4)]
    return act(n, [(0, dict(OUT)), (5, dict(e="io", h=(0, 0.36, -0.10), t=(2.08, 0.10, 0.10), b=(0.40, 0, 0), l=(0.16, 0.96, 0.34), r=(0.16, 0.92, 0.36), eye=(0, -1.6, -0.6))), (10, dict(tuck, e="lin", h=(0, 0.30, 0), t=(3.15, 0.16, 0.16), b=(0.60, 0, 0), eye=(0, 0.3, -2.4))),
                   (15, dict(e="lin", h=(0, 0.15, 0.02), t=(4.70, 0.10, 0.10), b=(0.55, 0, 0), eye=(0, 2.4, 0.4))), (21, dict(e="lin", h=(0, 0.24, 0), t=(5.95, 0, 0), b=(0.45, 0, 0), l=(0.22, 0.67, 0.32), r=(0.22, 0.66, 0.32), eye=(0, 1.6, 2.4))),
                   (27, dict(RUN, h=(0, 0.42, 0.02), t=(2 * np.pi + 0.62, 0, 0))), (n - 1, dict(RUN, t=(2 * np.pi + 0.42, 0, 0)))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.3,
               feet=[("p", LEG([(0, 0.10, 0.32, -0.68), (5, 0.10, 0.50, -0.50), (10, 0.10, 0.60, -0.06), (15, 0.10, 0.36, 0.30), (21, 0.10, ANK, 0.16), (25, 0.09, ANK, 0.02), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, ALL(n)),
                     ("n", LEG([(0, 0.10, 0.34, -0.60), (5, 0.10, 0.58, -0.44), (10, 0.10, 0.66, 0.02), (15, 0.10, 0.30, 0.36), (21, 0.10, ANK, 0.08), (25, 0.09, 0.16, 0.12), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, ALL(n))]).out()


@one("miss3", "Beaten: both arms shut on the air, it swings him right round, one hand to the grass, and he pushes off after him", walk=True)
def lsRound():
    # (Drawn for a man who went past on his left.)
    n = 30
    hug = dict(l=(-0.04, 0.86, 0.26), r=(-0.02, 0.80, 0.29), lf=(-0.9, 0.1, 0.4), rf=(-0.9, 0.1, 0.4), lp=(-0.4, 0, -0.9), rp=(-0.4, 0, -0.9), le=(0.8, -0.5, 0.2), re=(0.8, -0.5, 0.2))
    # (His feet turn with him, or his knees would flip over half-way.)
    ya = [(0, 0), (6, 0.9), (11, 2.7), (16, 4.7), (22, 6.1), (n - 1, 2 * np.pi)]
    pit = [(0, 1.1), (6, 0.2), (18, 0.1), (24, 0.4), (n - 1, 0.4)]
    return act(n, [(0, dict(OUT)), (5, dict(hug, e="lin", h=(0, 0.33, -0.04), t=(0.80, 0.10, 1.0), b=(0.20, 0, 0.35), eye=(1, 0.6, 2))), (10, dict(e="lin", h=(0, 0.27, -0.02), t=(0.55, 0.30, 2.7), b=(0.18, 0.10, 0.30), l=(0.34, 0.50, 0.05), lf=(0.2, -0.9, 0.2), lp=(0.2, -0.3, -0.9), r=(0.34, 0.84, 0.12), rf=(0.8, 0.3, 0.4), rp=(0, -0.8, 0.5))),
                   (16, dict(e="lin", h=(0, 0.28, 0), t=(0.60, 0.24, 4.8), b=(0.18, 0, 0.20), l=(0.32, 0.50, 0.12))), (22, dict(RUN, h=(0, 0.42, 0.02), t=(0.66, 0, 2 * np.pi - 0.15))), (n - 1, dict(RUN, t=(0.42, 0, 2 * np.pi)))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.4,
               feet=[("p", LEG([(0, 0.10, 0.32, -0.68), (6, 0.10, 0.12, -0.34), (11, -0.10, ANK, 0.02), (16, -0.02, ANK, 0.15), (21, 0.10, ANK, 0.10), (n - 1, 0.08, 0.14, 0.08)], 1), pit, ya, ALL(n)),
                     ("n", LEG([(0, 0.10, 0.34, -0.60), (7, 0.12, 0.12, 0.00), (11, -0.14, 0.13, -0.06), (16, -0.02, 0.10, -0.17), (21, 0.10, 0.12, -0.24), (n - 1, 0.08, 0.11, -0.10)], -1), pit, ya, ALL(n))]).out()


# ── the low lunge (air:lunge:<id>:low), and what the runner does to him ─────────────────────────────────────────────────────────────────────────────────
@one("miss1", "The low lunge: drops at once, chest at the height of a knee and both hands at the grass, and shoots at his ankles; if nobody is there he can run on", walk=True)
def lnLow():
    # (Told from ovLunge by how low he is, in the first 0.15 s: his helmet is at the man's thigh by frame 4, and his arms never come up.)
    n = 34
    grab = dict(lf=(-0.1, 0.3, 0.95), rf=(-0.1, 0.3, 0.95), lp=(-0.7, -0.3, 0.6), rp=(-0.7, -0.3, 0.6), le=(0.8, -0.3, -0.4), re=(0.8, -0.3, -0.4))
    pit = [(0, 0.4), (6, 1.2), (16, 1.35), (26, 0.4), (n - 1, 0.4)]
    return act(n, [(0, dict(RUN)), (4, dict(grab, e="io", h=(0, 0.33, 0.02), t=(1.10, 0, 0), b=(0.10, 0, 0), l=(0.24, 0.80, 0.34), r=(0.24, 0.80, 0.34), eye=(0, 0.4, 3))),
                   (10, dict(e="io", h=(0, 0.23, -0.16), t=(1.42, 0, 0), b=(-0.06, 0, 0), l=(0.17, 1.08, 0.20), r=(0.16, 1.10, 0.18))), (17, dict(e="io", h=(0, 0.20, -0.16), t=(1.44, 0, 0), l=(0.18, 1.06, 0.17), r=(0.16, 1.08, 0.16))),
                   (26, dict(e="io", h=(0, 0.40, 0.02), t=(0.84, 0, 0), b=(0.14, 0, 0), l=(0.26, 0.76, 0.26), r=(0.26, 0.74, 0.18), eye=(0, 0.7, 4))), (n - 1, dict(RUN))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.15,
               feet=[("p", LEG([(0, 0.08, 0.10, 0.02), (5, 0.10, 0.12, -0.26), (10, 0.11, 0.20, -0.64), (17, 0.11, 0.16, -0.64), (25, 0.09, 0.14, -0.10), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, ALL(n)),
                     ("n", LEG([(0, 0.08, 0.24, -0.30), (5, 0.10, 0.20, -0.34), (10, 0.11, 0.25, -0.60), (17, 0.11, 0.18, -0.60), (25, 0.09, 0.12, 0.12), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, ALL(n))]).out()


@one("miss2", "Stiff-armed: his chest is pushed up and round, one arm knocked across him, two wide steps sideways, and he is after him again", walk=True)
def lnShed():
    # (Drawn for a man on his left, so it throws him to his right. On his feet all the time: the rules have him off for 0.42 s.)
    n = 24
    pit = [(0, 1.1), (5, 0.3), (16, 0.2), (n - 1, 0.4)]
    return act(n, [(0, dict(OUT)), (4, dict(e="io", h=(-0.05, 0.45, -0.10), t=(0.62, -0.22, -0.55), b=(-0.06, -0.08, -0.25), l=(0.10, 0.82, 0.32), lf=(-0.7, 0.4, 0.5), lp=(-0.4, -0.3, -0.85), r=(0.40, 0.86, 0.02), rf=(0.9, 0.2, 0.2), rp=(0, -0.7, 0.6), eye=(0.6, 0.7, 3))),
                   (10, dict(e="io", h=(-0.10, 0.41, -0.02), t=(0.46, -0.34, -0.40), b=(0.12, 0.12, -0.10), l=(0.34, 0.74, 0.14), lf=(0.5, 0.3, 0.7), lp=(0, -0.8, 0.5), r=(0.38, 0.66, 0.04))),
                   (17, dict(e="io", h=(-0.03, 0.45, 0.02), t=(0.50, -0.10, -0.10), b=(0.12, 0, 0), l=(0.25, 0.70, 0.18), r=(0.26, 0.66, 0.04))), (n - 1, dict(RUN))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.3,
               feet=[("p", LEG([(0, 0.10, 0.32, -0.68), (6, 0.06, 0.12, -0.24), (11, -0.02, ANK, -0.02), (17, 0.08, 0.12, 0.10), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, ALL(n)),
                     ("n", LEG([(0, 0.10, 0.34, -0.60), (6, 0.26, ANK, -0.06), (12, 0.28, ANK, -0.10), (17, 0.14, 0.12, -0.14), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, ALL(n))]).out()


# ── nobody there, and the run is over ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
@one("miss1", "The lunge that got nothing, the other way: slides out on his chest, looks after the man, and slaps the grass with his open hand, twice", ground=True)
def ovPound():
    # (Begins as ovSlide does: ovLunge laid out in the air. Chest down, so in FRONT of his chest is the grass: a hand that goes up goes behind it.)
    from amoves import where
    n = 40
    low = dict(p=(0.13, 0.055, -0.60, 1.45, 0.1), n=(0.13, 0.055, -0.60, 1.45, 0.1))
    grab = dict(lf=(-0.10, 0.9, 0.4), rf=(-0.10, 0.9, 0.4), lp=(0, -0.4, 0.9), rp=(0, -0.4, 0.9), le=(0.8, -0.2, -0.3), re=(0.8, -0.2, -0.3))
    up = dict(r=(0.34, 0.92, -0.10), rf=(0.1, 0.9, -0.3), b=(-0.22, 0, 0.06), eye=(0, 0.7, 4))
    hit = dict(r=(0.30, 0.95, 0.12), rf=(0, 0.95, 0.2), b=(-0.10, 0, 0.0))
    return where(act(n, [(0, dict(grab, e="io", h=(0, 0.42, 0.06), t=(0.92, 0, 0), b=(0.06, 0, 0), l=(0.24, 0.92, 0.22), r=(0.23, 0.93, 0.22), p=(0.10, 0.22, -0.38, 1.0, 0.1), n=(0.10, 0.20, -0.32, 1.0, 0.1), eye=(0, 0.6, 3))),
                         (7, dict(low, e="io", h=(0, 0.17, 0), t=(1.46, 0, 0), b=(-0.10, 0, 0), l=(0.21, 1.06, 0.12), r=(0.19, 1.08, 0.12), p=(0.13, 0.22, -0.48, 1.3, 0.1), n=(0.13, 0.24, -0.46, 1.3, 0.1))),
                         (13, dict(low, e="io", h=(0, 0.14, 0), t=(1.48, 0, 0), b=(-0.18, 0, 0), l=(0.28, 0.90, 0.12), eye=(0, 0.7, 4))), (19, dict(up, e="io")), (23, dict(hit, e="inn")), (28, dict(up, e="io")), (32, dict(hit, e="inn")),
                         (n - 1, dict(low, e="io", h=(0, 0.125, 0), t=(1.50, 0, 0), b=(0, 0, 0), eye=(0, 0.1, 2)))],
                     vel=([(0, 2.1), (6, 1.9), (12, 0.8), (18, 0.0), (n - 1, 0.0)], 0.0), tight=1.15))
