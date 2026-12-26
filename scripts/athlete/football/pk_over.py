"""Pack nfl-over: the end zone in ONE ON ONE (BB Players/FEEL.md). Brought down a yard short and over the line all the same, the ball stretched out in front of him; and one more
short dance. In the pair the runner is the first man, the corner the second, from his right and from behind (docs/animations-football.md, Feel first)."""
from hits import *
from act import *
from acheer import FIST_UP, R, both

MOVES = {}


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


@one("tkFront3", "Caught by the foot a yard short: lays himself out over the line, the ball as far in front of him as his arm goes", hit=True)
def tkOver():
    n = 46
    a = limbs(runner(n, [(0, 2.4), (6, 2.0), (14, 1.4), (22, 0.6), (30, 0), (n - 1, 0)], [(0, 0.22), (6, 0.60), (12, 0.95), (n - 1, 1.05)], [(0, 0.52), (6, 0.48), (12, 0.43), (n - 1, 0.43)]), "long", [(0, 0), (6, 0), (14, 1), (n - 1, 1)])
    # (Out with it as he goes: the arm the ball is in. The other one for the grass.)
    a.arm("n", [(0, (-0.128, 0.735, 0.15)), (5, (-0.128, 0.735, 0.15)), (14, (-0.09, 1.03, 0.24))], [(0, (0.1, 0.9, 0.4))], [(0, (0.3, -0.5, 0.8))], [(0, (-0.7, -0.2, -0.5))], [(0, 0), (5, 0), (12, 1), (n - 1, 1)])
    a.arm("p", [(0, (0.34, 0.92, 0.18))], [(0, (0.4, 0.8, 0.4))], [(0, (0, -0.5, 0.8))], [(0, (0.8, -0.4, -0.4))], [(0, 0), (6, 0), (15, 1), (n - 1, 1)])
    flung(a, 9, 20, 0.07, (X, 0.80), (0, 1.15), low=0.15, snap=1.1)
    b = comer(n, [(0, 1.5), (4, 0.5), (8, 0), (n - 1, 0)], (0.50, 0.22), -PI2 * 0.60, [(0, 0.31), (7, 0.19), (13, 0.135)], [(0, 0.98), (7, 1.32), (13, 1.50)], arms="low", shape="long", at=(1, 9), up=0.12)
    a, b = fight([a, b], [PIN(n, 20, 3), PIN(n, 12, 3)], [[(0, 0.4), (20, 0.12), (32, 0.04), (42, 0.006)], DOWN], grips=[(1, "handn", 0, "footp", 0.07, 3, 8)], size=[1, 1.0], ground_mu=0.6)
    return [apart(a, 0.22, [(0, 0), (10, 0), (20, 1)]), apart(b, 0.22, [(0, 0), (3, 0), (12, 1)])]


@one("clLeap", "End zone: up, once right round in the air with the fist high, and lands wide, chest out")
def clRound():
    n = 58
    wide = dict(p=(0.27, ANK, 0.06, 0, 0.45), n=(0.27, ANK, -0.05, 0, 0.45))
    up = dict(p=(0.13, ANK + 0.24, 0.04, 0.8, 0.2), n=(0.13, ANK + 0.24, -0.06, 0.9, 0.2), lf=FIST_UP["rf"], lp=FIST_UP["rp"], le=FIST_UP["re"], r=(0.18, 0.74, 0.17), eye=(0, 1.3, 4))
    # (The fist is on its way up before he turns, and close to him all the way: far out it would whip round.)
    return act(n, [(0, R(e="io")), (6, R(e="io", h=(0, 0.35, -0.03), t=(0.42, 0, -0.35), b=(0.10, 0, -0.20), l=(0.22, 0.68, 0.24), r=(0.24, 0.68, 0.12), eye=(0.5, 0.8, 4))),
                   (14, dict(e="io", h=(0, 0.54, 0), t=(0.12, 0, 0), b=(0, 0, 0), l=(0.20, 0.96, 0.18), lf=FIST_UP["rf"], lp=FIST_UP["rp"], le=FIST_UP["re"], eye=(0, 1.1, 4))),
                   (22, dict(e="io", h=(0, 0.79, 0), t=(-0.02, 0, 0), b=(-0.07, 0, 0), l=(0.15, 1.23, 0.03), **up)), (26, dict(e="io", h=(0, 0.68, 0), l=(0.20, 1.10, 0.09))),
                   (33, dict(e="io", h=(0, 0.37, 0), t=(0.24, 0, 0), b=(0.08, 0, 0), l=(0.34, 0.90, 0.16), r=(0.30, 0.66, 0.16), **wide)),
                   (40, dict(e="io", h=(0, 0.43, 0), t=(-0.10, 0, 0), b=(-0.18, 0, 0), l=(0.44, 1.02, 0.02), lf=(0.7, 0.7, 0), lp=(0, 0, 1), le=(0.3, -0.9, -0.3), eye=(0, 1.7, 4))), (47, dict(e="io")), (n - 1, R(e="io"))],
               yaw=[(0, 0), (7, 0), (15, 0.8), (26, 5.2), (32, 2 * np.pi), (n - 1, 2 * np.pi)], tight=1.0).out()
