"""Arcade: how they stand, line up, hold the ball and lock up, and how they get from one place to another. Seen from behind and
above, so everything is wide: feet, elbows, sway."""
import os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from act import *
from tackle import cached

MOVES, LOOPS = {}, set()
s_, c_ = np.sin, np.cos


def move(f):
    MOVES[f.__name__] = f
    return f


def loop(f):
    LOOPS.add(f.__name__)
    return move(f)


def up(a, k, ph=0.0):
    """A foot that taps k times a round."""
    return max(0.0, s_(k * a + ph))


# ── the offensive line: five men, five ways, and none of them quite still ───────────────────────────────────────────────
def line(hand, high, bow, wide, back, rock, k=1, n=48, elbow=0.30, heel=0.7, head=0.55, w2=0.0, ph=0.0):
    x = 1 if hand == "R" else -1
    f = lambda a: dict(h=(0.012 * s_(a + ph) + w2, high + 0.010 * s_(2 * k * a + ph), -0.075 + rock * s_(k * a + ph)), t=(bow, 0.03 * s_(a + ph) * 2, 0.0), b=(0.24, 0.05 * s_(a + ph + 0.6), 0.10 * x),
                       p=(wide, ANK, 0.06 if x > 0 else -0.10, 0 if x > 0 else heel, 0.35), n=(wide, ANK, -0.10 if x > 0 else 0.06, heel if x > 0 else 0, 0.35), eye=(0.8 * s_(a + ph), head, 5),
                       l=(elbow, 0.66, 0.10), r=(elbow, 0.66, 0.10), le=(1, 0.1, -0.3), re=(1, 0.1, -0.3))
    m = loops(n, f)
    d = ground(0.25 + 0.05, 0.075)
    x_ = np.array([SGN["n" if x > 0 else "p"], 1, 1])
    m.hand("n" if x > 0 else "p", *[[(0, tuple(np.array(v, float) * x_))] for v in d[:4]])
    knee(m, "p" if x > 0 else "n", 0.30)
    return m.out()


@loop
def stOl3():
    return line("R", 0.375, 0.92, 0.205, 0.2, 0.012)


@loop
def stOl3b():
    return line("L", 0.40, 0.80, 0.23, 0.2, 0.02, 2, 60, heel=0.5, head=0.8, ph=1.4)


@loop
def stOlC():
    # the center: both hands down over the ball, tail high
    m = loops(54, lambda a: dict(h=(0.008 * s_(a), 0.43 + 0.008 * s_(2 * a), -0.10), t=(1.12, 0, 0), b=(0.22, 0.03 * s_(a), 0), p=(0.225, ANK, 0.0, 0, 0.35), n=(0.225, ANK, 0.0, 0, 0.35), eye=(0.6 * s_(a), 0.45, 4)))
    for s, x in (("p", 1), ("n", -1)):
        m.hand(s, [(0, (x * 0.075, 0.115, 0.29))], [(0, (0, -0.8, 0.5))], [(0, (-x * 0.9, 0, -0.1))], [(0, (x * 0.9, 0.2, -0.3))])
    return m.out()


@loop
def stOl2():
    # up in a two-point, forearms on his thighs, bouncing
    m = loops(40, lambda a: dict(h=(0.014 * s_(a), 0.40 + 0.016 * s_(2 * a), -0.085), t=(0.62, 0.05 * s_(a), 0), b=(0.18, -0.05 * s_(a), 0), p=(0.235, ANK, 0.05, 0, 0.4), n=(0.235, ANK, -0.05, 0, 0.4), eye=(1.2 * s_(a), 0.85, 5)))
    knee(m, "p", 0.42), knee(m, "n", 0.42)
    return m.out()


@loop
def stOl2b():
    # hands out in front of him already, weight going side to side
    m = loops(56, lambda a: dict(h=(0.035 * s_(a), 0.395 + 0.010 * s_(2 * a), -0.07), t=(0.46, 0.10 * s_(a), 0), b=(0.14, -0.12 * s_(a), 0), p=(0.24, ANK, 0.08, 0, 0.35), n=(0.24, ANK, -0.06, 0.35, 0.35), l=(0.26, 0.60, 0.22), r=(0.26, 0.60, 0.22), lf=(-0.1, 0.5, 0.85), rf=(-0.1, 0.5, 0.85), le=(1, -0.3, -0.2), re=(1, -0.3, -0.2), eye=(1.6 * s_(a), 0.85, 5)))
    return m.out()


# ── the defensive front ─────────────────────────────────────────────────────
def front(hands, high, bow, wide, stag, n, rock, free=None, head=0.4, hz=0.36):
    f = lambda a: dict(h=(0.010 * s_(a), high + 0.012 * s_(2 * a), -0.02 + rock * s_(2 * a)), t=(bow, 0.04 * s_(a), 0), b=(0.16, 0, 0), p=(wide, ANK, stag, 0.25, 0.2), n=(wide, ANK, -stag, 0.95, 0.2), eye=(0.5 * s_(a), head, 4),
                       l=free or (0.30, 0.70, -0.06), lf=(0, 0.3, 0.9), le=(0.8, 0.5, -0.6))
    m = loops(n, f)
    for s in hands:
        x = np.array([SGN[s], 1, 1])
        d = ground(hz, 0.10 if len(hands) > 1 else 0.05)
        m.hand(s, *[[(0, tuple(np.array(v, float) * x))] for v in d[:4]])
    return m.out()


@loop
def stDl3():
    return front("n", 0.375, 1.12, 0.17, 0.11, 44, 0.018)


@loop
def stDl4():
    return front("pn", 0.35, 1.18, 0.20, 0.07, 36, 0.022)


@loop
def stDl3b():
    return front("n", 0.40, 1.02, 0.21, 0.15, 60, 0.03, (0.33, 0.62, 0.10), 0.7, 0.33)


@loop
def stEdge():
    # a sprinter: long stagger, arm cocked back, rocking to go
    return loops(38, lambda a: dict(h=(0.0, 0.405 + 0.014 * s_(2 * a), 0.035 + 0.03 * s_(a)), t=(0.72, 0.05, 0), b=(0.16, 0, -0.25), p=(0.13, ANK, 0.20, 0, 0.05), n=(0.14, ANK, -0.20, 1.0, 0.1), l=(0.26, 0.60, 0.26 + 0.03 * s_(a)), r=(0.30, 0.62, -0.20 - 0.03 * s_(a)), lf=(0, 0, 1), rf=(0, -0.3, 0.9), re=(0.5, 0.6, -0.7), eye=(0, 0.7, 4))).out()


# ── linebackers and backs ───────────────────────────────────────────────────
@loop
def stLb1():
    # bouncing toe to toe, arms hanging wide like a gunslinger
    return loops(26, lambda a: dict(h=(0.05 * s_(a), 0.42 + 0.028 * abs(s_(a)), -0.05), t=(0.44, 0.12 * s_(a), 0), b=(0.16, -0.14 * s_(a), 0.1 * s_(a)), p=(0.225, ANK + 0.05 * up(a, 1), 0.02, 0.3 * up(a, 1), 0.3), n=(0.225, ANK + 0.05 * up(a, 1, np.pi), -0.02, 0.3 * up(a, 1, np.pi), 0.3),
                              l=(0.33, 0.58, 0.14), r=(0.33, 0.58, 0.14), lf=(0.2, -0.3, 0.9), rf=(0.2, -0.3, 0.9), le=(1, 0.1, -0.4), re=(1, 0.1, -0.4), eye=(0, 0.85, 5))).out()


@loop
def stLb2():
    m = loops(64, lambda a: dict(h=(0.02 * s_(a), 0.395 + 0.012 * s_(2 * a), -0.09), t=(0.72, 0.06 * s_(a), 0), b=(0.20, 0, 0.12 * s_(a)), p=(0.24, ANK, 0.03, 0, 0.4), n=(0.24, ANK, -0.03, 0, 0.4), eye=(2.4 * s_(a), 0.95, 5)))
    knee(m, "p", 0.30), knee(m, "n", 0.30)
    return m.out()


@loop
def stLb3():
    # prowling: one arm forward, one back, creeping on the spot
    return loops(34, lambda a: dict(h=(0.03 * s_(a), 0.425 + 0.012 * s_(2 * a), 0.0), t=(0.5, 0.06 * s_(a), 0.12 * s_(a)), b=(0.14, 0, -0.35 * s_(a)), p=(0.17, ANK + 0.09 * up(a, 1), 0.05 * c_(a) + 0.03, 0.5 * up(a, 1), 0.15), n=(0.17, ANK + 0.09 * up(a, 1, np.pi), -0.05 * c_(a) - 0.03, 0.5 * up(a, 1, np.pi), 0.15),
                              l=(0.28, 0.62, 0.14 - 0.12 * s_(a)), r=(0.28, 0.62, 0.14 + 0.12 * s_(a)), eye=(0, 0.85, 5))).out()


@loop
def stDb1():
    # in his face: down low, arms spread, sliding his weight
    return loops(30, lambda a: dict(h=(0.045 * s_(a), 0.365 + 0.016 * s_(2 * a), -0.07), t=(0.58, 0.12 * s_(a), 0), b=(0.18, -0.12 * s_(a), 0), p=(0.23, ANK, 0.02, 0.3, 0.25), n=(0.23, ANK, -0.02, 0.3, 0.25), l=(0.30, 0.68, 0.23), r=(0.30, 0.68, 0.23), lf=(0.1, 0.8, 0.6), rf=(0.1, 0.8, 0.6), lp=(-0.2, 0, 1), rp=(-0.2, 0, 1), le=(1, -0.3, -0.2), re=(1, -0.3, -0.2), eye=(0, 0.75, 3))).out()


@loop
def stDb2():
    # off the ball: loose, arms swinging, on his toes
    return loops(32, lambda a: dict(h=(0.03 * s_(a), 0.44 + 0.022 * abs(s_(a)), -0.03), t=(0.34, 0.08 * s_(a), 0.15), b=(0.12, -0.1 * s_(a), 0), p=(0.15, ANK, -0.13, 0.75, 0.15), n=(0.17, ANK, 0.07, 0.15, 0.3), l=(0.31, 0.55, 0.05 + 0.05 * s_(a)), r=(0.31, 0.55, 0.12 - 0.05 * s_(a)), lf=(0.2, -0.7, 0.6), rf=(0.2, -0.7, 0.6), le=(1, 0.2, -0.5), re=(1, 0.2, -0.5), eye=(0.8 * s_(a), 0.85, 5))).out()


@loop
def stSafety():
    # tall, feet wide, hands on hips, scanning
    return loops(80, lambda a: dict(h=(0.028 * s_(a), 0.50 + 0.008 * s_(2 * a), 0), t=(0.10, 0.07 * s_(a), 0), b=(0.02, -0.1 * s_(a), 0.2 * s_(a)), p=(0.20, ANK, 0.03, 0, 0.4), n=(0.20, ANK, -0.02, 0, 0.4), l=(0.145, 0.60, 0.03), r=(0.145, 0.60, 0.03), lf=(-0.7, -0.4, -0.4), rf=(-0.7, -0.4, -0.4), lp=(-0.3, -0.2, -0.9), rp=(-0.3, -0.2, -0.9), le=(1, 0.25, -0.35), re=(1, 0.25, -0.35), eye=(3 * s_(a), 0.95, 4))).out()


@loop
def stRb1():
    m = loops(52, lambda a: dict(h=(0.02 * s_(a), 0.40 + 0.014 * s_(2 * a), -0.09), t=(0.70, 0.07 * s_(a), 0), b=(0.16, 0, 0), p=(0.215, ANK, 0.02, 0, 0.35), n=(0.215, ANK, -0.02, 0, 0.35), eye=(1.0 * s_(a), 0.9, 5)))
    knee(m, "p", 0.28), knee(m, "n", 0.28)
    return m.out()


@loop
def stRb2():
    # bouncing, ready to take it: arms bent wide
    return loops(24, lambda a: dict(h=(0.035 * s_(a), 0.43 + 0.03 * abs(s_(a)), -0.03), t=(0.42, 0.08 * s_(a), 0), b=(0.14, -0.1 * s_(a), 0), p=(0.19, ANK + 0.06 * up(a, 1), 0.03, 0.5 * up(a, 1), 0.2), n=(0.19, ANK + 0.06 * up(a, 1, np.pi), -0.02, 0.5 * up(a, 1, np.pi), 0.2), l=(0.29, 0.64, 0.18), r=(0.29, 0.64, 0.18), lf=(-0.2, 0.4, 0.9), rf=(-0.2, 0.4, 0.9), le=(1, -0.2, -0.4), re=(1, -0.2, -0.4), eye=(0, 0.9, 5))).out()


# ── receivers ───────────────────────────────────────────────────────────────
@loop
def stWr1():
    # track start without the blocks
    return loops(40, lambda a: dict(h=(0, 0.42 + 0.012 * s_(2 * a), 0.09 + 0.018 * s_(a)), t=(0.70, 0.04, 0), b=(0.10, 0, -0.2), p=(0.09, ANK, 0.25, 0, 0.0), n=(0.10, ANK, -0.21, 1.05, 0.0), l=(0.27, 0.58, -0.17), r=(0.25, 0.62, 0.27), lf=(0, -0.4, 0.9), rf=(0, 0.1, 1), le=(0.6, 0.6, -0.6), eye=(0, 0.8, 5))).out()


@loop
def stWr2():
    # upright and cocky, shaking his hands loose
    return loops(30, lambda a: dict(h=(0.03 * s_(a), 0.47 + 0.014 * abs(s_(a)), 0.03), t=(0.26, 0.08 * s_(a), 0), b=(0.08, -0.1 * s_(a), 0), p=(0.13, ANK, 0.17, 0, 0.1), n=(0.14, ANK, -0.14, 0.85, 0.1), l=(0.30, 0.57 + 0.03 * s_(2 * a), 0.10), r=(0.30, 0.57 - 0.03 * s_(2 * a), 0.10), lf=(0.2, -0.6, 0.7), rf=(0.2, -0.6, 0.7), le=(1, 0.2, -0.4), re=(1, 0.2, -0.4), eye=(1.2 * s_(a), 0.9, 4))).out()


@loop
def stWr3():
    m = loops(56, lambda a: dict(h=(0, 0.385 + 0.010 * s_(2 * a), 0.06 + 0.012 * s_(a)), t=(0.86, 0, 0), b=(0.14, 0, 0.12), p=(0.11, ANK, 0.23, 0, 0.0), n=(0.12, ANK, -0.20, 1.0, 0.05), l=(0.28, 0.62, 0.02), r=(0.31, 0.58, -0.10), le=(1, 0.4, -0.4), re=(0.8, 0.6, -0.5), eye=(1.5 + s_(a), 0.7, 4)))
    knee(m, "p", 0.25)
    return m.out()


# ── the quarterback ─────────────────────────────────────────────────────────
@loop
def stQbGun():
    # wide, knees bent, hands out calling for it, heels going
    return loops(28, lambda a: dict(h=(0.028 * s_(a), 0.425 + 0.018 * s_(2 * a), -0.04), t=(0.34, 0.06 * s_(a), 0), b=(0.16, -0.06 * s_(a), 0), p=(0.205, ANK + 0.03 * up(a, 1), 0.05, 0.35 * up(a, 1), 0.3), n=(0.205, ANK + 0.03 * up(a, 1, np.pi), -0.03, 0.35 * up(a, 1, np.pi), 0.3), l=(0.13, 0.69, 0.31), r=(0.13, 0.69, 0.31), lf=(-0.05, 0.3, 0.95), rf=(-0.05, 0.3, 0.95), lp=(-0.6, 0.3, 0.7), rp=(-0.6, 0.3, 0.7), le=(1, -0.35, -0.1), re=(1, -0.35, -0.1), eye=(1.4 * s_(a), 0.85, 4))).out()


@loop
def stQbUnder():
    m = loops(44, lambda a: dict(h=(0.012 * s_(a), 0.405 + 0.010 * s_(2 * a), -0.06), t=(0.50, 0.03 * s_(a), 0), b=(0.20, 0, 0), p=(0.215, ANK, 0.03, 0, 0.3), n=(0.215, ANK, -0.02, 0.2, 0.3), le=(1, 0, -0.2), re=(1, 0, -0.2), eye=(2.4 * s_(a), 0.95, 5)))
    for s, x, y in (("p", 1, 0.40), ("n", -1, 0.44)):
        m.hand(s, [(0, (x * 0.03, y, 0.24))], [(0, (-x * 0.1, -0.1 if s == "p" else 0.25, 0.95))], [(0, (0, 1 if s == "p" else -1, 0.15))], [(0, (x * 1.0, 0.1, -0.2))])
    return m.out()


def two(m, ball, w=((0, 1),)):
    """Both hands on a ball held by his chest (keys on a man standing straight)."""
    b = curve(ball, m.n) if not isinstance(ball, np.ndarray) else ball
    for s, x in (("p", 1), ("n", -1)):
        t = norm(np.array([x * 0.9, -0.12, -0.38 if s == "n" else -0.05]))
        f = np.array([-x * 0.1, 0.7, 0.6])
        f = norm(f - t * (f @ t))
        m.arm(s, b + t * 0.068 - f * 0.05, [(0, f)], [(0, -t)], [(0, (x * 1.0, -0.35, 0.1))], w)
    return m


def pocket(n, k, high, turn, wide, sway, by):
    # up on his toes, ball cocked, feet never still
    f = lambda a: dict(h=(sway * s_(a), high + 0.022 * abs(s_(k * a)), -0.01), t=(0.10, 0.07 * s_(a), turn), b=(0.06, -0.06 * s_(a), 0.12 + 0.06 * s_(a)),
                       p=(wide, ANK + 0.055 * up(a, k), 0.07, 0.55 * up(a, k) + 0.1, 0.1), n=(wide, ANK + 0.055 * up(a, k, np.pi), -0.07, 0.55 * up(a, k, np.pi) + 0.1, 0.4), eye=(2.0 * s_(a), 0.95, 6))
    m = loops(n, f)
    t = np.arange(n) / n * 2 * np.pi
    return two(m, np.stack([-0.10 + 0.012 * s_(t), by - 0.05 + 0.016 * s_(2 * k * t), np.full(n, 0.20)], 1)).out()


@loop
def pkHold1():
    return pocket(32, 2, 0.45, -0.70, 0.185, 0.03, 0.85)


@loop
def pkHold2():
    return pocket(44, 2, 0.43, -0.85, 0.215, 0.045, 0.90)


@loop
def pkAim():
    # lining it up: sunk on his back leg, ball cocked high behind his ear, front shoulder at the target
    n = 30
    m = loops(n, lambda a: dict(h=(-0.045 + 0.008 * s_(a), 0.415 + 0.010 * s_(2 * a), -0.075), t=(-0.03, 0.17, -0.98), b=(-0.06, 0.06, -0.16 + 0.04 * s_(a)), p=(0.16, ANK, 0.15, 0.25, 0.15), n=(0.18, ANK, -0.11, 0.05, 0.6), eye=(0.8 * s_(a), 0.95, 6)))
    t = np.arange(n) / n * 2 * np.pi
    return two(m, np.stack([-0.205 + 0.006 * np.sin(t), 0.875 + 0.012 * np.sin(2 * t), np.full(n, 0.185)], 1)).out()


# ── locked up: the whole man goes into it, and out of it, and into it again ─────────────────────────────────────────────
PAD = dict(l=(0.15, 0.78, 0.27), r=(0.15, 0.78, 0.27), lf=(0, 0.8, 0.55), rf=(0, 0.8, 0.55), lp=(-0.15, 0, 1), rp=(-0.15, 0, 1), le=(1, -0.25, 0.0), re=(1, -0.25, 0.0))


BEAT = 28


def lock(k, high, bow, wide, lift, drive, sway, surge, rusher=False, tip=0.0, turn=0.0, heel=0.4, back=0.10, eye=0.85):
    """Every one of these goes round in the same time, and the two men of a pair are always in step: as one surges the other
    gives. Each has his head outside the other's, to his own right, so they fit shoulder to shoulder."""
    q = np.pi if rusher else 0.0
    f = lambda a: dict({k_: v_ for k_, v_ in PAD.items() if k_ not in 'lr'}, h=(-0.055 + sway * s_(a), high + 0.026 * abs(s_(k * a)) - 0.02 * s_(a + q), 0.02 + surge * s_(a + q)), t=(bow + 0.20 * s_(a + q), tip + 0.13 * s_(a) * (-1 if rusher else 1), turn + 0.14 * s_(a)), b=(back - 0.10 * s_(a + q), -0.12 * s_(a), -0.24 * s_(a)),
                       l=(0.15, 0.80 + 0.03 * s_(a + q), 0.255 + 0.045 * s_(a + q)), r=(0.15, 0.80 - 0.03 * s_(a + q), 0.255 + 0.045 * s_(a + q)),
                       p=(wide, ANK + lift * up(a, k), drive * c_(k * a), heel + 0.5 * up(a, k), 0.25), n=(wide, ANK + lift * up(a, k, np.pi), -drive * c_(k * a), heel + 0.5 * up(a, k, np.pi), 0.25), eye=(0.35, eye, 2))
    return loops(BEAT, f, tight=2.0).out()


@loop
def blSet():
    return lock(2, 0.375, 0.32, 0.25, 0.06, 0.02, 0.05, 0.035, heel=0.05, back=0.06)


@loop
def blAnchor():
    return lock(1, 0.345, 0.50, 0.26, 0.05, 0.05, 0.03, 0.055, heel=0.1)


@loop
def blDrive():
    return lock(2, 0.385, 0.86, 0.18, 0.12, 0.13, 0.03, 0.06, heel=0.6)


@loop
def blReach():
    return lock(1, 0.39, 0.62, 0.25, 0.09, 0.08, 0.06, 0.04, tip=-0.12, turn=0.35, heel=0.3)


@loop
def ruBull():
    return lock(2, 0.385, 0.88, 0.17, 0.12, 0.14, 0.025, 0.06, True, heel=0.7)


@loop
def ruFight():
    return lock(1, 0.40, 0.56, 0.21, 0.09, 0.07, 0.08, 0.04, True, heel=0.3)


@loop
def ruEdge():
    return lock(1, 0.375, 0.66, 0.19, 0.10, 0.12, 0.04, 0.04, True, tip=0.30, turn=0.40, heel=0.5)


# ── waiting around ──────────────────────────────────────────────────────────
@loop
def idHips():
    return loops(64, lambda a: dict(h=(0.035 * s_(a), 0.505 + 0.010 * s_(2 * a), 0), t=(0.02, 0.10 * s_(a), 0), b=(-0.02 + 0.03 * s_(2 * a), -0.15 * s_(a), 0.12 * s_(a)), p=(0.19, ANK, 0.05, 0, 0.45), n=(0.17, ANK, -0.03, 0, 0.35), l=(0.145, 0.60, 0.03), r=(0.145, 0.60, 0.03), lf=(-0.7, -0.4, -0.4), rf=(-0.7, -0.4, -0.4), lp=(-0.3, -0.2, -0.9), rp=(-0.3, -0.2, -0.9), le=(1, 0.25, -0.3), re=(1, 0.25, -0.3), eye=(2 * s_(a), 0.85, 4))).out()


@loop
def idKnees():
    m = loops(48, lambda a: dict(h=(0.012 * s_(a), 0.44 + 0.012 * s_(2 * a), -0.10), t=(0.86, 0.03 * s_(a), 0), b=(0.26 + 0.09 * s_(2 * a), 0, 0), p=(0.20, ANK, 0.0, 0, 0.35), n=(0.20, ANK, 0.0, 0, 0.35), eye=(0.6 * s_(a), 0.35, 2.5)))
    knee(m, "p", 0.22), knee(m, "n", 0.22)
    return m.out()


@loop
def idStand():
    # bouncing on his toes, arms loose, can't wait for the next one
    return loops(28, lambda a: dict(h=(0.035 * s_(a), 0.462 + 0.03 * abs(s_(a)), -0.02), t=(0.22, 0.10 * s_(a), 0), b=(0.08, -0.14 * s_(a), 0.12 * s_(a)), p=(0.20, ANK + 0.03 * up(a, 1), 0.04, 0.6 * up(a, 1), 0.25), n=(0.19, ANK + 0.03 * up(a, 1, np.pi), -0.03, 0.6 * up(a, 1, np.pi), 0.3), l=(0.31, 0.57, 0.12), r=(0.31, 0.57, 0.12), lf=(0.25, -0.8, 0.5), rf=(0.25, -0.8, 0.5), le=(1, 0.1, -0.5), re=(1, 0.1, -0.5), eye=(1.5 * s_(a), 0.85, 5))).out()


@loop
def idWalkOff():
    # rolling his shoulders and neck, one fist in his palm
    return loops(52, lambda a: dict(h=(0.03 * s_(a), 0.50 + 0.012 * s_(2 * a), 0), t=(0.06, 0.09 * s_(a), 0), b=(0.10 + 0.08 * c_(2 * a), -0.12 * s_(a), 0.22 * s_(a)), p=(0.20, ANK, 0.05, 0, 0.35), n=(0.18, ANK, -0.05, 0.1, 0.35), l=(0.03, 0.70, 0.25 + 0.03 * s_(4 * a)), r=(0.05, 0.70, 0.25 - 0.03 * s_(4 * a)), lf=(-0.6, 0.4, 0.6), rf=(-0.6, 0.4, 0.6), lp=(-0.7, 0, -0.6), rp=(-0.7, 0, -0.6), le=(1, -0.1, 0), re=(1, -0.1, 0), eye=(1.4 * s_(a), 0.7 + 0.3 * c_(a), 4))).out()


# ── getting about. Left foot lands at the start; what a round covers is in STRIDE (heights) ─────────────────────────────
STRIDE = {}


# how high the knee drives and how far it folds on the way through (radians)
# … and how far his toes clear the grass (heights)
SWING = dict(goWalk=(0.62, 1.15, 0.03), goJog=(1.0, 1.75, 0.06), goRun=(1.28, 2.0, 0.085), goSprint=(1.45, 2.1, 0.10), goPound=(1.1, 1.6, 0.06), goBack=(0.75, 1.25, 0.045), goDrive=(0.72, 1.2, 0.045))


# when in the swing the knee is highest and the leg most folded, and how sharply
HUMP = [(0.55, 1.5), (0.55, 1.5)]


def swing(m, t, stance, knee_up, fold, clear):
    """The leg in the air by its joints: it folds, the knee drives through high, and it reaches for the grass."""
    h0, q0 = m.h.copy(), m.q.copy()
    m.legs(0.1, 0.992)
    h = m.h.copy()
    m.h, m.q = h.copy(), q0
    _, W = fk(m.q, m.h)
    a, b = 0.2425, 0.2425
    for s, ph in (("p", 0.0), ("n", 0.5)):
        u = (t + ph) % 1.0
        hip, L = W[:, I("thigh" + s)], m.loc(m.ank[s])
        air = np.where(u >= stance)[0]
        air = air[np.argsort(u[air])]
        i0, i1 = (air[0] - 1) % m.n, (air[-1] + 1) % m.n

        def bend(i):
            z, y = L[i, 2] - hip[i, 2], L[i, 1] - hip[i, 1]
            D = min(np.hypot(z, y), (a + b) * 0.995)
            return np.arctan2(z, -y) + np.arccos(np.clip(D / (2 * a), -1, 1)), np.arccos(np.clip(D * D / (2 * a * b) - 1, -1, 1))

        (A0, F0), (A1, F1) = bend(i0), bend(i1)
        k = len(air) + 1
        # (It leaves the grass and comes down on it going back as fast as the grass does: it never skids.)
        (a_, f_), (a__, f__) = bend((i0 - 1) % m.n), bend((i1 + 1) % m.n)
        s0, s1 = ((A0 - a_) * k, (F0 - f_) * k), ((a__ - A1) * k, (f__ - F1) * k)
        for j, i in enumerate(air):
            w = (j + 1) / k
            e = w * w * (3 - 2 * w)
            hump = lambda c, p: np.sin(np.pi * w ** (np.log(0.5) / np.log(c))) ** p
            h1, h2 = w * (1 - w) ** 2, w * w * (w - 1)
            A = A0 + (A1 - A0) * e + s0[0] * h1 + s1[0] * h2 + max(0, knee_up - (A0 + (A1 - A0) * 0.8)) * hump(*HUMP[0])
            F = F0 + (F1 - F0) * e + s1[1] * h2 + max(0, fold - (F0 + F1) / 2) * hump(*HUMP[1])
            L[i, 2] = hip[i, 2] + a * np.sin(A) + b * np.sin(A - F)
            y = hip[i, 1] - a * np.cos(A) - b * np.cos(A - F)
            least = 0.014 - rot(axis(X, np.array(m.pit[s][i])), TOE)[1] + clear * np.sin(np.pi * w) ** 0.7
            L[i, 1] = 0.5 * (y + least + np.hypot(y - least, 0.02 * np.sin(np.pi * w)))
        m.ank[s] = rot(axis(Y, m.yaw), L) + np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1)


def gait(name, n, far, stance, high, bounce, bow, wide, lift, heel, tuck, arm, side=0.0, coil=0.5, sway=0.02, tip=0.05, back=0.12, land=0.05, push=0.95, hands=None, fists=True, eye=0.9, out=0.05, knee_=0.0, split=0.13):
    """One round of two steps. far = heights a round (below 0 backwards; side = to his left instead). lift = how high the knee
    drives, heel = how far the heel comes up behind, arm = how far the fists travel."""
    STRIDE[name] = (abs(side) or abs(far)) * (1 if far >= 0 else -1)
    m = Man(n, 0.0)
    t = np.arange(n) / n
    v = np.array([side, far])
    for k, (s, ph) in enumerate((("p", 0.0), ("n", 0.5))):
        x = SGN[s]
        a, pit = np.zeros((n, 3)), np.zeros(n)
        for i in range(n):
            u = (t[i] + ph) % 1.0
            c = np.array([x * wide, 0, 0.0])
            if u < stance:
                w = u / stance
                g = np.array([0.5 - w, 0, 0.5 - w]) * stance
                p = c + np.array([v[0], 0, v[1]]) * g
                rise = ease((w - 0.45) / 0.55)
                pit[i] = land * (1 - ease(w / 0.25)) + push * rise * (1 if far > 0 else 0.5)
                a[i] = p + [0, ANK, 0] + (TOE - rot(axis(X, np.array(max(pit[i], 0.0))), TOE))
                m.c[i] |= 1 << k
            else:
                w = (u - stance) / (1 - stance)
                e = ease(w) * 0.6 + w * 0.4
                g = -0.5 * stance + stance * e
                p = c + np.array([v[0], 0, v[1]]) * g
                # heel up behind him first, then the knee through high, then down
                up1, up2 = np.sin(np.pi * np.clip(w / 0.72, 0, 1)), np.sin(np.pi * np.clip((w - 0.25) / 0.75, 0, 1))
                a[i] = p + [0, ANK + heel * up1 ** 1.2 * 0.8 + lift * up2 ** 1.3, (-split * np.sin(np.pi * np.clip(w / 0.55, 0, 1)) * np.sign(far or 1) + split * 1.15 * np.sin(np.pi * np.clip((w - 0.35) / 0.65, 0, 1)) * (1 if far > 0 else -0.3)) * (1 if not side else 0)]
                pit[i] = push * (1 - ease(w / 0.2)) * (1 if far > 0 else 0.5) + tuck * up1 + land * ease((w - 0.75) / 0.25)
        # (The foot in the air goes round in one smooth sweep: no corners where one part of it hands over to the next.)
        air = np.array([(t[i] + ph) % 1.0 >= stance for i in range(n)])
        for _ in range(3):
            z, y = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4, (np.roll(pit, 1) + 2 * pit + np.roll(pit, -1)) / 4
            # (Where it is on the grass it goes straight back; the ground is what moves.)
            inner = air & np.roll(air, 1) & np.roll(air, -1)
            a[inner], pit[inner] = z[inner], y[inner]
        m.ank[s], m.pit[s], m.fyaw[s] = a, pit, np.full(n, x * out)
    w = 2 * np.pi * t
    # down as he lands, up as he flies
    b = -np.cos(2 * w - 2 * np.pi * stance * 0.9)
    m.h = np.stack([sway * np.sin(w + 0.4), high + bounce * b, np.full(n, 0.0)], 1)
    q = np.cos(w - 0.35)
    m.q[:, 0] = mul(axis(Y, -coil * 0.45 * q), mul(axis(Z, tip * np.sin(w + 0.4)), axis(X, bow + 0.05 * b)))
    for bn, k in (("spine", 0.5), ("chest", 0.5)):
        m.q[:, I(bn)] = mul(axis(Y, coil * 1.35 * np.cos(w - 0.65) * k), mul(axis(Z, -tip * 1.7 * np.sin(w + 0.1) * k), axis(X, np.full(n, back * k) - 0.04 * b * k)))
    swing(m, t, stance, *SWING[name])
    m.legs(0.10 + knee_, 0.992)
    for s, sg in (("p", -1), ("n", 1)):
        x = SGN[s]
        z = np.cos(w - 0.55) * sg
        if hands:
            m.arm(s, *[[(0, (x * c[0], c[1], c[2]))] for c in hands])
            continue
        f = (z + 1) / 2
        # fist by his chin in front, behind his hip at the back, elbow always out
        pos = np.stack([x * (0.245 - 0.075 * f), 0.60 + (0.31 * f ** 1.4 + 0.07 * (1 - f)) * min(arm, 1.05), -0.19 * arm + (0.19 * arm + 0.185) * f], 1)
        m.arm(s, pos, np.stack([-x * 0.15 * np.ones(n), -0.35 + 1.25 * f, 0.9 - 0.45 * f], 1), [(0, (-x * 0.95, -0.1, 0.1))], [(0, (x * 0.8, -0.1, -0.75))])
    m.head([(i, (0.0, eye, 5)) for i in range(n)], 0.9)
    return m.out()


@loop
def goWalk():
    # a strut: shoulders rolling, heels first
    return gait("goWalk", 30, 0.74, 0.60, 0.515, 0.012, 0.05, 0.11, 0.045, 0.05, 0.5, 0.42, coil=0.42, sway=0.030, tip=0.09, back=0.02, land=-0.25, push=0.7, out=0.18, split=0.04)


@loop
def goJog():
    return gait("goJog", 22, 1.00, 0.42, 0.475, 0.030, 0.24, 0.10, 0.10, 0.16, 0.9, 0.75, coil=0.46, sway=0.022, tip=0.07)


@loop
def goRun():
    return gait("goRun", 18, 1.28, 0.34, 0.470, 0.036, 0.42, 0.095, 0.16, 0.24, 1.15, 0.9, coil=0.56, tip=0.07, back=0.10, split=0.17)


@loop
def goSprint():
    return gait("goSprint", 16, 1.52, 0.28, 0.468, 0.034, 0.56, 0.09, 0.21, 0.29, 1.25, 0.88, coil=0.64, tip=0.06, back=0.08, split=0.21)


@loop
def goPound():
    # a big man: wide, heavy, the whole field shakes
    return gait("goPound", 20, 1.16, 0.42, 0.455, 0.040, 0.34, 0.155, 0.12, 0.15, 0.9, 0.85, coil=0.42, sway=0.045, tip=0.15, back=0.12, out=0.2, split=0.12)


@loop
def goDrive():
    # driving a man: short hard steps, hips low, never standing up
    return gait("goDrive", 20, 0.52, 0.58, 0.405, 0.016, 0.66, 0.17, 0.09, 0.05, 0.5, 0.6, coil=0.25, sway=0.03, tip=0.08, back=0.12, land=0.15, push=0.8, out=0.2, split=0.05)


@loop
def goBack():
    return gait("goBack", 18, -0.92, 0.46, 0.405, 0.018, 0.34, 0.15, 0.09, 0.05, 0.4, 0.6, coil=0.22, sway=0.03, tip=0.08, back=0.16, land=0.4, push=0.5, split=0.08)


@loop
def goSide():
    # shuffling to his left, never crossing: arms out
    n = 16
    f = lambda a: dict(h=(0.02 * s_(a), 0.385 + 0.03 * abs(s_(a)), -0.05), t=(0.44, 0.10, 0), b=(0.16, -0.06, 0), p=(0.245 + 0.125 * c_(a), ANK + 0.07 * up(a, 1, np.pi), 0.02, 0.35, 0.25), n=(0.245 + 0.125 * c_(a), ANK + 0.07 * up(a, 1), -0.02, 0.35, 0.2), l=(0.32, 0.64, 0.17), r=(0.32, 0.64, 0.17), lf=(0.2, 0.3, 0.9), rf=(0.2, 0.3, 0.9), le=(1, -0.1, -0.3), re=(1, -0.1, -0.3), eye=(0, 0.8, 4))
    STRIDE["goSide"] = 0.5
    return loops(n, f).out()


def make(part=0, of=1):
    r = cached(MOVES, __file__, part, of)
    for k in r:
        if k in LOOPS:
            r[k][0]["loop"] = True
    return r


if __name__ == "__main__":
    a = [x for x in sys.argv if re.fullmatch(r"\d+/\d+", x)]
    p, o = map(int, a[0].split("/")) if a else (0, 1)
    save(make(p, o), f"astand{p}" if a else "astand")
