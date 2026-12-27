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
    n = 62
    wide = dict(p=(0.27, ANK, 0.06, 0, 0.45), n=(0.27, ANK, -0.05, 0, 0.45))
    up = dict(p=(0.13, ANK + 0.24, 0.04, 0.8, 0.2), n=(0.13, ANK + 0.24, -0.06, 0.9, 0.2), lf=FIST_UP["rf"], lp=FIST_UP["rp"], le=FIST_UP["re"], r=(0.18, 0.74, 0.17), eye=(0, 1.3, 4))
    # (The fist is on its way up before he turns, and close to him all the way: far out it would whip round.)
    return act(n, [(0, R(e="io")), (6, R(e="io", h=(0, 0.35, -0.03), t=(0.42, 0, -0.35), b=(0.10, 0, -0.20), l=(0.22, 0.68, 0.24), r=(0.24, 0.68, 0.12), eye=(0.5, 0.8, 4))),
                   (14, dict(e="io", h=(0, 0.54, 0), t=(0.12, 0, 0), b=(0, 0, 0), l=(0.20, 0.96, 0.18), lf=FIST_UP["rf"], lp=FIST_UP["rp"], le=FIST_UP["re"], eye=(0, 1.1, 4))),
                   (22, dict(e="io", h=(0, 0.79, 0), t=(-0.02, 0, 0), b=(-0.07, 0, 0), l=(0.15, 1.23, 0.03), **up)), (26, dict(e="io", h=(0, 0.68, 0), l=(0.20, 1.10, 0.09))),
                   (33, dict(e="io", h=(0, 0.37, 0), t=(0.24, 0, 0), b=(0.08, 0, 0), l=(0.34, 0.90, 0.16), r=(0.30, 0.66, 0.16), **wide)),
                   (40, dict(e="io", h=(0, 0.43, 0), t=(-0.10, 0, 0), b=(-0.18, 0, 0), l=(0.44, 1.02, 0.02), lf=(0.7, 0.7, 0), lp=(0, 0, 1), le=(0.3, -0.9, -0.3), eye=(0, 1.7, 4))),
                   # (And once more, so that he doesn't just stand there.)
                   (46, dict(e="io", h=(0, 0.38, 0), t=(0.16, 0, 0.10), b=(0.06, 0, 0.06), l=(0.42, 0.84, 0.14))), (52, dict(e="io", h=(0, 0.44, 0), t=(-0.06, 0, -0.08), b=(-0.14, 0, -0.05), l=(0.44, 1.02, 0.04))), (n - 1, R(e="io"))],
               yaw=[(0, 0), (7, 0), (15, 0.8), (26, 5.2), (32, 2 * np.pi), (n - 1, 2 * np.pi)], tight=1.0).out()


@one("miss2", "The corner's lunge: sinks, and throws himself at him in one long low bound, chest down, both arms out; a foot catches him and he can run on", walk=True)
def ovLunge():
    # (He is told by it: the arms are out and the chest is down from frame 6 on, and stay so until 15.)
    n = 34
    grab = dict(lf=(-0.15, 0.55, 0.82), rf=(-0.15, 0.55, 0.82), lp=(-0.9, 0, 0.2), rp=(-0.9, 0, 0.2), le=(0.7, -0.6, -0.2), re=(0.7, -0.6, -0.2))
    run = dict(h=(0, 0.50, 0.02), t=(0.42, 0, 0), b=(0.12, 0, 0), l=(0.21, 0.70, 0.20), r=(0.22, 0.66, -0.10), lf=(-0.2, 0.6, 0.7), rf=(0, -0.5, 0.7), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.6, -0.6), re=(0.6, -0.3, -0.8), eye=(0, 0.8, 4))
    # (His hips stay behind while he is laid out: the rules have the MIDDLE of him a yard from the man, and head first he would be in him.)
    # (Off the grass all the way: how far he gets is the game's, and it is fast.)
    leg = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
    al, pit = [(0, 1), (n - 1, 1)], [(0, 0.4), (6, 1.1), (15, 1.1), (26, 0.3), (n - 1, 0.4)]
    return act(n, [(0, dict(run)), (3, dict(e="io", h=(0, 0.47, 0.04), t=(0.72, 0, 0), b=(0.14, 0, 0), l=(0.27, 0.80, 0.16), r=(0.27, 0.80, 0.14), **grab, eye=(0, 0.6, 3))),
                   (10, dict(e="io", h=(0, 0.46, -0.20), t=(1.18, 0, 0), b=(0.02, 0, 0), l=(0.19, 1.10, 0.18), r=(0.17, 1.12, 0.16), eye=(0, 0.6, 3))), (16, dict(e="io", h=(0, 0.42, -0.20), t=(1.16, 0, 0), l=(0.18, 1.08, 0.20), r=(0.16, 1.10, 0.18))),
                   (26, dict(e="io", h=(0, 0.44, 0.04), t=(0.74, 0, 0), b=(0.14, 0, 0), l=(0.28, 0.78, 0.20), r=(0.28, 0.76, 0.12))), (n - 1, dict(run, e="io"))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.1,
               feet=[("p", leg([(0, 0.08, 0.10, 0.02), (4, 0.09, 0.12, -0.24), (9, 0.10, 0.34, -0.70), (15, 0.10, 0.30, -0.66), (25, 0.09, 0.20, -0.08), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, al),
                     ("n", leg([(0, 0.08, 0.24, -0.30), (4, 0.09, 0.28, -0.26), (9, 0.10, 0.40, -0.64), (15, 0.10, 0.28, -0.52), (25, 0.09, 0.12, 0.14), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, al)]).out()


@one("miss1", "The lunge that got nothing: chest down on the grass, slides on after him with both arms out, and his head goes down", ground=True)
def ovSlide():
    # (Frame 0 is ovLunge laid out in the air. The grass stops him, not he himself.)
    from amoves import where
    n = 36
    low = dict(p=(0.13, 0.055, -0.60, 1.45, 0.1), n=(0.13, 0.055, -0.60, 1.45, 0.1))
    grab = dict(lf=(-0.10, 0.9, 0.4), rf=(-0.10, 0.9, 0.4), lp=(0, -0.4, 0.9), rp=(0, -0.4, 0.9), le=(0.8, -0.2, -0.3), re=(0.8, -0.2, -0.3))
    return where(act(n, [(0, dict(grab, e="io", h=(0, 0.42, 0.06), t=(0.92, 0, 0), b=(0.06, 0, 0), l=(0.24, 0.92, 0.22), r=(0.23, 0.93, 0.22), p=(0.10, 0.22, -0.38, 1.0, 0.1), n=(0.10, 0.20, -0.32, 1.0, 0.1), eye=(0, 0.6, 3))),
                         (7, dict(low, e="io", h=(0, 0.17, 0), t=(1.46, 0, 0), b=(-0.10, 0, 0), l=(0.21, 1.06, 0.12), r=(0.19, 1.08, 0.12), p=(0.13, 0.24, -0.47, 1.3, 0.1), n=(0.13, 0.20, -0.48, 1.3, 0.1))),
                         (11, dict(low, e="io", h=(0, 0.145, 0), t=(1.48, 0, 0.02), b=(-0.06, 0, 0), p=(0.14, 0.16, -0.52, 1.35, 0.1), n=(0.13, 0.09, -0.57, 1.40, 0.1))), (17, dict(low, e="io", h=(0, 0.13, 0), t=(1.50, 0, 0.04), b=(-0.04, 0, 0.03), l=(0.26, 0.98, 0.10), r=(0.22, 1.02, 0.10), eye=(0, 0.4, 3))),
                         (24, dict(low, e="io", h=(0, 0.125, 0), t=(1.50, 0, 0.03), b=(0.0, 0, 0.02), l=(0.30, 0.90, 0.09), r=(0.28, 0.93, 0.09), eye=(0, -0.2, 2))), (n - 1, dict(low, e="io"))],
                     vel=([(0, 2.1), (6, 1.9), (12, 0.9), (20, 0.0), (n - 1, 0.0)], 0.0), tight=1.1))


@one("clLeap", "End zone: up with a knee and a fist, lands wide, and it goes on: the arm beats it out twice more, his knees going with it")
def clThrice():
    n = 58
    wide = dict(p=(0.27, ANK, 0.07, 0, 0.45), n=(0.27, ANK, -0.05, 0, 0.45))
    air = dict(h=(0, 0.79, 0.02), t=(-0.14, 0.06, -0.10), b=(-0.14, 0.05, -0.08), p=(0.14, ANK + 0.20, -0.20, 1.1, 0.2), n=(0.14, ANK + 0.40, 0.18, 0.3, 0.2), l=(0.16, 1.22, 0.04), lf=FIST_UP["rf"], lp=FIST_UP["rp"], le=FIST_UP["re"], r=(0.24, 0.74, 0.17), eye=(0, 1.7, 4))
    dn = lambda x: dict(e="io", h=(0, 0.39, 0), t=(0.30, 0, x), b=(0.12, 0, x * 0.6), l=(0.32, 0.86, 0.22), eye=(0, 0.9, 4))
    hi = lambda x: dict(e="io", h=(0, 0.46, 0), t=(-0.04, 0, x), b=(-0.12, 0, x * 0.6), l=(0.24, 1.12, 0.12), eye=(0, 1.5, 4))
    return act(n, [(0, R(e="io")), (6, R(e="io", h=(0, 0.35, -0.03), t=(0.46, 0, 0), b=(0.12, 0, 0), l=(0.26, 0.66, 0.14), r=(0.26, 0.68, 0.12), eye=(0, 0.7, 4))), (14, dict(e="io", **air)), (19, dict(e="io", h=(0, 0.66, 0.01), l=(0.18, 1.14, 0.08))),
                   (25, dict(e="io", h=(0, 0.37, 0), t=(0.28, 0, 0), b=(0.10, 0, 0), l=(0.32, 0.88, 0.20), r=(0.30, 0.68, 0.16), **wide)), (32, hi(0.16)), (38, dn(0.0)), (44, hi(-0.16)), (50, dn(0.0)), (n - 1, R(e="io"))], tight=1.1).out()


@one("miss2", "The lunge from close up: one long step into him, chest going down, both arms thrown round where he is", walk=True)
def ovGrab():
    # (No room for a bound: he is a yard away. The same clock as ovLunge: he is in it from frame 7 to 15.)
    n = 36
    run = dict(h=(0, 0.50, 0.02), t=(0.42, 0, 0), b=(0.12, 0, 0), l=(0.21, 0.70, 0.20), r=(0.22, 0.66, -0.10), lf=(-0.2, 0.6, 0.7), rf=(0, -0.5, 0.7), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.6, -0.6), re=(0.6, -0.3, -0.8), eye=(0, 0.8, 4))
    leg = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
    al, pit = [(0, 1), (n - 1, 1)], [(0, 0.4), (7, 0.7), (15, 0.7), (n - 1, 0.4)]
    return act(n, [(0, dict(run)), (3, dict(e="io", h=(0, 0.45, 0.04), t=(0.62, 0, 0), b=(0.10, 0, 0), l=(0.40, 0.80, 0.14), r=(0.40, 0.80, 0.12), lf=(0.4, 0.3, 0.85), rf=(0.4, 0.3, 0.85), le=(0.6, -0.4, -0.5), re=(0.6, -0.4, -0.5), eye=(0, 0.7, 2))),
                   (9, dict(e="io", h=(0, 0.40, 0.10), t=(0.92, 0, 0), b=(0.20, 0, 0), l=(0.29, 0.98, 0.30), r=(0.28, 0.97, 0.30), lf=(-0.4, 0.6, 0.65), rf=(-0.4, 0.6, 0.65), eye=(0, 0.6, 2))), (15, dict(e="io", h=(0, 0.38, 0.10), t=(0.98, 0, 0), l=(0.17, 0.97, 0.32), r=(0.15, 0.95, 0.33))),
                   (28, dict(e="io", h=(0, 0.45, 0.04), t=(0.66, 0, 0), b=(0.14, 0, 0), l=(0.24, 0.74, 0.26), r=(0.24, 0.70, 0.16))), (n - 1, dict(run, e="io"))],
               vel=(0.0, 0.0), plan=[], every=9, tight=1.1,
               feet=[("p", leg([(0, 0.08, 0.10, 0.02), (8, 0.10, 0.11, -0.34), (15, 0.10, 0.14, -0.42), (27, 0.09, 0.20, -0.10), (n - 1, 0.08, 0.14, 0.08)], 1), pit, 0, al),
                     ("n", leg([(0, 0.08, 0.24, -0.30), (8, 0.09, 0.15, 0.22), (15, 0.09, 0.10, 0.20), (27, 0.09, 0.11, -0.06), (n - 1, 0.08, 0.11, -0.10)], -1), pit, 0, al)]).out()
