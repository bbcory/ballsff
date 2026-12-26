"""Pack nfl-stars: what a man does who is better at it than the rest, and the moment a takeover comes on
(football-takeover-moves.md). Nothing here is picked by a takeover's name: fit.ts shows a move for what it does.
In a tackle the runner is the first man, the tackler the second."""
from amoves import STAND, low_
from act import *
from atackle import GROUNDED, PI2, carrier, fight, into, tackler
from pk_knockouts import UP, thrown
from tackle import OFF
import os, pickle, subprocess, sys, tempfile
import two_catches as C

MOVES = {}


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


# ── tackles a strong runner makes something of ──────────────────────────────
# a man hanging on his legs, and he keeps going: three heavy steps before he is down
@one("tkFront3", "Drags a man along on his legs, three heavy steps, then down", hit=True)
def rbDrag():
    n = 60
    a = Man(n, [(0, 1.9), (5, 0.9), (20, 0.75), (27, 0.35), (n - 1, 0.3)])
    a.steps([("n", -3, 2), ("p", 4, 10), ("n", 12, 18), ("p", 19.5, 26)], every=8, wide=0.09)
    a.trunk([(0, 0.46), (8, 0.41), (22, 0.40), (n - 1, 0.36)], [(0, 0.5), (8, 0.66), (22, 0.86), (n - 1, 1.1)], tip=[(0, 0), (8, 0.10), (15, -0.12), (23, 0.10), (n - 1, 0)], back=0.16).legs().tuck().pump()
    a.look([(0, (0, 0.7, 4))])
    a = into(a, ("long", [(0, 0), (25, 0), (34, 0.9)]))
    a.arm("p", [(0, (0.34, 0.92, 0.16))], [(0, (0.4, 0.8, 0.4))], [(0, (0, -0.5, 0.8))], [(0, (0.8, -0.4, -0.4))], [(0, 0), (27, 0), (36, 1), (n - 1, 1)])
    # (Drawn, not left to the bodies: he gets the near leg from in front, is swung round it to the outside, and from then on is towed along flat on
    # his front behind him, both hands on the ankle.)
    i = np.arange(n)
    th = k1([(0, 0.30), (3, 0.45), (15, 2.70), (n - 1, 2.75)], n)
    r = k1([(0, 0.40), (4, 0.42), (15, 0.66), (n - 1, 0.66)], n)
    b = into(tackler(n, 1.4, (0.10, 0.42), PI2 * 0.96, 0.92, 0.30, "low", up=0.10), ("long", [(0, 0.1), (9, 1)]))
    b.P = a.P + np.stack([0.09 + r * np.sin(th), r * np.cos(th)], 1)
    b.v = np.gradient(b.P, axis=0) * 30
    b.yaw = th + np.pi
    b.h[:, 1] = b.h[:, 1] * (1 - k1([(0, 0), (9, 1), (n - 1, 1)], n)) + 0.13 * k1([(0, 0), (9, 1), (n - 1, 1)], n)
    b.q[:, 0] = mul(axis(X, k1([(0, 0), (9, 1.50), (n - 1, 1.50)], n)), b.q[:, 0])
    for sd, x in (("p", 1), ("n", -1)):
        b.arm(sd, [(0, (x * 0.20, 0.96, 0.30)), (8, (x * 0.09, 1.12, 0.12))], [(0, (0, 0.7, 0.6)), (8, (-x * 0.2, 0.95, 0.1))], [(0, (-x * 0.7, -0.4, 0.4))], [(0, (x * 0.95, 0.3, 0.1))], [(0, 1), (n - 1, 1)])
    return fight([a, b], [[(0, 1), (22, 1), (27, 0), (n - 1, 0)], [(0, 1), (26, 1), (32, 0), (n - 1, 0)]], [[(0, 0.3), (28, 0.14), (42, 0.04), (52, 0.006)], [(0, 0.5), (30, 0.2), (42, 0.05), (52, 0.006)]],
                 shoves=[(0, 24, 30, (0, -2, 5), ["chest", "neck", "top"])], size=[1.2, 0.9])


# hit, and still falls the right way: over the man, ball out for the yard
@one("tkFront1", "Hit, and falls forward over him with the ball stretched out for the yard", hit=True)
def tkFwd():
    n = 46
    a = into(carrier(n, 1.7), ("long", [(0, 0), (4, 0.2), (13, 1)]))
    # (Out with it as he goes: the arm the ball is in, as far as it reaches.)
    a.arm("n", [(0, (-0.128, 0.735, 0.15)), (6, (-0.128, 0.735, 0.15)), (15, (-0.08, 1.02, 0.24))], [(0, (0.1, 0.9, 0.4))], [(0, (0.3, -0.5, 0.8))], [(0, (-0.7, -0.2, -0.5))], [(0, 0), (6, 0), (13, 1), (n - 1, 1)])
    a.arm("p", [(0, (0.32, 0.94, 0.18))], [(0, (0.4, 0.8, 0.4))], [(0, (0, -0.5, 0.8))], [(0, (0.8, -0.4, -0.4))], [(0, 0), (5, 0), (14, 1), (n - 1, 1)])
    thrown(a, 3, 18, 0.10, (X, 1.25), (-0.02, 1.15), low=0.15, snap=0.85)
    b = into(tackler(n, 1.6, (0.17, 0.44), PI2 * 0.97, 0.46, 0.44, up=0.10), ("wrap", [(0, 0), (4, 0), (12, 0.5)]))
    # (Knocked off him, his arms go out wide and not into his own belly.)
    for sd, x in (("p", 1), ("n", -1)):
        b.arm(sd, [(0, (x * 0.40, 0.82, 0.18))], [(0, (x * 0.6, 0.4, 0.6))], [(0, (-x * 0.2, -0.4, 0.8))], [(0, (x * 0.8, -0.5, -0.4))], [(0, 0), (2, 0), (7, 1), (n - 1, 1)])
    return fight([a, b], [UP(n, 19), OFF(2, 2)], [[(0, 0.4), (18, 0.2), (30, 0.05), (40, 0.006)], GROUNDED], grips=[(1, "handp", 0, "thighp", 0.12, 3, 9)], shoves=[(1, 2, 9, (5, -3, -4), None)], size=[1.3, 1.0])


# glad already, before he is up: both fists, a slap on the turf, and on his feet
GRASS = dict(STAND, h=(0, 0.115, 0), t=(1.50, 0, 0), b=(0, 0, 0), p=(0.13, 0.06, -0.48, 1.40, 0.1), n=(0.13, 0.06, -0.48, 1.40, 0.1), l=(0.26, 0.93, 0.08), r=(0.26, 0.93, 0.08), eye=(0, 0.1, 3))


@one("upFront", "Still on the grass and glad already: beats the turf twice, up on his knees, both fists, and up")
def clFlat():
    slap = lambda a, b: ((0.24, 0.05, 0.30), (0, 0.0, 1.0), (0, -1, 0), (0.8, 0.4, -0.5), a, b)
    return act(74, [(0, GRASS), (6, dict(e="io", h=(0, 0.125, 0), p=(0.13, 0.20, -0.40, 1.7, 0.1), b=(-0.22, 0.05, 0.14), l=(0.29, 0.86, 0.12), r=(0.30, 0.98, 0.30), eye=(0, 0.5, 2))), (10, dict(e="inn", p=(0.13, 0.06, -0.48, 1.40, 0.1), n=(0.13, 0.20, -0.40, 1.7, 0.1), b=(-0.12, 0, 0), R=slap(10, 13))), (17, dict(e="io", p=(0.13, 0.20, -0.40, 1.7, 0.1), n=(0.13, 0.06, -0.48, 1.40, 0.1), h=(0, 0.13, 0), l=(0.25, 0.97, 0.10), b=(-0.26, -0.05, -0.14), r=(0.30, 0.98, 0.32))), (21, dict(e="inn", p=(0.13, 0.06, -0.48, 1.40, 0.1), n=(0.13, 0.18, -0.42, 1.6, 0.1), b=(-0.12, 0, 0), R=slap(21, 25))),
                    (31, dict(e="io", h=(0, 0.27, -0.12), t=(0.70, 0, 0), b=(0.10, 0, 0), p=(0.16, 0.06, -0.24, 1.30, 0.2), n=(0.16, 0.06, -0.26, 1.30, 0.2), l=(0.28, 0.62, 0.22), r=(0.28, 0.62, 0.22), eye=(0, 0.5, 3))),
                    (39, dict(e="hit", h=(0, 0.33, -0.12), t=(-0.14, 0, 0), b=(-0.18, 0, 0), l=(0.36, 0.98, 0.10), r=(0.36, 0.98, 0.10), lf=(-0.2, 0.9, 0.2), rf=(-0.2, 0.9, 0.2), eye=(0, 1.3, 3))), (43, dict(e="io", h=(0.02, 0.325, -0.12), t=(-0.08, 0.05, 0.12), l=(0.38, 0.90, 0.14), r=(0.38, 0.90, 0.14))), (47, dict(e="hit", h=(-0.01, 0.335, -0.12), t=(-0.14, -0.03, -0.08), l=(0.36, 1.0, 0.10), r=(0.36, 1.0, 0.10))),
                    (56, dict(e="io", h=(0.02, 0.36, -0.06), t=(0.46, 0, 0), b=(0.10, 0, 0), p=(0.18, ANK, 0.06, 0, 0.3), l=(0.30, 0.62, 0.20), r=(0.30, 0.62, 0.16), lf=(0.2, -0.7, 0.6), rf=(0.2, -0.7, 0.6), eye=(0, 0.8, 4))), (73, dict(STAND, e="io", n=(0.18, ANK, -0.02, 0, 0.3)))], tight=0.95).out()


# ── catches people talk about ───────────────────────────────────────────────
# (Drawn with football chat 2's kit: the ball is in his hands at frame 11 and goes away between 23 and 30, as in its other leaps. `plain` =
# left as drawn: hands moved off his body afterwards would come off the ball.)
@one("ctJump", "Mossed: up over a man's back and takes it off the top of his head", plain=True)
def ctMoss():
    # (Laid forward over somebody who isn't drawn here: chest over his helmet, heels up behind, both hands down on it from above.)
    return C.leap("ctMoss", (0, 1.12, 0.38), "up", (0.42, 0, 0), (-0.10, 0, 0), ((0.13, 0.20, -0.30, 1.5), (0.13, 0.10, -0.24, 1.2)), 0.90, vel=2.0, eye=(0, 1.1, 1.0), elbow=(1, 0.15, 0.1), t2=(0.52, 0, 0))


@one("ctOneUp", "Interception with one hand: full stretch, laid back under it", plain=True)
def ctPickOne():
    return C.leap("ctPickOne", (-0.20, 1.24, 0.06), "up", (-0.12, 0.22, 0.28), (-0.24, 0.12, 0.22), ((0.12, 0.32, 0.20, 0.3), (0.10, 0.04, -0.28, 1.2)), 0.86, side=0.4, hands="r", eye=(-0.7, 2.2, 0.8), elbow=(1, 0.1, 0.2), other=dict(l=(0.46, 0.80, -0.06), lf=(0.9, 0.2, 0.1), lp=(0, -0.9, 0.2), le=(0.4, -0.2, -0.85)), t2=(0.40, -0.05, 0.1))


# ── the arm, and two ways to run ────────────────────────────────────────────
@one("thDeep", "The rocket: a huge step, all of him behind it, and he follows it down the field")
def thRocket():
    # (Let go at frame 8, as every throw. Drawn by itself and not with arcade.py's `throw`: that one keeps all of the arm's speed for the last
    # moment, and this far a swing was too fast to see. Hips first, then chest, then the arm, right over the top; and he is carried on over his
    # front foot with his back leg up behind him.)
    A = lambda *a: dict(zip(("r", "rf", "rp", "re"), a))
    keys = [
        (0, dict(h=(0, 0.45, -0.03), t=(0.02, 0.10, -0.85), b=(0, 0, -0.10), p=(0.12, ANK + 0.05, 0.08, 0.15, 0.1), n=(0.17, ANK, -0.08, 0.1, 0.5), l=(0.10, 0.84, 0.28), lf=(-0.1, 0.5, 0.8), lp=(-0.6, -0.7, 0), le=(0.8, -0.5, 0), **A((0.22, 0.86, 0.04), (0.2, 0.8, 0.1), (-0.2, 0.5, 0.8), (1, 0, 0)), eye=(-1, 0.9, 6))),
        (3, dict(e="io", h=(-0.05, 0.42, -0.10), t=(-0.12, 0.24, -1.05), b=(-0.14, 0.08, -0.30), p=(0.10, ANK + 0.26, 0.16, 0.35, 0.2), l=(0.12, 0.98, 0.30), **A((0.28, 0.90, -0.12), (0.3, 0.8, -0.4), (0.1, 0.4, 0.9), (1, 0.05, -0.2)))),
        (5, dict(e="io", h=(-0.01, 0.43, 0.0), t=(-0.04, 0.10, -0.60), b=(-0.06, 0.04, -0.10), p=(0.13, ANK, 0.34, 0.0, 0.1), **A((0.27, 0.96, -0.03), (0.2, 0.9, -0.2), (0.1, 0.0, 1), (1, 0.15, -0.1)))),
        (8, dict(e="lin", h=(0.02, 0.475, 0.08), t=(0.24, -0.12, 0.0), b=(0.06, -0.08, 0.28), n=(0.16, ANK + 0.03, -0.12, 0.9, 0.2), l=(0.34, 0.74, 0.08), lf=(0, 0, 1), le=(0.9, 0, -0.6), **A((0.21, 1.10, 0.17), (0, 0.8, 0.55), (0, -0.45, 0.9), (1, 0.25, 0.1)), eye=(0, 1.1, 6))),
        (14, dict(e="io", h=(0.03, 0.43, 0.13), t=(0.80, -0.10, 0.42), b=(0.20, -0.08, 0.36), n=(0.15, ANK + 0.40, -0.30, 1.30, 0.2), l=(0.38, 0.74, -0.04), **A((0.16, 0.80, 0.38), (-0.3, -0.2, 0.9), (0.1, -0.9, -0.2), (1, 0.1, 0.3)), eye=(0, 0.9, 6))),
        (20, dict(e="io", h=(0.02, 0.44, 0.12), t=(0.66, -0.06, 0.36), n=(0.15, ANK + 0.24, -0.20, 1.1, 0.2), **A((0.22, 0.68, 0.32), (-0.2, -0.4, 0.8), (-0.2, -0.8, -0.4), (1, 0.1, 0.1)))),
        (29, dict(e="io", h=(0, 0.46, 0.06), t=(0.18, 0, 0.12), b=(0.10, 0, 0.05), n=(0.17, ANK, 0.02, 0.1, 0.2), l=(0.28, 0.60, 0.08), **A((0.28, 0.60, 0.12), (0, -0.1, 1), (-0.9, -0.2, 0), (0.8, 0, -0.5)))),
        (41, dict(e="io", h=(0, 0.49, 0.03))),
    ]
    return act(42, keys, tight=1.2).out()


def by_runs(k):
    """Drawn by pk_stars_runs.py in a Python of its own: the runs' kit and this one both have a file called arcade.py."""
    def f():
        with tempfile.TemporaryDirectory() as d:
            o = os.path.join(d, "run.pkl")
            subprocess.run([os.path.join(sys.prefix, "bin", "python.exe" if os.name == "nt" else "python3"), "-B", os.path.join(HERE_F, "pk_stars_runs.py"), k, o], check=True)
            return pickle.load(open(o, "rb"))
    f.plain = True
    return f


MOVES["rnVault"] = (by_runs("rnVault"), "goRun", "Run: both arms locked over the ball")
MOVES["rnHighStep"] = (by_runs("rnHighStep"), "goSprint", "Run: high-stepping, nobody near him")


# ── a takeover comes on: between plays, on his feet, the snap may cut it off anywhere ──────────────────────────────────
EASY = dict(STAND, h=(0, 0.468, 0), t=(0.12, 0, 0), p=(0.17, ANK, 0.04, 0, 0.3), n=(0.17, ANK, -0.02, 0, 0.3))
FIST = dict(lf=(-0.2, 0.9, 0.3), rf=(-0.2, 0.9, 0.3))


@one("idStand", "Takeover, runner: ball arm slapped twice, chin down, two hard stamps")
def toRun():
    # (Knees up to his chest, one and then the other, the free fist pumping with them; and down low, ready to go.)
    c = dict(r=(0.13, 0.74, 0.20), rf=(0.5, 0.5, 0.7), rp=(-0.6, -0.3, 0.7), re=(0.9, -0.3, -0.2))
    return act(46, [(0, EASY), (5, dict(c, e="io", h=(0, 0.41, 0), t=(0.40, 0, 0), l=(0.30, 0.56, 0.06), lf=(0, 0.4, 0.9), eye=(0, 0.6, 3))), (12, dict(e="hit", h=(-0.05, 0.50, 0.01), t=(0.04, -0.06, -0.15), p=(0.13, 0.46, 0.24, 0.3, 0.1), l=(0.28, 0.98, 0.26), lf=(0, 0.95, 0.2))), (17, dict(e="inn", h=(0, 0.42, 0.02), t=(0.34, 0, 0), p=(0.21, ANK, 0.08, 0, 0.35), l=(0.33, 0.58, 0.02), lf=(0, 0, 1))),
                    (24, dict(e="hit", h=(0.05, 0.50, 0.02), t=(0.04, 0.06, 0.15), n=(0.13, 0.46, 0.24, 0.3, 0.1), l=(0.28, 0.98, 0.26), lf=(0, 0.95, 0.2))), (29, dict(e="inn", h=(0, 0.36, 0.04), t=(0.66, 0, 0), b=(0.14, 0, 0), n=(0.23, ANK, 0.05, 0, 0.35), l=(0.38, 0.52, 0.14), lf=(0, 0, 1), eye=(0, 0.6, 4))), (34, dict(e="io", h=(0, 0.355, 0.04))), (45, dict(EASY, e="io", p=(0.19, ANK, 0.08, 0, 0.3), n=(0.19, ANK, 0.04, 0, 0.3), h=(0, 0.466, 0.05)))]).out()


@one("idStand", "Takeover, passer: calm; two fingers to his helmet, and points them down the field")
def toPass():
    return act(44, [(0, EASY), (9, dict(e="io", h=(0, 0.475, 0), t=(-0.02, 0, -0.1), b=(-0.08, 0, -0.05), r=(0.20, 0.99, 0.10), rf=(-0.5, 0.75, -0.1), rp=(-0.6, -0.3, -0.5), re=(1, -0.1, 0.1), l=(0.34, 0.60, 0.02), eye=(0, 1.0, 5))), (15, dict(e="io", t=(-0.03, 0.03, -0.05))), (21, dict(e="hit", h=(0.01, 0.468, 0.03), t=(0.08, 0, 0.28), b=(0.02, 0, 0.18), r=(0.20, 0.94, 0.46), rf=(0, 0.15, 1), rp=(-0.6, -0.7, 0), re=(0.8, -0.5, 0), eye=(-0.5, 1.0, 6))), (30, dict(e="io", t=(0.10, -0.03, 0.22), b=(0.02, 0, 0.12))), (43, dict(EASY, e="io"))]).out()


@one("idStand", "Takeover, receiver: shakes both hands loose, and claps them once over his head")
def toHands():
    w = lambda d: dict(l=(0.36, 0.56 + 0.05 * d, 0.10), r=(0.36, 0.56 - 0.05 * d, 0.10), lf=(0.3, -0.8, 0.4 + 0.5 * d), rf=(0.3, -0.8, 0.4 - 0.5 * d))
    return act(42, [(0, EASY), (5, dict(w(1), e="io", h=(0.02, 0.475, 0))), (9, dict(w(-1), e="io", h=(-0.02, 0.475, 0))), (13, dict(w(1), e="io", h=(0.02, 0.465, 0))), (19, dict(e="io", h=(0, 0.44, 0), t=(0.18, 0, 0), l=(0.44, 0.86, 0.10), r=(0.44, 0.86, 0.10), lf=(0.6, 0.7, 0.3), rf=(0.6, 0.7, 0.3), lp=(-0.7, 0.4, 0.5), rp=(-0.7, 0.4, 0.5), eye=(0, 1.1, 4))),
                    (24, dict(e="hit", h=(0, 0.485, 0.01), t=(-0.06, 0, 0), b=(-0.10, 0, 0), l=(0.045, 1.13, 0.20), r=(0.045, 1.13, 0.20), lf=(0, 0.95, 0.3), rf=(0, 0.95, 0.3), lp=(-1, 0, 0), rp=(-1, 0, 0), eye=(0, 1.5, 3))), (29, dict(e="io", l=(0.20, 1.08, 0.18), r=(0.20, 1.08, 0.18))), (41, dict(EASY, e="io"))]).out()


@one("idStand", "Takeover, pass rusher: low and wide, claws out, rocks from foot to foot")
def toRush():
    # (A big ape: hands nearly on the grass, arms wide, thrown from one foot on to the other.)
    wide = dict(p=(0.32, ANK, 0.04, 0, 0.55), n=(0.32, ANK, 0.0, 0, 0.55))
    arm = dict(l=(0.50, 0.62, 0.22), r=(0.50, 0.62, 0.22), lf=(0.2, -0.3, 0.9), rf=(0.2, -0.3, 0.9), lp=(-0.7, -0.6, 0.2), rp=(-0.7, -0.6, 0.2), le=(1, 0.5, -0.1), re=(1, 0.5, -0.1))
    return act(48, [(0, EASY), (8, dict(arm, e="hit", h=(0, 0.33, 0), t=(0.78, 0, 0), b=(0.10, 0, 0), eye=(0, 0.6, 3), **wide)), (15, dict(e="io", h=(0.13, 0.35, 0), t=(0.70, -0.26, 0.22), n=(0.32, 0.18, -0.04, 0.3, 0.5), l=(0.50, 0.66, 0.24), r=(0.50, 0.92, 0.10))), (20, dict(e="inn", h=(0, 0.33, 0), t=(0.78, 0, 0), n=(0.32, ANK, 0.0, 0, 0.55))),
                    (27, dict(e="io", h=(-0.13, 0.35, 0), t=(0.70, 0.26, -0.22), p=(0.32, 0.18, 0.0, 0.3, 0.5), r=(0.50, 0.66, 0.24), l=(0.50, 0.92, 0.10))), (32, dict(e="inn", h=(0, 0.33, 0), t=(0.78, 0, 0), p=(0.32, ANK, 0.04, 0, 0.55), l=(0.46, 0.60, 0.20), r=(0.46, 0.60, 0.20))), (47, dict(EASY, e="io", p=(0.21, ANK, 0.04, 0, 0.35), n=(0.21, ANK, 0.0, 0, 0.35)))]).out()


@one("idStand", "Takeover, run stopper: beats his chest with both fists, and roars")
def toHit():
    # (Arms thrown wide, both fists in together on his chest, wide again, in again; and he roars at the sky, bent back like a bow.)
    out = dict(l=(0.50, 0.90, 0.06), r=(0.50, 0.90, 0.06), lf=(0.9, 0.4, 0.1), rf=(0.9, 0.4, 0.1), lp=(-0.1, 0, 1), rp=(-0.1, 0, 1), le=(0.6, -0.6, -0.5), re=(0.6, -0.6, -0.5))
    beat = dict(l=(0.10, 0.80, 0.27), r=(0.10, 0.80, 0.27), lf=(-0.8, 0.4, 0.2), rf=(-0.8, 0.4, 0.2), lp=(-0.3, -0.1, -0.95), rp=(-0.3, -0.1, -0.95), le=(1, 0.2, 0.1), re=(1, 0.2, 0.1))
    wide = dict(p=(0.28, ANK, 0.04, 0, 0.45), n=(0.28, ANK, -0.02, 0, 0.45))
    return act(48, [(0, EASY), (7, dict(out, e="io", h=(0, 0.46, 0), t=(-0.06, 0, 0), b=(-0.12, 0, 0), eye=(0, 1.0, 3), **wide)), (11, dict(beat, e="inn", h=(0, 0.42, 0.01), t=(0.22, 0, 0), b=(0.16, 0, 0))), (17, dict(out, e="io", h=(0, 0.46, 0), t=(-0.06, 0, 0), b=(-0.12, 0, 0))), (21, dict(beat, e="inn", h=(0, 0.42, 0.01), t=(0.22, 0, 0), b=(0.16, 0, 0))),
                    (29, dict(e="hit", h=(0, 0.44, 0.05), t=(-0.34, 0, 0), b=(-0.30, 0, 0), l=(0.44, 0.56, -0.12), r=(0.44, 0.56, -0.12), lf=(0.3, -0.8, 0.3), rf=(0.3, -0.8, 0.3), lp=(-0.3, 0, 0.9), rp=(-0.3, 0, 0.9), eye=(0, 2.2, 1.6))), (36, dict(e="io", t=(-0.30, 0.06, 0.10), h=(0.02, 0.435, 0.05))), (47, dict(EASY, e="io", p=(0.21, ANK, 0.04, 0, 0.35), n=(0.21, ANK, -0.02, 0, 0.35)))]).out()


@one("idStand", "Takeover, cover man: arms crossed high, then swept flat: nothing comes in here")
def toCover():
    # (An X over his head for everybody to see, and swept out flat like an umpire: safe. Nothing comes in here.)
    x = dict(l=(-0.12, 1.08, 0.22), r=(-0.12, 1.04, 0.17), lf=(-0.6, 0.8, 0.1), rf=(-0.6, 0.8, 0.1), lp=(-0.1, 0, 1), rp=(-0.1, 0, 1), le=(0.9, 0.3, 0.2), re=(0.9, 0.3, 0.2))
    flat = dict(l=(0.55, 0.78, 0.10), r=(0.55, 0.78, 0.10), lf=(1, 0, 0.1), rf=(1, 0, 0.1), lp=(0, -1, 0), rp=(0, -1, 0), le=(0.2, -0.8, -0.5), re=(0.2, -0.8, -0.5))
    low = dict(p=(0.29, ANK, 0.06, 0, 0.5), n=(0.29, ANK, 0.0, 0, 0.5))
    return act(46, [(0, EASY), (10, dict(x, e="io", h=(0, 0.48, 0), t=(-0.04, 0, 0), b=(-0.06, 0, 0), eye=(0, 1.0, 4))), (17, dict(e="io", h=(0, 0.475, 0), t=(-0.02, 0.03, 0.06))), (23, dict(flat, e="hit", h=(0, 0.38, 0.02), t=(0.36, 0, 0), b=(0.02, 0, 0), eye=(1.4, 0.8, 4), **low)), (29, dict(e="io", h=(0.03, 0.385, 0.02), t=(0.34, 0.04, -0.16), eye=(-1.0, 0.8, 4))), (34, dict(e="io", h=(-0.02, 0.385, 0.02), t=(0.34, -0.03, 0.08))), (45, dict(EASY, e="io", p=(0.21, ANK, 0.05, 0, 0.35), n=(0.21, ANK, 0.0, 0, 0.35)))]).out()
