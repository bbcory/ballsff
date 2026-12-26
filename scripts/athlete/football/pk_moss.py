"""Pack nfl-moss: MOSSED (BB Players/FEEL.md). What becomes of the man somebody goes up over: knocked off balance up there, and down on his back. The form of pk_two.py:
frame CONTACT is the ball in the other man's hands, up to there he is any loser of a pair; at DOWN_AT his back is on the grass. In the air his height is the game's, so
drawn he only sinks from standing to lying meanwhile. The man who has the ball is on his RIGHT, and nothing of him is touched after the contact."""
from hits import *
from pk_two import *
from pk_two import HANG_N, HANG_P, UP_NEAR_R

MOVES = {}


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def goes_up(n, keys, p, q):
    """As jump() in pk_two.py, but handed on as a man, for the fall."""
    leg = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
    up, tip = [(0, 0.3), (2, 1), (n - 1, 1)], [(0, 0.5), (3, 0.9), (DOWN_AT, 0.7)]
    return act(n, keys, vel=(0.0, 0.0), plan=[], every=8, tight=1.2, feet=[("p", leg(p, 1), tip, 0, up), ("n", leg(q, -1), tip, 0, up)])


# How firmly he keeps the shape he falls in: enough to be seen, then loose on the grass.
LOOSE_ON = [(0, 0.6), (DOWN_AT, 0.30), (24, 0.12), (34, 0.03), (44, 0.006)]


@one("tkFront2", "Mossed: tipped over backwards in the air, arms and legs flung up, flat on his back, his feet go on over him and drop", hit=True)
def mossBack():
    n = 48
    a = goes_up(n, [(0, UP_NEAR_R), (4, dict(HIGH, e="io", h=(0.05, HANG, 0), t=(0.02, -0.18, 0.08), b=(-0.04, 0, 0), l=(0.28, 0.92, 0.18), lf=(0.4, 0.8, 0.4), r=(-0.02, 0.95, 0.22), eye=(-0.3, 2.2, 1.0))),
                    (CONTACT, dict(e="hit", h=(0.07, HANG, 0), t=(-0.10, -0.26, 0.10), b=(-0.16, -0.08, 0.04), l=(0.42, 0.88, 0.04), lf=(0.8, 0.5, 0.1), lp=(0, -0.7, 0.7), le=(0.4, -0.7, -0.5), r=(0.06, 1.03, 0.17), rf=(0.05, 0.97, 0.15), rp=(-0.2, 0, 0.97), re=(0.9, 0, 0.1), eye=(-0.6, 2.4, 0.7))),
                    (13, dict(e="io", h=(0.07, HANG, 0), t=(0.10, -0.10, 0.06), b=(0.06, 0, 0), l=(0.46, 0.90, 0.20), lf=(0.7, 0.3, 0.7), r=(0.40, 0.94, 0.22), rf=(0.6, 0.4, 0.7), eye=(0, 1.4, 2))), (n - 1, dict(e="io", h=(0.07, HANG, 0), t=(0.12, 0, 0), b=(0.06, 0, 0), l=(0.44, 0.78, 0.10), r=(0.42, 0.78, 0.10), eye=(0, 1.2, 2)))],
                HANG_P[:3] + [(13, 0.13, 0.26, 0.34), (DOWN_AT, 0.14, 0.32, 0.36), (24, 0.13, 0.44, 0.30), (32, 0.13, 0.10, 0.30), (n - 1, 0.13, 0.05, 0.24)], HANG_N[:3] + [(13, 0.08, 0.30, 0.22), (DOWN_AT, 0.12, 0.40, 0.34), (24, 0.12, 0.52, 0.26), (32, 0.14, 0.16, 0.34), (n - 1, 0.14, 0.05, 0.28)])
    # (Backwards and a little to his left, away from the man.)
    flung(a, CONTACT, DOWN_AT, 0.0, ((-0.93, 0, -0.36), 1.46), (0.55, -0.45), low=0.15, snap=1.25)
    return [apart(fight([a], [PIN(n, DOWN_AT, 3)], [LOOSE_ON], size=[1])[0], 0.18, [(0, 0), (CONTACT, 0), (20, 1)])]


@one("tkFront4", "Mossed: his feet go out from under him in the air, he sits down hard, rolls back over his shoulders with his feet past his head, and flops out flat", hit=True)
def mossSit():
    n = 54
    a = goes_up(n, [(0, UP_NEAR_R), (4, dict(HIGH, e="io", h=(0.05, HANG, 0), t=(0.02, -0.18, 0.12), b=(-0.04, 0, 0.04), l=(0.28, 0.92, 0.18), lf=(0.4, 0.8, 0.4), r=(-0.02, 0.95, 0.22), eye=(-0.3, 2.2, 1.0))),
                    (CONTACT, dict(e="hit", h=(0.08, HANG, 0), t=(-0.02, -0.28, 0.20), b=(-0.10, -0.10, 0.10), l=(0.44, 0.84, 0.00), lf=(0.8, 0.4, 0), lp=(0, -0.7, 0.7), le=(0.4, -0.7, -0.5), r=(0.04, 1.02, 0.18), rf=(0, 0.97, 0.2), rp=(-0.2, 0, 0.97), re=(0.9, 0, 0.1), eye=(-0.8, 2.3, 0.7))),
                    (DOWN_AT, dict(e="io", h=(0.07, HANG, 0), t=(0.40, -0.06, 0.10), b=(0.20, 0, 0), l=(0.40, 0.72, 0.36), lf=(0.5, 0.1, 0.85), r=(0.38, 0.74, 0.38), rf=(0.4, 0.1, 0.9), eye=(0, 0.8, 2))), (25, dict(e="io", h=(0.07, HANG, 0), t=(0.52, 0, 0), b=(0.26, 0, 0), l=(0.44, 0.60, 0.10), lf=(0.8, -0.4, 0.2), r=(0.44, 0.60, 0.10), rf=(0.8, -0.4, 0.2), eye=(0, 0.8, 1))),
                    (36, dict(e="io", h=(0.07, HANG, 0), t=(0.06, 0, 0), b=(0.02, 0, 0), l=(0.46, 0.78, 0.04), r=(0.46, 0.78, 0.04), eye=(0, 1.3, 1.6))), (n - 1, dict(h=(0.07, HANG, 0), l=(0.45, 0.76, 0.04), r=(0.45, 0.76, 0.04)))],
                [(0, 0.10, 0.08, -0.05), (4, 0.12, 0.16, -0.10), (CONTACT, 0.06, 0.19, -0.08), (13, 0.12, 0.25, 0.30), (DOWN_AT, 0.14, 0.34, 0.44), (25, 0.13, 0.76, 0.34), (30, 0.13, 0.62, 0.36), (38, 0.14, 0.15, 0.28), (n - 1, 0.14, 0.08, 0.24)], HANG_N[:3] + [(13, 0.10, 0.26, 0.26), (DOWN_AT, 0.12, 0.40, 0.42), (25, 0.12, 0.84, 0.28), (30, 0.13, 0.70, 0.32), (38, 0.15, 0.18, 0.32), (n - 1, 0.15, 0.08, 0.28)])
    flung(a, CONTACT, DOWN_AT, 0.0, ((-0.97, 0, -0.24), 0.62), (0.45, -0.50), low=0.13, snap=1.2)
    # (On his seat; then the rest of him goes on over backwards, a little too far, and comes back flat.)
    i = np.arange(n)
    a.q[:, 0] = mul(axis(X, k1([(0, 0), (DOWN_AT, 0), (25, -1.62), (29, -1.50), (37, -0.88), (n - 1, -0.88)], n)), a.q[:, 0])
    a.h[:, 1] += k1([(0, 0), (DOWN_AT, 0), (25, 0.13), (29, 0.10), (36, 0.0), (n - 1, 0)], n)
    a.P[:, 1] += k1([(0, 0), (DOWN_AT, 0), (26, -0.16), (n - 1, -0.18)], n)
    a.v = np.gradient(a.P, axis=0) * 30
    return [apart(fight([a], [PIN(n, 29, 4)], [[(0, 0.6), (29, 0.35), (38, 0.12), (52, 0.01)]], size=[1])[0], 0.18, [(0, 0), (CONTACT, 0), (22, 1)])]
