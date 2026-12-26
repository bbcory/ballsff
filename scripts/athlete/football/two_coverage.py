"""Coverage (20): hands on the receiver at the line, hips round and running with him, breaking on the ball, a hand in at the last
moment, the pick, and the punch at the ball. Swats are made with the right hand, everything sideways to his left; the game turns
them over. A swat's hand is where the ball will be at about frame 8. What he does while he covers is waist up: his legs are the game's."""
import two_catches as C
from two_catches import A, AWAY, CHEST, FREE, GUARDL, LEGS, on
from two_kit import *

MOVES, TOP, GROUND = {}, set(), set()


def move(f):
    MOVES[f.__name__] = f
    return f


def out(m):
    return m.out()


LOW = dict(h=(0, 0.425, -0.01), t=(0.26, 0, 0), b=(0.06, 0, 0), eye=(0, 0.95, 4), **two(r=(0.27, 0.66, 0.16), rf=(0.15, 0.3, 0.95), rp=(-0.5, -0.8, 0.2), re=(1, 0, -0.4)))
BASE = dict(h=(0, 0.47, 0), t=(0.16, 0, 0), **LEGS)
WIDE = dict(l=(0.39, 0.74, 0.0), lf=(0.8, 0.2, 0.4), lp=(0, -0.9, 0.3), le=(0.5, 0, -0.85))


# ── a hand in ───────────────────────────────────────────────────────────────
def up_for(keys_up, legs, up=0.74, n=33, v=(2.0, 1.0, 0.6), take=("p",), t2=(0.40, 0, 0.1), at_=7, hold=12, side=0.0, land=None, wind=None):
    """Off the ground for it, the hand there by frame 8, down wide and looking where it went."""
    L_, N_ = legs
    keys = [(0, dict(LOW)), (3, dict(e="snap", h=(0, 0.40, 0), t=(0.34, 0, 0), **(wind or {}))), (at_, dict(e="snap", h=(0, up, 0), **keys_up)), (hold, dict(e="io", h=(0, up - 0.05, 0))),
            (18, dict(e="inn", h=(0, 0.46, 0), t=t2)), (22, dict(e="snap", h=(0, 0.375, 0.02), t=t2, b=(0.16, 0, 0), eye=(0, 0.5, 2.5), **(land or two(r=(0.33, 0.60, 0.14), rf=(0.3, -0.3, 0.9), rp=(-0.4, -0.9, 0), re=(1, 0.2, -0.4))))), (n - 1, dict(e="io", h=(0, 0.47, 0), t=(0.20, 0, 0), b=(0.06, 0, 0), eye=(0, 0.9, 4), **EASY))]
    m = draw(n, keys, ([(0, v[0]), (at_, v[1]), (20, v[2]), (n - 1, v[2])], [(0, side), (12, side), (20, 0)]), [(s, -3, 3.8, 0.03, 0.0) for s in take] + [("n", 17.4, 25, 0.12, 0.04, -0.2), ("p", 18.4, 29, 0.12, -0.05, 0.2)], tight=1.25, every=9, stance=5, swing=0.4)
    g = up - 0.50
    for s, x, a in (("p", 1, L_), ("n", -1, N_)):
        p0 = m.loc(m.ank[s])
        m.set_foot(s, [(0, tuple(p0[0])), (4, tuple(p0[4])), (at_, (x * a[0], a[1] + g, a[2])), (hold, (x * a[0], a[1] + g - 0.05, a[2])), (18, tuple(p0[18])), (n - 1, tuple(p0[-1]))], [(0, 0.2), (at_, a[3]), (hold, a[3]), (17, 0.3), (18, 0)], 0, [(0, 0), (3.8 if s in take else 2, 0), (6, 1), (hold + 1, 1), (18, 0), (n - 1, 0)])
    m.legs(0.2, 0.992)
    return m


@move
def swUp():
    # one hand over the top of everybody, whole body behind it
    return out(up_for(dict(t=(0.0, 0.22, 0.10), b=(-0.10, 0.16, 0.2), eye=(-0.6, 1.8, 1.0), r=(0.13, 1.24, 0.16), rf=(0, 0.95, 0.3), rp=(-0.1, -0.3, 0.95), re=(1, 0, 0.1), **WIDE), ((0.16, 0.10, -0.12, 1.0), (0.09, 0.22, 0.06, 0.6)), 0.76))


@move
def swSpike():
    # both hands, volleyball: up, and slammed at the grass
    return out(up_for({**two(r=(0.09, 1.20, 0.15), rf=(0, 0.9, 0.45), rp=(-0.2, -0.3, 0.9), re=(1, 0.05, 0.1)), "t": (-0.06, 0, 0), "b": (-0.22, 0, 0), "eye": (0, 1.8, 1.0)}, ((0.12, 0.24, -0.10, 1.1), (0.12, 0.24, -0.06, 1.1)), 0.78, take=("p", "n"), t2=(0.62, 0, 0), land=two(r=(0.17, 0.52, 0.26), rf=(0, -0.85, 0.5), rp=(-0.2, -0.3, -0.9), re=(1, 0.3, 0))))


@move
def swTip():
    # laid right out sideways, off one foot, fingertips
    return out(up_for(dict(t=(0.05, 0.62, -0.10), b=(-0.05, 0.28, -0.1), eye=(-1.6, 1.4, 1.2), r=(0.27, 1.20, 0.10), rf=(0.25, 0.95, 0.1), rp=(0, -0.2, 0.95), re=(0.9, 0, 0.2), l=(0.30, 0.62, -0.08), lf=(0.5, -0.7, -0.3), lp=(-0.6, 0, 0.6), le=(0.8, 0.2, -0.6)), ((0.28, 0.18, -0.02, 0.7), (0.03, 0.04, -0.06, 1.0)), 0.66, side=-0.8, t2=(0.36, 0.12, -0.2)))


@move
def swHack():
    # comes down through the hands with a fist from above his ear: feet never leave the grass
    n = 28
    return out(draw(n, [(0, dict(LOW)), (5, dict(e="snap", h=(-0.03, 0.46, -0.02), t=(0.02, 0.12, -0.40), b=(-0.12, 0.05, -0.30), r=(0.23, 1.10, -0.02), rf=(0, 0.9, -0.2), rp=(-0.2, 0, 0.95), re=(1, 0.1, -0.1), l=(0.14, 0.80, 0.28), lf=(-0.2, 0.5, 0.8), eye=(0, 0.95, 1.5))),
                        (10, dict(e="snap", h=(0.03, 0.40, 0.06), t=(0.50, -0.08, 0.35), b=(0.20, 0, 0.35), r=(0.03, 0.66, 0.36), rf=(-0.2, -0.5, 0.8), rp=(-0.3, -0.8, -0.4), re=(1, 0.3, 0), l=(0.34, 0.66, -0.12), lf=(0.4, -0.2, -0.8), eye=(0, 0.6, 1.5))), (15, dict(e="io")), (n - 1, dict(e="io", h=(0, 0.47, 0), t=(0.20, 0, 0), b=(0.06, 0, 0), eye=(0, 0.9, 4), **EASY))],
                    ([(0, 2.2), (9, 1.3), (n - 1, 1.0)], 0.0), [("p", -4, 1, 0.03), ("n", 1.5, 6.4, 0.07, 0.0), ("p", 7.6, 15, 0.08, 0.08)], tight=1.25, every=9, stance=5.5))


@move
def swHook():
    # from behind him: an arm round over the shoulder and down across the ball
    n = 30
    return out(draw(n, [(0, dict(LOW)), (6, dict(e="snap", h=(0, 0.50, 0.04), t=(0.24, 0.10, -0.25), b=(-0.05, 0.10, -0.1), r=(0.14, 1.12, 0.20), rf=(0, 0.75, 0.65), rp=(-0.4, -0.4, 0.8), re=(1, 0.2, 0), l=(0.20, 0.74, 0.28), lf=(-0.2, 0.3, 0.9), lp=(-0.6, 0, 0.8), eye=(-0.3, 1.05, 1.2))),
                        (12, dict(e="hit", h=(0.02, 0.43, 0.08), t=(0.62, -0.05, 0.30), b=(0.20, 0, 0.35), r=(-0.12, 0.72, 0.31), rf=(-0.85, -0.3, 0.4), rp=(-0.2, -0.4, -0.9), re=(0.9, 0.5, 0.2), l=(0.18, 0.62, 0.24), eye=(0.3, 0.6, 1.2))), (18, dict(e="io")), (n - 1, dict(e="io", h=(0, 0.47, 0), t=(0.20, 0, 0), b=(0.06, 0, 0), eye=(0, 0.9, 4), **EASY))],
                    ([(0, 2.6), (12, 2.0), (20, 1.0), (n - 1, 0.8)], 0.0), [("n", -1, 3.6, 0.04), ("p", 6, 10.6, 0.04, 0.02), ("n", 13, 19, 0.09, 0.05), ("p", 17, 25, 0.10, 0.0)], tight=1.2, every=7.3, stance=4.6))


@move
def swJab():
    # one short fist straight up between the receiver's hands
    n = 28
    return out(draw(n, [(0, dict(LOW, al=(0,), ar=(0,))), (7, dict(e="io", h=(-0.02, 0.385, 0), t=(0.28, 0.08, -0.20), b=(0.10, 0, -0.2), r=(0.26, 0.72, 0.15), rf=(0, 0.6, 0.8), rp=(-0.6, 0.6, 0.3), re=(1, -0.1, -0.5), l=(0.16, 0.80, 0.28), eye=(0, 1.0, 1.5))),
                        (12, dict(e="snap", h=(0.01, 0.51, 0.08), t=(0.10, -0.06, 0.30), b=(-0.12, 0, 0.30), r=(0.02, 1.09, 0.29), rf=(0, 0.95, 0.3), rp=(0.1, 0.3, -0.95), re=(1, -0.2, 0.2), l=(0.31, 0.62, -0.10), lf=(0.3, -0.4, -0.8), eye=(0, 1.3, 1.2))), (15, dict(e="io")), (n - 1, dict(e="io", h=(0, 0.47, 0), t=(0.20, 0, 0), b=(0.06, 0, 0), eye=(0, 0.9, 4), **EASY))],
                    ([(0, 2.0), (8, 1.4), (n - 1, 0.9)], 0.0), [("p", -4, 1, 0.03), ("n", 1.5, 6.4, 0.07, 0.0), ("p", 7.4, 15, 0.08, 0.08)], tight=1.25, quick_=0.104, every=9, stance=5.5))


@move
def swFly():
    # flat out sideways across the front of him, one arm
    m = C.laid("swFly", ("long", [(0, 0), (1, 0), (6, 1)]), (-0.10, 1.18, 0.10), "up", dict(high=0.47, bow=[(0, 0.35), (4, 0.75)], tip=[(0, 0), (6, 0.15)], turn=[(0, 0), (6, -0.5)]), [(0, 2, 5, (0, 7.5, 14), None), (0, 2, 6, (0, -5, 8), C.UPPER_)], [(0, 0.5), (20, 0.36), (35, 0.12)], (2, 1), n=36, hands="r", tuck=(40, 44), mu=0.6, other=dict(l=(0.36, 0.60, -0.02), lf=(0.6, -0.6, 0.2), lp=(-0.2, 0, -0.9), le=(0.7, 0.1, -0.7)))
    GROUND.add("swFly")
    del m["ball"]
    return m


# ── hands on him at the line ────────────────────────────────────────────────
@move
def cvJam():
    # both hands into his chest, and he goes back a step with him
    return out(draw(28, [(0, dict(LOW, h=(0, 0.42, 0))), (3, two(e="snap", h=(0, 0.40, -0.03), t=(0.30, 0, 0), r=(0.17, 0.68, 0.14), rf=(0, 0.8, 0.5), rp=(-0.1, -0.2, 0.95), re=(1, -0.3, -0.5))), (7, two(e="hit", h=(0, 0.43, 0.09), t=(0.46, 0, 0), b=(-0.20, 0, 0), r=(0.11, 0.86, 0.34), rf=(0, 0.95, 0.25), rp=(-0.15, -0.1, 0.95), re=(1, -0.2, -0.1), eye=(0, 0.9, 1.5))), (12, dict(e="io")),
                         (18, dict(e="snap", h=(0, 0.42, -0.03), t=(0.24, 0, 0.2), b=(0.04, 0, 0.1), **{k: LOW[k] for k in ("l", "r", "lf", "rf", "lp", "rp", "le", "re")})), (27, dict(e="io", h=(0, 0.44, 0), t=(0.24, 0, 0)))],
                    ([(0, 0.3), (6, 0.8), (12, -0.3), (20, -0.6), (27, -0.8)], 0.0), [("p", -4, 1.6, 0.10), ("n", -4, 4, 0.10, -0.03), ("p", 4.6, 13, 0.09, 0.14), ("n", 9, 18, 0.11, -0.06), ("p", 16, 23, 0.10, -0.03)], tight=1.25, every=8, lift=0.05, wrist=84))


@move
def cvStab():
    # one long arm, the off hand kept home, sliding with him
    return out(draw(28, [(0, dict(LOW, h=(0, 0.42, 0))), (3, dict(e="snap", h=(-0.03, 0.41, -0.02), t=(0.26, 0.05, -0.35), r=(0.22, 0.66, 0.06), rf=(0, 0.5, 0.85), re=(1, -0.1, -0.5))), (8, dict(e="hit", h=(0.04, 0.40, 0.05), t=(0.36, -0.16, 0.50), b=(-0.05, -0.05, 0.40), r=(0.02, 0.88, 0.36), rf=(0, 0.9, 0.4), rp=(-0.1, -0.3, 0.95), re=(1, 0.0, 0), l=(0.30, 0.60, 0.02), lf=(0.2, 0, 1), eye=(0.6, 0.95, 1.5))), (15, dict(e="io", h=(0.05, 0.405, 0.03))),
                         (21, dict(e="io", h=(0, 0.42, 0), t=(0.24, 0, 0), b=(0.05, 0, 0), **{k: LOW[k] for k in ("l", "r", "lf", "rf", "lp", "rp", "le", "re")})), (27, dict(e="io", h=(0, 0.44, 0)))],
                    (0.0, [(0, 0.2), (8, 0.9), (18, 0.9), (27, 0.4)]), [("n", -3, 2, 0.11), ("p", -3, 4.5, 0.12), ("n", 5, 10.5, 0.10), ("p", 9, 15, 0.12), ("n", 15, 21, 0.10), ("p", 20, 26, 0.11)], tight=1.25, every=9, lift=0.05, wrist=80))


@move
def cvRide():
    # hip to hip, forearm across him: rides him off his line
    return out(draw(30, [(0, dict(LOW, h=(0, 0.45, 0))), (6, dict(e="hit", h=(0.05, 0.43, 0.04), t=(0.36, -0.34, 0.25), b=(0.02, -0.14, 0.30), l=(0.26, 0.80, 0.22), lf=(0.2, 0.9, 0.3), lp=(-0.25, -0.2, 0.9), le=(0.9, 0.2, 0.3), r=(0.15, 0.72, 0.25), rf=(-0.7, 0.4, 0.6), rp=(-0.2, -0.3, 0.9), re=(1, 0, 0), eye=(2, 1.0, 2))), (20, dict(e="io", h=(0.06, 0.445, 0.04), t=(0.34, -0.28, 0.15))), (29, dict(e="io", h=(0, 0.49, 0.02), t=(0.26, 0, 0), b=(0.10, 0, 0), al=(0,), ar=(0,), eye=(0, 0.95, 5)))],
                    (2.3, 0.0), [], tight=1.15, every=7.3, stance=4.3, wrist=56, quick_=0.086))


# ── running with him (waist up) ─────────────────────────────────────────────
def upper(name, keys, n=26, tight=1.2):
    TOP.add(name)
    return out(draw(n, [(0, {**BASE, **{k: LOW[k] for k in ("l", "r", "lf", "rf", "lp", "rp", "le", "re", "eye")}, "b": (0.10, 0, 0)}), *keys, (n - 1, dict(e="io", h=(0, 0.475, 0), t=(0.16, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 5), **LEGSWING))], (0, 0), tight=tight, quick_=0.088, tame=True))  # (he is running underneath it)


LEGSWING = two(r=(0.23, 0.68, 0.08), rf=(0, 0.5, 0.85), rp=(-0.95, -0.1, 0.1), re=(0.8, -0.1, -0.75))


@move
def cvFlip():
    # out of his backpedal: near elbow thrown back, chest whipped open to the left
    return upper("cvFlip", [(7, dict(e="snap", h=(0.03, 0.445, 0), t=(0.16, -0.05, 0.10), b=(0.16, -0.14, 0.60), l=(0.31, 0.80, -0.04), lf=(0.6, 0.7, -0.3), lp=(0, -0.5, 0.8), le=(0.8, 0.3, -0.5), r=(0.03, 0.82, 0.33), rf=(-0.4, 0.5, 0.8), rp=(-0.9, 0, 0), re=(1, -0.1, 0), eye=(3, 1.0, 3))), (10, dict(e="io", h=(0.02, 0.455, 0)))], 24)


@move
def cvWhip():
    # loses him for a moment on purpose: head snaps round the far way to find the ball
    return upper("cvWhip", [(8, dict(e="snap", h=(-0.03, 0.45, 0), t=(0.16, 0.05, -0.08), b=(0.05, 0.14, -0.62), r=(0.31, 0.78, -0.05), rf=(0.6, 0.5, -0.6), re=(0.8, 0.1, -0.5), l=(0.06, 0.72, 0.31), lf=(-0.5, 0.2, 0.8), eye=(-4, 1.6, -1))), (11, dict(e="io", eye=(-3, 2.0, -2), h=(-0.03, 0.46, 0))), (17, dict(e="snap", h=(0, 0.455, 0), b=(0.14, 0, 0.25), eye=(0.5, 1.5, 2)))], 27)


@move
def cvBreak():
    # sees it thrown: chest dropped right down, both arms ripping
    return upper("cvBreak", [(4, two(e="snap", h=(0, 0.46, -0.02), t=(0.14, 0, 0), b=(-0.10, 0, 0), r=(0.31, 0.76, 0.12), rf=(0.4, 0.6, 0.6), rp=(-0.3, -0.8, 0.4), re=(1, 0.1, -0.4))), (9, dict(e="hit", h=(0, 0.425, 0.03), t=(0.22, 0, 0), b=(0.62, 0, 0.25), r=(0.05, 0.84, 0.32), rf=(-0.1, 0.7, 0.7), rp=(-0.9, 0, 0), re=(1, -0.1, 0), l=(0.28, 0.58, -0.20), lf=(0, -0.6, -0.8), lp=(-0.9, 0, 0), le=(1, 0.2, -0.4), eye=(0, 1.0, 4))), (15, dict(e="snap", b=(0.52, 0, -0.25), h=(0, 0.435, 0.03), l=(0.05, 0.84, 0.32), lf=(-0.1, 0.7, 0.7), le=(1, -0.1, 0), r=(0.28, 0.58, -0.20), rf=(0, -0.6, -0.8), re=(1, 0.2, -0.4)))], 26)


@move
def cvPointBall():
    # head up, one arm out: ball, ball
    return upper("cvPointBall", [(6, dict(e="hit", h=(0, 0.465, 0), b=(-0.12, -0.06, 0.25), r=(0.12, 1.08, 0.36), rf=(0, 0.7, 0.72), rp=(-0.6, -0.6, 0.3), re=(1, 0, 0), l=(0.33, 0.66, 0.06), lf=(0.4, 0.2, 0.9), eye=(0.8, 2.2, 3))), (11, dict(e="snap", h=(0, 0.45, 0), r=(0.12, 1.02, 0.33))), (15, dict(e="hit", h=(0, 0.465, 0), r=(0.12, 1.09, 0.36))), (20, dict(e="io"))], 30)


# ── his ball ────────────────────────────────────────────────────────────────
@move
def ctPickSky():
    # at the top of it, in front of everybody, legs scissored
    return C.leap("ctPickSky", (0, 1.15, 0.18), "up", (0.0, -0.05, -0.15), (-0.18, 0, -0.1), ((0.14, 0.06, 0.20, 0.2), (0.12, 0.20, -0.22, 1.2)), 0.84, vel=2.3, tight=1.1, elbow=(1, 0.05, 0.1), t2=(0.46, 0, -0.1))


@move
def ctPickCut():
    # steps in front of the man and takes it off his chest going the other way
    m = draw(33, [(0, dict(LOW)), (A - 3, dict(e="snap", h=(0.04, 0.43, 0.06), t=(0.44, -0.26, 0.35), b=(0.0, -0.10, 0.45), eye=(1.4, 1.0, 1.6), **on((0.10, 0.88, 0.35), "up"))), (A, dict(e="io")), (16, dict(e="snap", h=(0.02, 0.42, 0.04), t=(0.50, -0.14, 0.1), b=(0.30, 0, 0.1), eye=(0, 0.75, 1.5), **on(CHEST, "hug"))), (23, dict(e="io", h=(0, 0.46, 0.05), t=(0.44, 0, 0), b=(0.10, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (32, dict(e="io", h=(0, 0.49, 0.03), t=(0.30, 0, 0), **AWAY, **FREE))],
             ([(0, 2.4), (32, 2.6)], 0.0), [], tight=1.2, every=7.3, stance=4.3, wrist=58)
    return C.done("ctPickCut", m, (16, 23))


@move
def ctPickLow():
    # digs it out an inch off the grass on one knee
    m = draw(37, [(0, dict(LOW)), (4, dict(e="io", h=(0, 0.40, 0), t=(0.34, 0, 0), b=(0.12, 0, 0), **on((0, 0.78, 0.44), "scoop"))), (A - 3, dict(e="snap", h=(0, 0.33, 0.0), t=(0.56, 0, 0), b=(0.26, 0, 0), eye=(0, 0.2, 1.0), **on((0, 0.68, 0.46), "scoop", elbow=(1, 0.35, -0.1)))), (A + 1, dict(e="io")), (18, dict(e="io", h=(0, 0.345, 0), t=(0.34, 0, 0.1), b=(0.10, 0, 0), eye=(0, 0.6, 1.2), **on((0, 0.83, 0.25), "side"))), (27, dict(e="snap", h=(0, 0.43, 0.04), t=(0.44, 0, 0), b=(0.10, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (36, dict(e="io", h=(0, 0.48, 0.02), t=(0.26, 0, 0), **AWAY, **FREE))],
             ([(0, 1.8), (5, 0.6), (9, 0.10), (22, 0.10), (28, 0.8), (36, 1.8)], 0.0), [("n", -4, 0.6, 0.03), ("p", 4, 25, 0.08, 0.17, 0.1), ("n", 5, 22, 0.06, -0.20, -0.1), ("n", 27.5, 32.5, 0.04, 0.03)], tight=1.15, every=9, push=1.2, swing=0.3, wrist=58)
    return C.done("ctPickLow", m, (20, 28))


# ── at the ball in somebody's arm ───────────────────────────────────────────
@move
def cvPunch():
    # fist from down by his knee, right through the ball
    TOP.add("cvPunch")
    return out(draw(26, [(0, {**BASE, **{k: LOW[k] for k in ("l", "r", "lf", "rf", "lp", "rp", "le", "re", "eye")}, "b": (0.1, 0, 0)}), (5, dict(e="snap", h=(-0.03, 0.43, -0.02), b=(0.28, 0.14, -0.55), r=(0.32, 0.62, -0.13), rf=(0.1, -0.1, 0.95), rp=(-0.95, 0, 0), re=(1, 0.2, -0.5), l=(0.10, 0.82, 0.31), lf=(-0.4, 0.4, 0.8), eye=(0.2, 0.7, 1.5))), (9, dict(e="hit", h=(0.03, 0.45, 0.04), b=(0.16, -0.05, 0.62), r=(-0.05, 0.80, 0.36), rf=(0.0, 0.35, 0.95), rp=(-0.9, 0.2, 0), re=(1, 0, 0), l=(0.33, 0.70, -0.08), lf=(0.4, 0.1, -0.8))), (14, dict(e="io")), (25, dict(e="io", h=(0, 0.475, 0), b=(0.10, 0, 0), eye=(0, 0.95, 5), **LEGSWING))], (0, 0), tight=1.25, quick_=0.095, tame=True))


@move
def cvClaw():
    # both arms over and round him from behind, raking at it
    TOP.add("cvClaw")
    return out(draw(30, [(0, {**BASE, **{k: LOW[k] for k in ("l", "r", "lf", "rf", "lp", "rp", "le", "re", "eye")}, "b": (0.1, 0, 0)}), (6, dict(e="snap", h=(0, 0.485, 0.02), b=(-0.10, 0.10, -0.15), r=(0.20, 1.02, 0.24), rf=(0, 0.6, 0.8), rp=(-0.3, -0.7, 0.5), re=(1, 0.2, 0), l=(0.28, 0.72, 0.24), lf=(-0.2, 0.1, 0.95), lp=(-0.9, 0, 0.2), eye=(0, 0.95, 1.2))), (11, dict(e="hit", h=(0, 0.435, 0.02), b=(0.46, 0, 0.12), r=(0.00, 0.72, 0.33), rf=(-0.7, -0.4, 0.5), rp=(-0.4, -0.4, -0.8), re=(1, 0.4, 0.1), l=(0.11, 0.64, 0.31), lf=(-0.7, 0.3, 0.6), lp=(-0.3, 0, -0.95), le=(1, 0, 0.1), eye=(0, 0.6, 1.2))), (15, dict(e="snap", h=(0, 0.46, 0), b=(0.20, 0, -0.1), r=(0.06, 0.88, 0.32))), (20, dict(e="hit", h=(0, 0.43, 0.01), b=(0.50, 0, 0.15), r=(0.00, 0.70, 0.31))), (29, dict(e="io", h=(0, 0.475, 0), b=(0.10, 0, 0), eye=(0, 0.95, 5), **LEGSWING))], (0, 0), tight=1.2, quick_=0.095))


@move
def cvSpun():
    # beaten: hips one way, feet the other, a hand down to save himself
    return out(draw(34, [(0, dict(LOW)), (6, dict(e="hit", h=(0.08, 0.40, -0.04), t=(0.05, -0.40, -0.35), b=(-0.05, -0.20, 0.55), l=(0.40, 0.80, 0.08), lf=(0.8, 0.5, 0.2), lp=(0, -0.8, 0.5), le=(0.5, 0, -0.85), r=(0.36, 0.88, 0.10), rf=(0.6, 0.7, 0.2), re=(0.6, 0, -0.75), eye=(3, 0.9, 2))), (13, dict(e="snap", h=(0.10, 0.345, 0.0), t=(0.62, -0.42, 0.35), b=(0.20, -0.10, 0.30), L=((0.30, 0.09, 0.20), (0.2, -0.8, 0.5), (-0.4, -0.7, -0.5), (0.8, 0.3, -0.5), 13, 17), r=(0.36, 0.82, -0.12), rf=(0.6, 0.4, -0.6), re=(0.6, 0.4, -0.6))), (17, dict(e="io")),
                         (25, dict(e="io", h=(0, 0.43, 0.04), t=(0.46, 0, 0), b=(0.10, 0, 0), al=(0.2,), ar=(0.2,), eye=(0, 0.9, 5))), (33, dict(e="io", h=(0, 0.48, 0.02), t=(0.26, 0, 0), al=(0,), ar=(0,)))],
                    ([(0, 1.5), (8, 0.8), (18, 0.6), (33, 1.6)], [(0, 0.2), (8, 0.5), (16, 0.2), (24, 0)]), [("p", -4, 2, 0.04), ("n", 1, 7, 0.04, 0.02), ("p", 6.5, 20, 0.16, 0.05, 0.5), ("n", 11, 23, 0.07, -0.08)], tight=1.15, every=9))


INFO = dict(
    swUp=("swOne", "Swat: one hand over the top"), swSpike=("swTwo", "Swat: both hands, spiked"), swTip=("swOne", "Swat: sideways, fingertips"), swHack=("swOne", "Swat: chops down through his hands"),
    swHook=("swRake", "Swat: round him from behind"), swJab=("swOne", "Swat: a fist between his hands"), swFly=("swDive", "Swat: flat out"),
    cvJam=("stPunch", "Press: two-hand jam"), cvStab=("stPunch", "Press: one long arm"), cvRide=("stPunch", "Press: rides him off his line"),
    cvFlip=("stPunch", "Turn and run: hips open"), cvWhip=("stPunch", "Turn and run: head round to the ball"), cvBreak=("stPunch", "Breaks on the ball"), cvPointBall=("gsPoint", "Ball! Points it out"),
    ctPickSky=("ctJump", "Pick: at the top of it"), ctPickCut=("ctSnatch", "Pick: steps in front"), ctPickLow=("ctLow", "Pick: off the grass"),
    cvPunch=("stPunch", "Strip: punch through the ball"), cvClaw=("stPunch", "Strip: rakes at it from behind"), cvSpun=("dbLost", "Beaten: spun round, hand down"),
)
