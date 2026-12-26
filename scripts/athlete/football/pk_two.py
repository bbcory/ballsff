"""Pack nfl-two: two men up for one ball, drawn as a pair (BB Players/CATCH.md). Not receiver and corner but winner and loser: a pick over a receiver is
the same two. Each has a drawing of his own, but frame CONTACT is the ball in both: whoever pressed
earlier takes longer to get there, from then on both run at real speed. In the air the hips stay at HANG: how high he is, is the game's. The first of a pair has the
other man on his LEFT, the second has the first on his RIGHT; both face the same way, GAP from middle to middle."""
from act import *
from pk_bump import HANG

MOVES = {}
CONTACT, DOWN_AT, GAP = 8, 17, 0.28
RUNS = dict(h=(0, 0.49, 0.02), t=(0.40, 0, 0), b=(0.12, 0, 0), l=(0.20, 0.72, 0.20), r=(0.22, 0.66, -0.12), lf=(-0.2, 0.6, 0.7), rf=(0, -0.5, 0.7), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.6, -0.6), re=(0.6, -0.3, -0.8), eye=(0, 0.9, 5))
TUCKED = dict(r=(0.128, 0.735, 0.15), rf=(-0.62, 0.62, 0.48), rp=(-0.35, 0.35, -0.87), re=(0.5, -0.8, -0.45))
# Pressed: knees and arms already loaded, up on the next frame.
PRESS = dict(h=(0, 0.45, 0.02), t=(0.30, 0, 0), b=(0.04, 0, 0), l=(0.26, 0.62, 0.02), r=(0.26, 0.62, 0.02), lf=(0.1, -0.2, 0.95), rf=(0.1, -0.2, 0.95), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.2, -0.8), re=(0.6, -0.2, -0.8), eye=(0, 1.6, 2))
HIGH = dict(lf=(0, 0.97, 0.2), rf=(0, 0.97, 0.2), lp=(-0.3, 0, 0.95), rp=(-0.3, 0, 0.95), le=(0.9, 0, 0.1), re=(0.9, 0, 0.1))


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def jump(n, keys, p, q, vel, plan, side=0.0, tight=1.2):
    """Up and down again: feet where p and q say while he is up (his left, his right, from the place under his hips), then steps of his own."""
    leg = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
    up = [(0, 0.3), (2, 1), (DOWN_AT - 1, 1), (DOWN_AT + 1, 0), (n - 1, 0)]
    tip = [(0, 0.5), (3, 0.9), (13, 0.7), (DOWN_AT, 0.15)]
    return act(n, keys, vel=(vel, side), plan=plan, every=8, tight=tight, feet=[("p", leg(p, 1), tip, 0, up), ("n", leg(q, -1), tip, 0, up)]).out()


@one("ctJump", "Over another man: up above him with a knee on his hip, both hands over the man's, takes it down on the far side and runs")
def twOver():
    n = 32
    return jump(n, [(0, dict(PRESS, h=(-0.02, 0.45, 0.02), t=(0.30, 0.08, -0.22), l=(0.02, 0.66, 0.27), lf=(-0.5, 0.5, 0.7))), (4, dict(HIGH, e="io", h=(-0.01, HANG, 0), t=(0.10, 0.04, -0.12), b=(-0.04, 0, 0), l=(0.01, 0.98, 0.28), r=(0.12, 1.02, 0.24), eye=(0, 2.2, 1.4))),
                    (CONTACT, dict(HIGH, e="hit", h=(0.03, HANG, 0), t=(0.02, -0.13, 0.05), b=(-0.10, -0.05, 0), l=(0.07, 1.16, 0.17), r=(0.09, 1.16, 0.17), eye=(0, 2.4, 1.0))),
                    (13, dict(e="io", h=(0.01, HANG, 0), t=(0.16, 0.02, -0.34), b=(0.08, 0, -0.16), l=(0.00, 0.88, 0.27), r=(0.12, 0.84, 0.25), lf=(-0.6, 0.6, 0.4), rf=(-0.5, 0.7, 0.4), lp=(-0.4, -0.3, -0.85), rp=(-0.4, 0, -0.9), le=(0.85, -0.4, 0), re=(0.8, -0.5, -0.1), eye=(-0.3, 0.9, 1.5))),
                    (DOWN_AT, dict(TUCKED, e="io", h=(0, 0.47, 0.01), t=(0.26, 0, -0.20), b=(0.08, 0, -0.06), l=(0.10, 0.78, 0.28), eye=(0, 0.3, 2.5))), (21, dict(TUCKED, e="io", h=(0, 0.385, 0.03), t=(0.50, 0, -0.05), b=(0.14, 0, 0), l=(0.34, 0.66, 0.16), lf=(0.4, 0.1, 0.8), lp=(0, -0.9, 0.3), le=(0.6, -0.5, -0.5), eye=(0, 0.7, 4))),
                    (n - 1, dict(RUNS, **TUCKED, e="io"))],
                [(0, 0.10, 0.10, -0.06), (4, 0.09, 0.26, 0.05), (CONTACT, 0.12, 0.30, 0.02), (13, 0.13, 0.17, 0.04), (DOWN_AT, 0.13, ANK, 0.04)], [(0, 0.10, ANK, -0.05), (4, 0.09, 0.07, -0.12), (CONTACT, 0.09, 0.13, -0.20), (13, 0.11, 0.09, -0.08), (DOWN_AT, 0.12, ANK, -0.05)],
                [(0, 1.0), (DOWN_AT, 0.9), (22, 1.1), (n - 1, 2.0)], [("p", DOWN_AT - 1, 22, 0.13, 0.03), ("n", DOWN_AT - 1, 20, 0.12, 0.0), ("n", 21.5, 26, 0.09, 0.04), ("p", 26, 30.5, 0.08, 0.04)])


@one("swOne", "Under him: one arm up and short of it, bent away beneath the man, comes down off balance and staggers off")
def twUnder():
    n = 36
    return jump(n, [(0, dict(PRESS, r=(0.00, 0.66, 0.22), rf=(-0.4, 0.6, 0.7), h=(0.05, 0.45, 0), t=(0.24, -0.16, 0.10))), (4, dict(HIGH, e="io", h=(0.06, HANG, 0), t=(0.02, -0.22, 0.10), b=(-0.04, 0, 0), l=(0.28, 0.92, 0.18), lf=(0.4, 0.8, 0.4), r=(-0.02, 0.95, 0.22), eye=(-0.3, 2.2, 1.2))),
                    (CONTACT, dict(e="hit", h=(0.06, HANG, 0), t=(-0.02, -0.26, 0.10), b=(-0.10, -0.08, 0.04), l=(0.42, 0.84, 0.06), lf=(0.8, 0.4, 0.3), lp=(0, -0.8, 0.6), le=(0.4, -0.7, -0.5), r=(0.08, 1.05, 0.17), rf=(0.15, 0.96, 0.18), rp=(-0.2, 0, 0.97), re=(0.9, 0, 0.1), eye=(-0.6, 2.4, 0.7))),
                    (13, dict(e="io", h=(0.05, HANG, -0.02), t=(-0.14, -0.34, 0.22), b=(-0.06, -0.10, 0.08), l=(0.46, 0.74, -0.04), lf=(0.8, 0, 0.1), r=(0.20, 0.86, 0.24), rf=(0.2, 0.5, 0.8), rp=(-0.4, -0.6, 0.6), re=(0.7, -0.6, -0.3), eye=(-1.0, 1.4, 1.2))),
                    (DOWN_AT, dict(e="io", h=(0.05, 0.47, -0.03), t=(-0.02, -0.28, 0.20), b=(0, -0.06, 0.05), l=(0.45, 0.70, -0.06), r=(0.33, 0.74, 0.16), rf=(0.6, 0.1, 0.7), rp=(0, -0.9, 0.3), re=(0.6, -0.5, -0.5), eye=(-1.0, 0.6, 2))),
                    (22, dict(e="io", h=(0.05, 0.375, -0.02), t=(0.34, -0.20, 0.10), b=(0.08, -0.04, 0), l=(0.42, 0.62, -0.04), lf=(0.6, -0.5, 0.3), r=(0.36, 0.68, 0.14), eye=(-1.2, 0.8, 3))), (28, dict(e="io", h=(0.02, 0.43, 0), t=(0.40, -0.04, -0.10), l=(0.30, 0.64, 0.10), r=(0.28, 0.64, 0.06), eye=(-1.2, 0.9, 4))), (n - 1, dict(RUNS, e="io"))],
                [(0, 0.10, ANK, -0.05), (4, 0.12, 0.09, -0.10), (CONTACT, 0.05, 0.11, -0.08), (13, 0.12, 0.10, 0.06), (DOWN_AT, 0.17, ANK, 0.05)], [(0, 0.10, 0.10, -0.06), (4, 0.09, 0.14, -0.14), (CONTACT, 0.02, 0.19, -0.16), (13, 0.02, 0.18, -0.06), (DOWN_AT, 0.08, 0.09, -0.02)],
                [(0, 1.0), (DOWN_AT, 0.7), (22, 0.6), (28, 1.0), (n - 1, 1.9)], [("p", DOWN_AT - 1, 21.5, 0.17, 0.02), ("n", 18.5, 24, 0.03, -0.03), ("p", 23.5, 28.5, 0.18, 0.03), ("n", 28, 32.5, 0.10, 0.04), ("p", 32.5, 36.5, 0.08, 0.04)], side=[(0, 0.0), (14, 0.0), (17, 0.7), (24, 0.6), (29, 0.1), (n - 1, 0)])
