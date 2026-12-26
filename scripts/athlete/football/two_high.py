"""Pack nfl-high: the ball at the top of his jump (BB Players/CATCH.md, slice A). On the one clock of the jumps (two_air.py): pressed at 0, off the grass at 2, highest at 10.5,
down at 22.5; in the air his hips stay near 0.50 and the game lifts him. Seen from behind the ball has to stand clear of his helmet: he holds it up over it, a little to his left,
while he hangs, brings it down outside his left shoulder, never behind his neck, and has it tucked there as his feet come down. The game turns them over for the right."""
import two_air as A
import two_catches as C
from two_kit import *

MOVES, GROUND = {}, set()
OFF_, TOP_, DOWN_ = A.OFF_, A.TOP_, A.DOWN_
# The frame his palms are on it, and from when to when he holds it up there (high_table.py gives it to the game).
MARKS = dict(hiRun=(9.0, 15.0), hiUp=(9.0, 15.0))


def move(f):
    MOVES[f.__name__] = f
    return f


# It comes from behind him, over his head: his hands are beyond it and under it, palms back and up to it. So from behind it lies open in them.
C.GRIP["over"] = ((0.60, -0.42, 0.68), (-0.20, 0.80, -0.56))
C.ELB["over"] = (1, 0.0, 0.25)


SIDE = dict(l=(0.255, 0.70, 0.155), lf=(-0.10, 0.35, 0.93), lp=(-0.80, 0.55, -0.25), le=(0.95, -0.25, -0.45))  # tucked at his left side


def high(legs, fwd, land, ball, after=None, low=0.43, end=0.485, trunk=(-0.10, -0.06, 0.04), chest=(-0.20, -0.05, 0.12), eye=(0.35, 2.2, 0.55), knee=0.0, n=36):
    v = ([(0, fwd), (TOP_, fwd * 0.92), (DOWN_, fwd * 0.8), (n - 1, after if after is not None else fwd * 0.9)], [(0, 0.0), (n - 1, 0.0)])
    x, y, z = ball
    up = lambda dx=0, dy=0, dz=0: C.on((x + dx, y + dy, z + dz), "over")
    T, B = np.array(trunk), np.array(chest)
    keys = [
        (0, dict(h=(0, 0.45, 0), t=(0.26, 0, 0), b=(0.12, 0, 0), eye=(eye[0], 1.7, 2.5), **two(r=(0.17, 0.70, 0.24), rf=(-0.1, 0.55, 0.85), rp=(-0.75, 0.1, 0.6), re=(1, -0.3, -0.2)))),
        (1, dict(e="io", h=(0, 0.42, 0), t=(0.28, 0, 0), b=(0.12, 0, 0))),
        (3, dict(e="snap", h=(0, 0.51, 0), t=tuple(T * 0.3 + [0.05, 0, 0]), b=tuple(B * 0.2), eye=eye, **up(-0.02, -0.20, 0.13))),
        (5.5, dict(e="snap", h=(0, 0.505, 0), t=tuple(T), b=tuple(B * 0.8), eye=eye, **up(-0.015, -0.02, 0.03))),
        # (Both hands are together before the ball can be there: a late press meets it at 7.)
        (7, dict(e="io", h=(0, 0.505, 0), t=tuple(T * 1.05), b=tuple(B), **up())),
        (9, dict(e="io", h=(0, 0.505, 0), t=tuple(T * 1.1), b=tuple(B * 1.1), **up())),
        (12, dict(e="io", h=(0, 0.505, 0), t=tuple(T * 1.15), b=tuple(B * 1.2), **up(0.005, 0.005, -0.005))),
        (15, dict(e="io", h=(0, 0.50, 0), t=tuple(T * 0.8), b=tuple(B * 0.9), eye=eye, **up(0.02, -0.02, 0.01))),
        # Down outside his shoulder: over the elbow and in, his eyes with it.
        (17.5, dict(e="io", h=(0, 0.50, 0), t=(0.06, -0.03, 0.02), b=(-0.02, -0.04, 0.10), eye=(1.0, 1.3, 1.2), **C.on((0.185, 1.00, 0.17), "over"))),
        (20, dict(e="io", h=(0, 0.49, 0), t=(0.16, 0, 0.02), b=(0.08, -0.02, 0.10), eye=(1.0, 0.8, 1.4), **C.on((0.20, 0.84, 0.19), "basket"))),
        (DOWN_ + 0.5, dict(e="io", h=(0, 0.44, 0), t=(0.28, 0, 0.02), b=(0.14, 0, 0.06), eye=(0.4, 0.8, 3), **SIDE, r=(0.20, 0.76, 0.24), rf=(-0.3, 0.4, 0.85), rp=(-0.7, -0.2, -0.6), re=(1, -0.2, -0.1))),
        (27, dict(e="io", h=(0, low, 0.01), t=(0.36, 0, 0), b=(0.14, 0, 0), eye=(0, 0.85, 4), **SIDE, r=(0.29, 0.66, 0.10), rf=(0, 0.3, 0.95), rp=(-0.9, -0.3, 0), re=(0.9, -0.1, -0.6))),
        (n - 1, dict(e="io", h=(0, end, 0.01), t=(0.24, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6)))]
    first, second = land
    plan = [("n", -3, 2.0, 0.05, 0.0), (first[0], DOWN_ - 0.4, DOWN_ + 6.5, first[1], first[2], -0.1), (second[0], DOWN_ + (0.6 if fwd < 1.2 else 5.5), n + 3 if fwd < 1.2 else DOWN_ + 12, second[1], second[2], 0.1)]
    m = draw(n, keys, v, plan, tight=1.25, every=8 if fwd > 1.2 else 9, stance=5, swing=0.4, eyes=0.9)
    for s, k, a in (("p", 1, legs[0]), ("n", -1, legs[1])):
        at0 = m.loc(m.ank[s])
        t0 = 2.0 if s == "n" else 0.5
        # (The knee stays up while he hangs, and only then comes down for the grass.)
        hang = [(f, (k * a[0], ANK + a[1] * q, a[2] * q2)) for f, q, q2 in ((7, 0.95, 0.9), (9, 1, 1), (11.5, 1.02, 1.03), (14.5, 0.96, 1.0), (17, 0.75, 0.85))]
        m.set_foot(s, [(0, tuple(at0[0])), (t0, tuple(at0[int(t0)])), *hang, (DOWN_ - 0.6, tuple(at0[int(DOWN_)])), (n - 1, tuple(at0[-1]))], [(0, 0.2), (2.5, 0.9), (8, a[3]), (15, a[3] * 0.9), (19, 0.3), (DOWN_, 0), (n - 1, 0)], 0, [(0, 0), (t0, 0), (t0 + (4.5 if s == "n" else 6.5), 1), (17.5, 1), (DOWN_ - 0.6, 0), (n - 1, 0)])
    m.legs(0.2, 0.992)
    return m.out()


@move
def hiRun():
    # out of a run off his right foot: the left knee up at his waist, the other leg hanging long behind him, hips open, and it is his up there
    return high(((0.10, 0.34, 0.18, 0.5), (0.09, 0.065, -0.26, 1.2)), 2.5, (("p", 0.05, 0.08), ("n", 0.05, 0.05)), (0.085, 1.165, 0.06), after=2.6)


@move
def hiUp():
    # from where he stands: the same knee, the other leg straight down; he comes down on both
    return high(((0.12, 0.30, 0.14, 0.4), (0.10, 0.060, -0.13, 1.15)), 0.35, (("n", 0.10, 0.0), ("p", 0.12, 0.03)), (0.10, 1.165, 0.05), low=0.37, trunk=(-0.08, -0.08, 0.04))


INFO = dict(hiRun=("ctJump", "High ball on the run, held up over his helmet"), hiUp=("ctJump", "High ball from standing, held up over his helmet"))
