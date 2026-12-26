"""Pack nfl-duel: receiver against corner (ONE-ON-ONE). First what a player has to read on the corner from behind the receiver, on a phone: so each is a
shape of its own, not a small change of the last one. Where his feet are, which way he leans, where his arms are. Drawn big on purpose.
  cbShade (sits on one side: his left; turned over for the other), cbPress (up in his face), cbOff (off, with time), cbLoad (the hands are about to come),
  cbOpen (hips open to his left), cbBite (he has gone for the fake, to his left), cbBeat (beaten, chasing)."""
from two_kit import *
import two_catches as C
import two_routes as R
from two_routes import GUARD, DRIVE, GONE, FAST

MOVES = {}
A = C.A
from act import act


def move(f):
    MOVES[f.__name__] = f
    return f


s_, c_ = np.sin, np.cos


def waits(n, f):
    """A loop: f(a), a = 2 pi a round. His feet stay where they are; everything over them is alive."""
    m = draw(n, [(i, {**f(2 * np.pi * i / n), "e": "io"}) for i in range(n)], (0, 0), loop=True, soft=1.0, tight=2.2, mask=False)
    return {**m.out(), "loop": True}


# ── at the line ─────────────────────────────────────────────────────────────
@move
def cbShade():
    # he has shut the door on one side: that foot up, that knee out, all of him leaning over it and the arm barred across it. The other side is wide open
    return waits(44, lambda a: dict(h=(0.115 + 0.020 * s_(a), 0.395 + 0.014 * c_(2 * a), 0.02), t=(0.30, -0.20 + 0.03 * s_(a), -0.55), b=(0.10, -0.12, 0.18), p=(0.36, ANK, 0.17, 0.0, 0.55), n=(0.11, ANK, -0.17, 0.10, 0.55), eye=(0.25, 0.80, 4),
                                    l=(0.44 + 0.012 * s_(2 * a), 0.72 + 0.02 * c_(a), 0.21), lf=(0.62, 0.55, 0.55), lp=(-0.25, 0.1, 0.95), le=(0.8, -0.35, -0.5), r=(0.13, 0.66 + 0.015 * c_(a), 0.27), rf=(-0.45, 0.45, 0.75), rp=(-0.5, -0.1, 0.8), re=(1, -0.3, -0.2)))


@move
def cbPress():
    # square, low and wide as a gate, both hands up by his chin with the palms out: he is not letting anybody by
    return waits(36, lambda a: dict(h=(0.045 * s_(a), 0.375 + 0.016 * c_(2 * a), 0.02), t=(0.34, 0.05 * s_(a), 0), b=(0.06, 0, -0.05 * s_(a)), p=(0.275, ANK, 0.05, 0.10, 0.45), n=(0.275, ANK, 0.03, 0.10, 0.45), eye=(0, 0.80, 3),
                                    l=(0.225, 0.905 + 0.018 * s_(a), 0.27), r=(0.225, 0.905 - 0.018 * s_(a), 0.27), lf=(0.12, 0.93, 0.25), rf=(0.12, 0.93, 0.25), lp=(-0.05, -0.2, 0.97), rp=(-0.05, -0.2, 0.97), le=(1, -0.45, -0.1), re=(1, -0.45, -0.1)))


@move
def cbOff():
    # tall and thin: one foot well back, hands hanging loose, up on his toes. He gives you the first yards
    return waits(52, lambda a: dict(h=(0.012 * s_(a), 0.468 + 0.012 * c_(2 * a), -0.03), t=(0.12, 0.02 * s_(a), -0.10), b=(0.05, 0, 0.05 * s_(a)), p=(0.095, ANK, 0.13, 0.05, 0.1), n=(0.105, ANK, -0.17, 0.35, 0.2), eye=(0, 0.95, 6),
                                    l=(0.205 + 0.015 * s_(2 * a), 0.545, 0.13), r=(0.205 - 0.015 * s_(2 * a), 0.545, 0.11), lf=(0.05, -0.75, 0.65), rf=(0.05, -0.75, 0.65), lp=(-0.95, 0.1, 0.1), rp=(-0.95, 0.1, 0.1), le=(0.85, 0, -0.5), re=(0.85, 0, -0.5)))


@move
def cbLoad():
    # the hands go back before they come: elbows shot out behind him like wings, chest dropped, all his weight on his toes. That is the moment
    return draw(18, [(0, dict(h=(0, 0.355, 0.0), t=(0.46, 0, 0), b=(0.06, 0, 0), p=(0.275, ANK, 0.05, 0.10, 0.45), n=(0.275, ANK, 0.03, 0.10, 0.45), eye=(0, 0.8, 3), l=(0.285, 0.83, 0.18), r=(0.285, 0.83, 0.18), lf=(0.12, 0.93, 0.25), rf=(0.12, 0.93, 0.25), lp=(-0.05, -0.2, 0.97), rp=(-0.05, -0.2, 0.97), le=(1, -0.45, -0.1), re=(1, -0.45, -0.1))),
                     (6, dict(e="io", h=(0, 0.325, -0.03), t=(0.60, 0, 0), b=(0.02, 0, 0), p=(0.275, ANK, 0.05, 0.25, 0.45), n=(0.275, ANK, 0.03, 0.25, 0.45), eye=(0, 0.75, 2.5), l=(0.345, 0.745, 0.05), r=(0.345, 0.745, 0.05), lf=(-0.10, 0.45, 0.9), rf=(-0.10, 0.45, 0.9), lp=(-0.5, -0.75, 0.4), rp=(-0.5, -0.75, 0.4), le=(0.75, 0.45, -0.85), re=(0.75, 0.45, -0.85))),
                     (12, dict(e="io", h=(0, 0.318, -0.035))), (17, dict(e="io", h=(0, 0.325, -0.02), t=(0.56, 0, 0)))], (0, 0), tight=1.3).out()


# ── on the way ──────────────────────────────────────────────────────────────
@move
def cbOpen():
    # the gate swings: his left foot dropped far back and out, hips and chest turned right round after it, the left arm thrown open behind him
    return draw(26, [(0, dict(h=(0, 0.42, -0.02), t=(0.26, 0, 0), b=(0.06, 0, 0), p=(0.15, ANK, 0.02, 0.15, 0.2), n=(0.15, ANK, 0.02, 0.15, 0.2), eye=(0, 0.9, 4), l=(0.22, 0.70, 0.22), r=(0.22, 0.70, 0.22), lf=(0, 0.4, 0.9), rf=(0, 0.4, 0.9), lp=(-0.9, 0, 0.1), rp=(-0.9, 0, 0.1), le=(1, -0.2, -0.4), re=(1, -0.2, -0.4))),
                     (6, dict(e="io", h=(0.04, 0.40, -0.05), t=(0.22, -0.10, 0.45), b=(0.08, -0.05, 0.25), p=(0.24, ANK + 0.06, -0.09, 0.2, 0.6), n=(0.15, ANK, 0.03, 0.35, 0.0), l=(0.31, 0.74, 0.13), lf=(0.45, 0.35, 0.6), lp=(-0.5, -0.3, 0.6), le=(0.8, 0, -0.6), r=(0.15, 0.71, 0.29), rf=(-0.35, 0.35, 0.8), rp=(-0.7, -0.25, 0.4), re=(1, -0.15, -0.1))),
                     (14, dict(e="io", h=(0.09, 0.375, -0.11), t=(0.24, -0.14, 0.95), b=(0.08, -0.08, 0.35), p=(0.37, ANK, -0.30, 0.0, 1.35), n=(0.13, ANK, 0.05, 0.55, -0.35), eye=(-1.6, 0.9, 3.5), l=(0.40, 0.78, 0.13), lf=(0.75, 0.35, 0.5), lp=(-0.3, -0.45, 0.8), le=(0.65, -0.1, -0.7), r=(0.09, 0.72, 0.31), rf=(-0.65, 0.3, 0.7), rp=(-0.5, -0.4, 0.6), re=(1, -0.1, 0.2))),
                     (19, dict(e="io", h=(0.10, 0.385, -0.13))), (25, dict(e="io", h=(0.09, 0.40, -0.12), b=(0.08, -0.06, 0.28)))], (0, 0), tight=0.8).out()


@move
def cbBite():
    # he has bought it: a huge step the wrong way, all of him hung out over that foot, both arms flung after it, the other leg left straight behind
    return draw(32, [(0, dict(h=(0, 0.42, -0.02), t=(0.26, 0, 0), b=(0.06, 0, 0), p=(0.15, ANK, 0.02, 0.15, 0.2), n=(0.15, ANK, 0.02, 0.15, 0.2), eye=(0, 0.9, 4), l=(0.22, 0.70, 0.22), r=(0.22, 0.70, 0.22), lf=(0, 0.4, 0.9), rf=(0, 0.4, 0.9), lp=(-0.9, 0, 0.1), rp=(-0.9, 0, 0.1), le=(1, -0.2, -0.4), re=(1, -0.2, -0.4))),
                     (4, dict(e="io", h=(0.06, 0.39, 0.0), t=(0.26, -0.14, 0.08), r=(0.10, 0.74, 0.30), rf=(-0.4, 0.3, 0.8), rp=(-0.7, -0.25, 0.4), re=(1, -0.05, -0.1), l=(0.34, 0.80, 0.18), lf=(0.5, 0.4, 0.6), lp=(-0.4, -0.2, 0.8), le=(0.8, -0.3, -0.5), p=(0.30, ANK + 0.05, 0.06, 0.1, 0.4))),
                     (10, dict(e="io", h=(0.20, 0.335, 0.03), t=(0.26, -0.38, 0.12), b=(0.06, -0.22, 0.15), p=(0.47, ANK, 0.08, 0.0, 0.7), n=(0.21, ANK, 0.0, 0.35, 0.1), eye=(2.2, 0.75, 3), l=(0.45, 0.84, 0.18), lf=(0.80, 0.35, 0.45), lp=(0.1, -0.4, 0.9), le=(0.6, -0.4, -0.6), r=(0.03, 0.77, 0.32), rf=(-0.85, 0.2, 0.45), rp=(-0.2, -0.5, 0.85), re=(0.95, 0.1, 0.3))),
                     (14, dict(e="io", h=(0.225, 0.325, 0.03), t=(0.30, -0.40, 0.12))),
                     # (and sees it: head and arms snap back, the foot can't)
                     (24, dict(e="io", h=(0.17, 0.35, 0.0), t=(0.10, -0.20, -0.25), b=(-0.06, 0.14, -0.25), eye=(-3.0, 0.95, 2.5), l=(0.40, 0.90, 0.12), lf=(0.7, 0.6, 0.3), lp=(0, -0.45, 0.88), le=(0.75, -0.35, -0.5), r=(0.24, 0.78, 0.22), rf=(0.3, 0.4, 0.8), rp=(-0.5, -0.4, 0.7), re=(0.9, -0.1, -0.4))),
                     (31, dict(e="io", h=(0.13, 0.37, 0.0), t=(0.16, -0.10, -0.30)))], (0, 0), tight=0.85).out()


@move
def cbBeat():
    # beaten: head up, leaning so far he nearly falls, one arm stretched out for a man who isn't there any more
    n = 44
    reach = lambda y, **k: dict(r=(0.10, y, 0.43), rf=(0.0, 0.25, 0.97), rp=(-0.15, -0.95, 0.2), re=(1, -0.2, 0.1), **k)
    lean = dict(h=(0, 0.475, 0.03), b=(0.16, 0, -0.22), eye=(0, 1.0, 3), l=(0.28, 0.66, -0.12), lf=(-0.1, 0.2, 0.95), lp=(-0.9, 0, 0.2), le=(0.7, 0, -0.75))
    return R.out(R.draw(n, [(0, dict(P(GONE, **R.MID), al=(0,), ar=(0,), t=(0.36, 0, 0))), (8, P(lean, e="io", t=(0.56, 0.05, 0.05), ar=(1,), al=(0.3,), **reach(0.90))), (18, dict(e="io", t=(0.50, -0.03, -0.03), **reach(0.96))), (28, dict(e="io", t=(0.58, 0.05, 0.05), **reach(0.86))), (36, dict(e="io", t=(0.50, 0, 0), **reach(0.94))), (n - 1, P(GONE, e="io", t=(0.40, 0, 0)))],
                        feet=[], vel=(k1([(0, 2.8), (n - 1, 2.9)], n), np.zeros(n)), yaw=np.zeros(n), **FAST, tight=1.0))


@move
def dlSide():
    # sits right down over the outside foot, head and shoulders thrown that way, then one enormous step across with the arm clubbing through
    n = 30
    return R.out(R.draw(n, [(0, P(GUARD, h=(-0.02, 0.44, 0), t=(0.32, 0.06, -0.1))),
                            (6, dict(e="hit", h=(-0.15, 0.335, 0.01), t=(0.40, 0.52, -0.50), b=(0.04, 0.26, -0.30), r=(0.35, 0.66, 0.12), rf=(0.35, -0.1, 0.9), re=(1, 0.1, -0.5), l=(0.08, 0.80, 0.31), lf=(-0.5, 0.4, 0.75), eye=(-3.5, 0.7, 2.5))), (9, dict(e="io")),
                            (16, dict(e="snap", h=(0.12, 0.385, 0.07), t=(0.66, -0.50, 0.45), b=(0.10, -0.16, 0.38), l=(0.32, 0.58, -0.20), lf=(0.2, -0.5, -0.8), le=(1, 0.2, -0.4), r=(-0.07, 0.80, 0.36), rf=(-0.6, 0.35, 0.7), re=(1, -0.1, 0.1), eye=(3, 0.8, 4))), (19, dict(e="io")),
                            (24, P(GONE, e="io", t=(0.44, -0.10, 0))), (29, P(GONE, e="io"))],
                        feet=[("p", -4, 0.6, 0.02), ("n", 2.2, 8.4, 0.19, 0.02, -0.35), ("p", 11, 15.4, 0.12, 0.05)], **R.way(n, "off"), **FAST, tight=1.0, quick_=0.100))


@move
def dlGo():
    # straight at it: folded nearly flat, one knee up by his chest, arms tearing past his ears
    n = 26
    return R.out(R.draw(n, [(0, P(DRIVE, h=(0, 0.40, 0.0), t=(0.84, 0, 0.18), al=(1,), ar=(1,), l=(0.25, 0.58, -0.24), lf=(0, -0.6, -0.7), lp=(-0.9, 0, 0), le=(0.9, 0.2, -0.4), r=(0.12, 0.76, 0.32), rf=(0, 0.6, 0.8), rp=(-0.9, 0, 0), re=(1, -0.2, 0))),
                            (5, dict(e="hit", h=(0, 0.42, 0.09), t=(0.94, 0, -0.42), b=(0.02, 0, -0.40), l=(0.04, 0.88, 0.37), lf=(0, 0.75, 0.65), r=(0.36, 0.66, -0.18), rf=(0, -0.6, -0.7))),
                            (10, dict(e="hit", h=(0, 0.44, 0.08), t=(0.78, 0, 0.38), b=(0.04, 0, 0.40), l=(0.37, 0.68, -0.17), lf=(0, -0.5, -0.8), r=(0.05, 0.90, 0.35), rf=(0, 0.75, 0.65))),
                            (18, P(GONE, e="io", t=(0.42, 0, 0))), (25, P(GONE, e="io"))],
                        feet=[("n", -3, 2.6, 0.02, -0.06), ("p", 6.2, 10.6, 0.03, 0.04)], **R.way(n, "off"), **FAST, tight=1.2))


@move
def dlStutter():
    # feet on hot coals: five quick stabs wide on the spot, shoulders and hands ticking the other way each time, and then he is gone
    n = 40
    tick = lambda s: dict(e="io", h=(0.045 * s, 0.395, 0.0), t=(0.40, -0.20 * s, 0.30 * s), b=(0.02, 0.16 * s, -0.20 * s), l=(0.27, 0.70 + 0.10 * s, 0.17), r=(0.27, 0.70 - 0.10 * s, 0.17), lf=(0.05, 0.5, 0.85), rf=(0.05, 0.5, 0.85), lp=(-0.9, 0, 0.1), rp=(-0.9, 0, 0.1), le=(1, 0, -0.5), re=(1, 0, -0.5), eye=(2.0 * s, 0.8, 3.5))
    slow = dict(vel=(k1([(0, 0.7), (4, 0.35), (21, 0.35), (25, 1.8), (30, 2.6), (n - 1, 2.65)], n), k1([(0, 0), (n - 1, 0)], n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(GUARD, h=(0, 0.43, 0), t=(0.34, 0, 0))), (4, tick(1)), (8, tick(-1)), (12, tick(1)), (16, tick(-1)), (20, tick(1)),
                            (26, P(DRIVE, e="hit", h=(0, 0.41, 0.08), t=(0.86, -0.06, 0.36), al=(1,), ar=(1,), l=(0.35, 0.62, -0.20), lf=(0, -0.6, -0.7), le=(1, 0.2, -0.4), r=(0.04, 0.88, 0.35), rf=(0, 0.7, 0.7), re=(1, -0.2, 0))),
                            (33, P(GONE, e="io", t=(0.44, 0, 0))), (39, P(GONE, e="io"))],
                        feet=[("p", 2.4, 5.4, 0.13), ("n", 6.4, 9.4, 0.13), ("p", 10.4, 13.4, 0.13), ("n", 14.4, 17.4, 0.13), ("p", 18.4, 21.4, 0.13), ("n", 21.6, 26.4, 0.06, -0.05)], **slow, **FAST, tight=1.1))


@move
def dlKnock():
    # the hands come and he knocks them out of the air: both arms up and round in one big wipe, his shoulder already going by
    n = 28
    return R.out(R.draw(n, [(0, P(GUARD, h=(0, 0.45, 0), t=(0.26, 0, 0))),
                            (4, two(e="snap", h=(-0.03, 0.475, -0.04), t=(0.04, 0.10, -0.55), b=(-0.08, 0.06, -0.40), r=(0.36, 0.98, 0.14), rf=(0.35, 0.9, 0.2), rp=(-0.4, -0.3, 0.8), re=(0.9, -0.3, -0.3), l=(0.0, 1.00, 0.28), lf=(-0.4, 0.85, 0.3), eye=(-0.5, 0.95, 2.5))),
                            (9, dict(e="hit", h=(0.06, 0.375, 0.07), t=(0.58, -0.28, 0.62), b=(0.16, -0.08, 0.50), r=(-0.17, 0.70, 0.33), rf=(-0.85, -0.3, 0.4), rp=(-0.2, -0.9, 0.2), re=(1, 0.2, 0.1), l=(0.46, 0.66, 0.10), lf=(0.8, -0.4, 0.4), lp=(0, -0.9, 0.3), le=(0.9, 0.2, -0.5), eye=(1.5, 0.8, 4))), (12, dict(e="io")),
                            (17, P(DRIVE, e="hit", h=(0.04, 0.43, 0.07), t=(0.66, -0.16, -0.20), al=(0.4,), ar=(0.4,))), (22, P(GONE, e="io", t=(0.40, 0, 0))), (27, P(GONE, e="io"))],
                        feet=[("n", -1.5, 3.4, 0.09, 0.0), ("p", 5.8, 10.6, 0.10, 0.04)], **R.way(n, "off"), **FAST, tight=1.25))


@move
def dlJam():
    # two hands in his chest: head and arms fly forward, his middle goes back, two steps the wrong way before he can start at all
    n = 40
    back = dict(vel=(k1([(0, 0.9), (4, 0.1), (7, -0.95), (15, -0.55), (21, 0.0), (27, 0.7), (n - 1, 2.0)], n), k1([(0, 0), (n - 1, 0)], n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(DRIVE, h=(0, 0.45, 0.03), t=(0.44, 0, 0), al=(0,), ar=(0,), l=(0.20, 0.70, 0.14), r=(0.20, 0.70, 0.14), lf=(0, 0.5, 0.85), rf=(0, 0.5, 0.85), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(1, 0, -0.4), re=(1, 0, -0.4))),
                            (6, dict(e="hit", h=(0, 0.425, -0.09), t=(-0.06, 0, 0.15), b=(0.30, 0, 0.10), l=(0.26, 0.86, 0.34), r=(0.24, 0.82, 0.36), lf=(0.1, 0.25, 0.95), rf=(0.1, 0.25, 0.95), lp=(-0.2, -0.95, 0.1), rp=(-0.2, -0.95, 0.1), le=(0.9, -0.2, -0.1), re=(0.9, -0.2, -0.1), eye=(0, 0.55, 2))),
                            (12, dict(e="io", h=(0.03, 0.40, -0.10), t=(-0.20, -0.10, -0.15), b=(0.0, -0.08, -0.12), l=(0.44, 0.84, 0.10), r=(0.42, 0.72, 0.12), lf=(0.8, 0.4, 0.3), rf=(0.8, 0.1, 0.4), lp=(0, -0.7, 0.7), rp=(0, -0.7, 0.7), le=(0.6, -0.3, -0.7), re=(0.6, -0.3, -0.7), eye=(0, 1.1, 3))),
                            (20, dict(e="io", h=(0.0, 0.385, -0.02), t=(0.34, 0.06, 0.15), b=(0.05, 0.05, 0.1), l=(0.28, 0.66, 0.16), r=(0.28, 0.66, 0.16), lf=(0.1, 0.2, 0.95), rf=(0.1, 0.2, 0.95), lp=(-0.7, -0.6, 0), rp=(-0.7, -0.6, 0), eye=(0, 0.8, 3))),
                            (29, P(DRIVE, e="hit", h=(0, 0.42, 0.05), t=(0.62, 0, -0.2), al=(0.5,), ar=(0.5,))), (39, P(GONE, e="io", t=(0.40, 0, 0)))],
                        feet=[("n", 4.4, 9.6, 0.08, -0.08), ("p", 9.8, 15.6, 0.09, -0.10), ("n", 16.2, 25.4, 0.07, -0.03)], **back, every=8.5, stance=5.0, tight=1.2))


# ── the break ───────────────────────────────────────────────────────────────
@move
def dlBreak():
    # the one that wins: so low over the outside foot that his hand brushes the grass, then thrown right across, flat out
    return R.cut(28, [(0, P(GONE, **R.MID, h=(0, 0.46, 0.01), t=(0.32, 0.08, -0.1))),
                      (6, dict(e="hit", h=(-0.13, 0.335, 0.0), t=(0.44, 0.42, -0.40), b=(0.06, 0.20, -0.32), r=(0.40, 0.42, 0.10), rf=(0.4, -0.85, 0.2), rp=(-0.3, -0.5, -0.8), re=(0.8, 0.4, -0.5), l=(0.08, 0.84, 0.30), lf=(-0.3, 0.7, 0.6), eye=(-2.5, 0.75, 3))), (8, dict(e="io")),
                      (14, dict(e="hit", h=(0.12, 0.385, 0.08), t=(0.74, -0.46, 0.35), b=(0.10, -0.12, 0.38), **R.LEAD_ARM, eye=(3, 0.9, 5))), (17, dict(e="io"))], 1.4, [("p", -6, -1.6, 0.06, 0.03), ("n", -1, 6.4, 0.20, 0.03, -0.3), ("p", 9, 13.4, 0.14, 0.03)])


@move
def dlStuck():
    # the one that doesn't: he turns into a man who was waiting there. Chest stopped, near arm fighting to get by, no room to run in
    n = 34
    slow = dict(vel=(k1([(0, 1.9), (4, 1.1), (9, 0.45), (18, 0.5), (26, 1.2), (n - 1, 1.9)], n), k1([(0, 0.2), (6, 0.25), (12, 0), (n - 1, 0)], n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(GONE, **R.MID, h=(0, 0.46, 0.02), t=(0.32, 0.04, -0.1))),
                            (5, dict(e="hit", h=(-0.06, 0.40, 0.0), t=(0.36, 0.14, -0.30), b=(0.05, 0.10, -0.2), eye=(1.5, 0.85, 4))),
                            (10, dict(e="hit", h=(0.03, 0.445, -0.06), t=(0.04, 0.10, 0.40), b=(0.12, 0.06, 0.25), l=(0.24, 0.86, 0.26), lf=(0.1, 0.8, 0.5), lp=(0.2, -0.5, 0.8), le=(1, 0.1, -0.2), r=(0.33, 0.74, 0.18), rf=(0.4, 0.3, 0.8), rp=(0, -0.7, 0.7), re=(0.9, -0.1, -0.4), eye=(1.5, 1.0, 1.5))),
                            (17, dict(e="io", h=(0.05, 0.43, 0.0), t=(0.26, -0.14, 0.45), b=(0.10, -0.08, 0.25), l=(0.36, 0.78, 0.20), lf=(0.7, 0.3, 0.6), r=(0.14, 0.80, 0.30), rf=(-0.3, 0.5, 0.8), eye=(-2, 1.0, 2.5))),
                            (26, P(DRIVE, e="io", t=(0.46, -0.04, 0), al=(0.5,), ar=(0.5,))), (33, P(GONE, e="io", t=(0.38, 0, 0)))],
                        feet=[("n", -1, 5.6, 0.12, 0.02, -0.2), ("p", 7.0, 13.4, 0.11, 0.0), ("n", 14.4, 20.4, 0.07, -0.02)], **slow, every=8.5, stance=5.0, tight=1.15))


@move
def cbTrip():
    # the ground is gone: he had gone one way, tries to come back, his feet cross and a hand and a knee are down. Then up after him
    return draw(40, [(0, dict(h=(0.10, 0.385, 0.02), t=(0.28, -0.30, 0.15), b=(0.06, -0.12, 0.1), p=(0.33, ANK, 0.05, 0.0, 0.5), n=(0.20, ANK, 0.0, 0.2, 0.1), eye=(1.5, 0.8, 3), l=(0.40, 0.84, 0.10), lf=(0.8, 0.35, 0.3), lp=(0.1, -0.4, 0.9), le=(0.6, -0.4, -0.6), r=(0.0, 0.78, 0.33), rf=(-0.7, 0.2, 0.6), rp=(-0.2, -0.5, 0.85), re=(0.95, 0.1, 0.3))),
                     (8, dict(e="io", h=(0.03, 0.40, -0.05), t=(-0.10, 0.34, -0.45), b=(-0.08, 0.20, -0.25), p=(0.20, ANK + 0.08, 0.10, 0.3, 0.1), eye=(-3, 1.0, 2.5), l=(0.38, 1.02, 0.02), lf=(0.3, 0.95, 0.0), lp=(0, 0, 1), le=(0.9, -0.3, -0.2), r=(0.46, 0.80, 0.02), rf=(0.9, 0.35, 0.1), rp=(0, -0.5, 0.85), re=(0.6, -0.3, -0.7))),
                     (17, dict(e="io", h=(-0.10, 0.27, -0.02), t=(0.50, 0.50, -0.30), b=(0.18, 0.18, -0.10), p=(0.06, ANK, 0.17, 0.1, -0.2), n=(0.20, ANK, -0.16, 0.75, -0.3), eye=(-3, 0.7, 2.5), R=((0.40, 0.075, 0.16), (0.4, -0.6, 0.6), (-0.5, -0.7, -0.4), (0.8, 0.3, -0.5), 17, 25), l=(0.42, 0.88, -0.02), lf=(0.75, 0.6, -0.1), lp=(0, -0.6, 0.8), le=(0.5, 0.1, -0.85))),
                     (25, dict(e="io", h=(-0.10, 0.275, -0.01))), (33, dict(e="io", h=(-0.05, 0.40, 0.0), t=(0.46, 0.16, -0.35), b=(0.10, 0.05, -0.2), n=(0.22, ANK, -0.12, 0.4, -0.3), r=(0.28, 0.62, 0.16), rf=(0, 0.2, 0.95), rp=(-0.9, 0, 0.1), re=(1, 0, -0.5), l=(0.28, 0.70, 0.12), lf=(0, 0.4, 0.9), lp=(-0.9, 0, 0.1), le=(1, 0, -0.5))), (39, dict(e="io", h=(-0.03, 0.42, 0.02), t=(0.42, 0.05, -0.3)))], (0, 0), tight=0.95).out()


@move
def cbSit():
    # he read it: drops his seat, both feet chop down under him square to the break, hands out on the man. He is already there
    return draw(26, [(0, dict(h=(0, 0.42, -0.02), t=(0.26, 0, 0), b=(0.06, 0, 0), p=(0.15, ANK, 0.02, 0.15, 0.2), n=(0.15, ANK, 0.02, 0.15, 0.2), eye=(0, 0.9, 4), l=(0.22, 0.70, 0.22), r=(0.22, 0.70, 0.22), lf=(0, 0.4, 0.9), rf=(0, 0.4, 0.9), lp=(-0.9, 0, 0.1), rp=(-0.9, 0, 0.1), le=(1, -0.2, -0.4), re=(1, -0.2, -0.4))),
                     (4, dict(e="io", h=(0, 0.40, -0.01), p=(0.24, ANK + 0.07, 0.06, 0.1, 0.4), n=(0.17, ANK, 0.0, 0.2, 0.3))),
                     (8, dict(e="hit", h=(0, 0.335, 0.0), t=(0.40, 0, 0), b=(0.04, 0, 0), p=(0.32, ANK, 0.06, 0.05, 0.5), n=(0.30, ANK, 0.02, 0.05, 0.5), eye=(0, 0.8, 2.5), l=(0.33, 0.80, 0.31), r=(0.33, 0.80, 0.31), lf=(0.25, 0.65, 0.7), rf=(0.25, 0.65, 0.7), lp=(0, -0.5, 0.85), rp=(0, -0.5, 0.85), le=(1, -0.2, -0.3), re=(1, -0.2, -0.3))),
                     (16, dict(e="io", h=(0, 0.345, 0.02))), (25, dict(e="io", h=(0, 0.37, 0.03), t=(0.36, 0, 0)))], (0, 0), tight=1.3).out()


# ── the ball, badly timed (it is where his hands ought to be at frame 11, as in every catch). The good ones are in nfl-catches: ctBelly, ctRise, ctTap, ctUpfield ──
@move
def dmSafe():
    # his hands clap shut a beat before it: it comes off the heels of them, and he grabs twice at nothing
    B = dict(h=(0, 0.485, 0), t=(0.14, 0, 0), **C.LEGS)
    grab = lambda y, z, o=0.055: two(r=(o, y, z), rf=(-0.1, 0.55, 0.8), rp=(-0.98, 0, 0.1), re=(1, -0.3, -0.3))
    return draw(34, [(0, P(B, b=(0.05, 0, 0), eye=(0, 1.2, 3), **C.LOOSE)), (5, dict(e="snap", b=(0.06, 0, 0), eye=(0, 1.0, 1.5), **two(r=(0.20, 0.80, 0.34), rf=(0.1, 0.7, 0.7), rp=(-0.8, 0, 0.5), re=(1, -0.3, -0.3)))),
                     (8, dict(e="hit", b=(0.10, 0, 0), **grab(0.79, 0.37))), (12, dict(e="hit", h=(0, 0.475, -0.02), t=(0.06, 0, 0), b=(-0.08, 0, 0), eye=(0, 1.3, 1.0), **two(r=(0.22, 0.90, 0.30), rf=(0.3, 0.9, 0.3), rp=(-0.2, 0, 0.95), re=(1, -0.2, -0.3)))),
                     (17, dict(e="snap", h=(0, 0.465, 0.02), t=(0.24, 0, 0), b=(0.16, 0, 0), eye=(0, 0.7, 1.0), **grab(0.72, 0.36, 0.06))), (22, dict(e="snap", t=(0.34, 0, 0), b=(0.22, 0.05, 0.1), eye=(0.2, 0.2, 1.0), **two(r=(0.16, 0.56, 0.36), rf=(0, -0.3, 0.95), rp=(-0.6, 0.7, 0.2), re=(1, 0, -0.3)))),
                     (33, P(B, e="io", b=(0.16, 0, 0), eye=(0, 0.4, 1.5), **C.LOOSE))], (0, 0), tight=1.2).out()


@move
def dmUp():
    # up for it too soon: he is already on the way down, stretched to the last finger, when it goes over them
    vel = ([(0, 1.9), (A, 1.3), (22, 0.6), (37, 1.3)], 0.0)
    return act(38, [(0, P(C.LOOSE, h=(0, 0.44, 0), t=(0.28, 0, 0), b=(0.10, 0, 0), p=(0.10, ANK, 0.12, 0, 0.1), n=(0.10, ANK, -0.12, 0.6, 0.1), eye=(0, 1.8, 3))),
                    (6, two(e="snap", h=(0, 0.74, 0), t=(0.0, 0, 0), b=(-0.10, 0, 0), p=(0.10, ANK + 0.22, 0.10, 0.5, 0.1), n=(0.09, ANK + 0.19, -0.10, 0.9, 0.1), eye=(0, 2.0, 1.2), r=(0.13, 1.10, 0.18), rf=(-0.05, 1, 0.1), rp=(-0.3, 0, 0.95), re=(1, 0, -0.2))),
                    (11, two(e="io", h=(0, 0.60, -0.02), t=(-0.08, 0, 0), b=(-0.20, 0, 0), p=(0.11, ANK + 0.09, 0.08, 0.35, 0.1), n=(0.10, ANK + 0.07, -0.10, 0.7, 0.1), eye=(0, 2.4, 0.3), r=(0.10, 1.17, 0.06), rf=(-0.05, 1, -0.2), rp=(-0.3, 0, 0.95), re=(1, 0, -0.1))),
                    (16, two(e="io", h=(0, 0.42, -0.03), t=(0.10, 0, 0.1), b=(-0.05, 0, 0.1), p=(0.14, ANK, 0.10, 0, 0.2), n=(0.14, ANK, -0.12, 0.35, 0.2), eye=(-1.5, 1.8, -0.4), r=(0.28, 0.96, 0.10), rf=(0.4, 0.8, 0.3), rp=(-0.3, 0, 0.95), re=(1, -0.1, -0.3))),
                    (22, dict(e="io", h=(0, 0.375, 0.0), t=(0.36, 0, -0.15), b=(0.10, 0, -0.35), eye=(-2.5, 0.8, -1.0), r=(0.34, 0.66, 0.08), rf=(0.5, -0.1, 0.8), l=(0.30, 0.66, 0.12), lf=(0.4, 0, 0.9))),
                    (37, P(C.LOOSE, e="io", h=(0, 0.46, 0.02), t=(0.24, 0, 0), b=(0.10, 0, -0.1), p=(0.11, ANK, 0.12, 0, 0.1), n=(0.11, ANK, -0.10, 0.5, 0.1), eye=(-1, 0.6, 2)))], vel=vel, tight=1.25).out()


@move
def dmToes():
    # leans for it, but the second foot comes down far over the line: arms out for his balance, and he looks at the foot
    n = 36
    return draw(n, [(0, dict(h=(0, 0.475, 0), t=(0.20, -0.05, 0), b=(0.08, 0, 0), eye=(2, 1.4, 1.5), **C.LOOSE)), (9, dict(e="snap", h=(0.07, 0.45, 0), t=(0.08, -0.36, 0.05), b=(0, -0.18, 0.2), eye=(1.5, 1.2, 1.0), **C.on((0.20, 0.96, 0.27), "up"))), (12, dict(e="io")),
                    (17, dict(e="hit", h=(0.10, 0.39, 0), t=(0.06, 0.22, 0.05), b=(0.02, 0.16, 0.0), eye=(0.7, 0.0, 0.5), l=(0.44, 0.84, 0.06), lf=(0.9, 0.35, 0.1), lp=(0, -0.95, 0.2), le=(0.5, 0.1, -0.85), r=(0.45, 0.78, 0.04), rf=(0.9, 0.25, 0.1), rp=(0, -0.95, 0.2), re=(0.5, 0.1, -0.85))),
                    (26, dict(e="io", h=(0.03, 0.44, 0), t=(0.16, 0.04, 0), b=(0.20, 0, 0.1), eye=(0.5, 0.0, 0.6), l=(0.32, 0.70, 0.10), r=(0.32, 0.70, 0.08))), (n - 1, dict(e="io", h=(0, 0.475, 0), t=(0.18, 0, 0), b=(0.14, 0, 0), eye=(0.3, 0.6, 2), **C.LOOSE))],
                ([(0, 1.0), (6, 0.6), (18, 0.2), (n - 1, 0.4)], [(0, 1.3), (6, 1.1), (13, 1.0), (22, 0.35), (n - 1, 0.1)]), [("p", -5, 3, 0.09), ("n", 4.6, 11, 0.04, -0.02, 0.1), ("p", 12.4, 22, 0.20, 0.03, 0.4), ("n", 21, 28, 0.10, 0.0)], tight=1.15, every=9, push=0.9, swing=0.3).out()


@move
def dmRun():
    # eyes upfield before it is in: his hands go to where it was, it slips by under them, and his head snaps back after it
    B = dict(h=(0, 0.485, 0), t=(0.16, 0, 0), **C.LEGS)
    return draw(34, [(0, P(B, b=(0.05, 0, 0.3), eye=(3, 1.1, 2), **C.LOOSE)), (6, dict(e="snap", b=(0.06, 0, 0.45), eye=(1.5, 1.0, 2), **C.on((0.14, 0.88, 0.32), "side"))),
                     (10, dict(e="snap", b=(0.08, 0, -0.10), eye=(-0.3, 0.95, 6))), (13, dict(e="hit", h=(0, 0.47, 0.01), b=(0.20, 0.05, -0.25), l=(0.10, 0.70, 0.24), lf=(-0.6, 0.0, 0.8), lp=(-0.6, 0.5, -0.6), le=(1, 0, -0.2), r=(0.02, 0.78, 0.22), rf=(-0.6, 0.4, 0.6), rp=(-0.3, 0.2, -0.9), re=(1, -0.3, -0.1))),
                     (19, dict(e="snap", b=(0.10, 0.05, 0.60), eye=(2.5, 0.5, -0.6), l=(0.36, 0.62, -0.02), lf=(0.7, -0.4, -0.4), lp=(-0.2, -0.3, 0.9), le=(0.6, 0.2, -0.8), r=(0.20, 0.72, 0.18), rf=(0, 0.4, 0.9), rp=(-0.9, 0, 0))),
                     (33, P(B, e="io", b=(0.14, 0, 0.1), eye=(0.5, 0.6, 2), **C.LOOSE))], (0, 0), tight=1.2).out()


# ── the receiver as the corner sees him: his head goes first, real or not; if it is real his hips go down after it ──


@move
def dlHead():
    # on the run, waist up (the game runs his legs): helmet, shoulders and both arms thrown right over to one side. He runs at the camera, so all of his top has to go
    B = dict(h=(0, 0.485, 0), t=(0.16, 0, 0), **C.LEGS)
    return draw(30, [(0, P(B, b=(0.06, 0, 0), eye=(0, 0.95, 5), **C.LOOSE)), (7, dict(e="io", h=(0.03, 0.47, 0), b=(0.12, -0.80, 0.45), eye=(6, 0.4, 2), l=(0.46, 0.60, 0.14), lf=(0.7, -0.1, 0.7), lp=(-0.3, -0.8, 0.4), le=(0.8, 0.2, -0.6), r=(-0.06, 0.74, 0.33), rf=(-0.75, 0.25, 0.6), rp=(-0.5, -0.5, 0.5), re=(1, -0.1, 0.0))),
                     (13, dict(e="io", h=(0.0, 0.48, 0))), (19, dict(e="io", h=(0.03, 0.47, 0), b=(0.12, -0.76, 0.42))), (29, P(B, e="io", b=(0.06, 0, 0), eye=(0, 0.95, 5), **C.LOOSE))], (0, 0), tight=0.95).out()


@move
def dlSink():
    # it is real: his seat drops almost to his knees and the outside foot goes down far out, the whole leg one long line. Nobody can fake that
    n = 20
    slow = dict(vel=(k1([(0, 2.6), (6, 1.7), (n - 1, 1.3)], n), np.zeros(n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(GONE, **R.MID, h=(0, 0.45, 0.01), t=(0.30, -0.16, 0.12))), (8, two(e="io", h=(-0.03, 0.325, -0.04), t=(0.34, -0.30, 0.15), b=(0.04, -0.16, 0.12), r=(0.42, 0.58, 0.10), rf=(0.6, -0.3, 0.7), rp=(-0.2, -0.95, 0), re=(0.9, 0.3, -0.4), eye=(3.5, 0.7, 3))), (n - 1, dict(e="io", h=(-0.04, 0.315, -0.02)))],
                        feet=[("p", 0.4, 4.6, 0.10, 0.05), ("n", 5.4, 13.0, 0.27, 0.05, -0.3), ("p", 13.6, 19.2, 0.12, 0.05)], **slow, **FAST, tight=1.1))


@move
def dlTrip():
    # too soon: one foot catches the other, he pitches forward with his arms going round, and three long steps save him
    n = 34
    slow = dict(vel=(k1([(0, 2.2), (6, 1.5), (16, 1.0), (26, 1.3), (n - 1, 1.9)], n), k1([(0, 0), (6, 0.25), (14, 0), (n - 1, 0)], n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(GONE, **R.MID, h=(0, 0.46, 0.01), t=(0.30, 0.06, -0.1))),
                            (7, dict(e="hit", h=(0.05, 0.40, 0.10), t=(0.86, -0.18, 0.20), b=(0.10, -0.10, 0.1), eye=(0.3, 0.3, 1.5), l=(0.42, 0.74, 0.16), lf=(0.8, 0.2, 0.5), lp=(0, -0.95, 0.2), le=(0.7, 0.1, -0.7), r=(0.34, 0.96, 0.10), rf=(0.4, 0.9, 0.2), rp=(0, -0.2, 0.95), re=(0.8, -0.3, -0.5))),
                            (15, dict(e="io", h=(-0.03, 0.37, 0.08), t=(0.92, 0.16, -0.15), b=(0.02, 0.10, -0.1), l=(0.36, 0.94, 0.06), lf=(0.4, 0.9, 0.1), lp=(0, -0.2, 0.95), le=(0.8, -0.3, -0.5), r=(0.42, 0.66, 0.14), rf=(0.8, -0.1, 0.5), rp=(0, -0.95, 0.2), re=(0.7, 0.1, -0.7))),
                            (25, P(DRIVE, e="io", h=(0, 0.42, 0.05), t=(0.56, 0, 0.1), al=(0.5,), ar=(0.5,))), (33, P(GONE, e="io", t=(0.38, 0, 0)))],
                        feet=[("n", -1, 3.2, 0.06), ("p", 4.0, 9.4, -0.03, -0.05), ("n", 10.0, 16.4, 0.12, 0.10), ("p", 17.0, 23.4, 0.11, 0.08)], **slow, every=8.5, stance=5.0, tight=1.1))


@move
def dlStop():
    # both heels in the ground: he sits down behind his feet from a full run, arms thrown forward, and he is standing there
    n = 26
    slow = dict(vel=(k1([(0, 2.0), (4, 0.7), (9, 0.08), (n - 1, 0.05)], n), np.zeros(n)), yaw=np.zeros(n))
    return R.out(R.draw(n, [(0, P(GONE, **R.MID, h=(0, 0.45, -0.02), t=(0.22, 0, 0))),
                            (7, two(e="hit", h=(0, 0.325, -0.12), t=(0.16, 0, 0), b=(0.16, 0, 0), r=(0.33, 0.70, 0.27), rf=(0.4, 0.1, 0.9), rp=(0, -0.95, 0.1), re=(0.9, 0, -0.4), eye=(0, 0.85, 4))), (14, dict(e="io", h=(0, 0.34, -0.09))),
                            (n - 1, two(e="io", h=(0, 0.42, -0.02), t=(0.24, 0, 0), b=(0.08, 0, 0), r=(0.23, 0.70, 0.20), rf=(0, 0.4, 0.9), rp=(-0.9, 0, 0.1), re=(1, -0.1, -0.4)))],
                        feet=[("p", 1.6, 25.6, 0.16, 0.20, 0.2), ("n", 4.6, 25.6, 0.17, 0.10, -0.2)], **slow, **FAST, tight=1.15))


@move
def cbTurn():
    # running with him, hips open: his body is side on to the camera, so everything goes to the front of him: chest bent far over that way, both arms reaching out that way,
    # and only his head looks back at his man. (Waist up: the game runs his legs. He stays like this for as long as his hips are open.)
    n = 56
    B = dict(h=(0, 0.47, 0), t=(0.20, 0, 0), **C.LEGS)
    legs = lambda k: dict(p=(0.10, ANK + (0.16 if k > 0 else 0), 0.16 * k, 0.5 if k > 0 else 0.1, 0.1), n=(0.10, ANK + (0.16 if k < 0 else 0), -0.16 * k, 0.5 if k < 0 else 0.1, 0.1))  # (only the catalog and the bar ever see these)
    out = lambda k, f: dict(e=f, h=(0.022 * k, 0.475 - 0.02 * abs(k), 0), **legs(k), b=(0.50 + 0.05 * k, 0, -0.10 * k), eye=(1.6, 0.95, 1.2), l=(0.17, 0.86 + 0.06 * k, 0.40), lf=(0.0, 0.25, 0.97), lp=(-0.8, -0.5, 0.1), le=(1, 0.05, -0.2), r=(0.19, 0.86 - 0.06 * k, 0.40), rf=(0.0, 0.25, 0.97), rp=(-0.8, -0.5, 0.1), re=(1, 0.05, -0.2))
    return draw(n, [(0, P(B, b=(0.06, 0, 0), eye=(0, 0.95, 4), **C.LOOSE)), (9, out(1, "io")), (18, out(-1, "io")), (27, out(1, "io")), (36, out(-1, "io")), (45, out(1, "io")), (n - 1, out(-1, "io"))], (0, 0), tight=1.0).out()


INFO = dict(
    cbTurn=("stPunch", "Corner: runs with him, hips open"),
    dlTrip=("brStutter", "Too soon: over his own feet"), dlStop=("brBack", "Break: stops dead"),
    dlHead=("brStutter", "His head goes (real or not)"), dlSink=("brStutter", "His hips sink: it is real"),
    dmSafe=("ctDrop1", "Too soon: off the heels of his hands"), dmUp=("ctDrop2", "Too soon: up and already coming down"), dmToes=("ctDrop1", "Too late: a foot over the line"), dmRun=("ctDrop1", "Too soon: looks upfield first"),
    dlBreak=("brPlant", "Break: gone"), dlStuck=("brPlant", "Break: runs into him"), cbTrip=("bxTurned", "Corner: loses his feet"), cbSit=("stPunch", "Corner: read it, already there"),
    dlSide=("rlJab", "Release: across, all the way"), dlGo=("rlFire", "Release: straight go"), dlStutter=("rlFire", "Release: stutter"), dlKnock=("rlSwim", "Release: hands knocked away"), dlJam=("rlJab", "Release: jammed"),
    cbShade=("stDb1", "Corner: sits on one side"), cbPress=("stDb1", "Corner: up in his face"), cbOff=("stDb2", "Corner: off, with time"), cbLoad=("stPunch", "Corner: the hands are about to come"),
    cbOpen=("stPunch", "Corner: hips open"), cbBite=("bxTurned", "Corner: bites on the fake"), cbBeat=("stDb1", "Corner: beaten, chasing"),
)
