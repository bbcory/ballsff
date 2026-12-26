"""Pack nfl-fpark: what nobody could really do. Only in Park football, only for a side that is on fire, and only when the game has already said it
worked. pkOver begins as hurdle4 does (a hand on the man's back), so it can take over from it at the moment of contact: `TURN`."""
from act import *
from amoves import G, OPEN, STAND, carry_
from pk_jukes import W_AIR, over

MOVES = {}
# The frame his hand is on the man's back, and the one he is down again on.
TURN, LANDS = 8, 20


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


@one("hurdle", "Over a tackler's head: a hand on his back, a whole turn in the air, and on he runs")
def pkOver():
    n = 32
    air = [(0, 0), (3, 0), (5, 1), (LANDS - 3, 1), (LANDS, 0), (n - 1, 0)]
    leg = lambda x: [(0, (x * 0.09, ANK, 0)), (5, (x * 0.24, 0.30, 0.02)), (8, (x * 0.27, 0.50, 0.06)), (12, (x * 0.13, 0.62, 0.20)), (15, (x * 0.13, 0.58, 0.18)), (LANDS - 2, (x * 0.12, 0.16, 0.10)), (LANDS, (x * 0.10, ANK, 0.08)), (n - 1, (x * 0.08, ANK, 0))]
    m = carry_(n, [(0, 2.3), (n - 1, 2.3)], 0.0, [("p", -1, 3.5, 0.08, 0.0), ("n", -1, 3.7, 0.08, 0.0), ("p", LANDS, LANDS + 4.5, 0.08, 0.06), ("n", LANDS + 0.8, LANDS + 6, 0.08, 0.0)],
               [(0, G()), (3, G(e="snap", h=(0, 0.41, 0), t=(0.55, 0, 0), l=(0.18, 0.44, 0.36), lf=(0, -0.3, 0.95), lp=(0, -0.95, -0.3), le=(0.9, 0.1, -0.4), eye=(0, 0.5, 3))), (TURN, dict(e="io", h=(0, 0.80, 0), t=(0.55, 0, 0), b=(0.22, 0, 0), l=(0.16, 0.34, 0.36))),
                (13, dict(e="io", h=(0, 0.94, 0), t=(0.30, 0, 0), b=(0.42, 0, 0), l=(0.18, 0.56, 0.30), lf=(0, -0.5, 0.8), eye=(0, 0.6, 2))), (LANDS - 2, dict(e="io", h=(0, 0.52, 0.02), t=(0.30, 0, 0), b=(0.16, 0, 0), l=(0.40, 0.74, 0.10), **OPEN)), (LANDS + 1, dict(e="inn", h=(0, 0.385, 0.03), t=(0.50, 0, 0), b=(0.16, 0, 0), eye=(0, 0.8, 5))),
                (n - 3, G(e="io")), (n - 1, {})], every=9, feet=[("p", leg(1), [(0, 0.3), (5, 0.8), (12, 0.7), (LANDS, 0.2)], 0, air), ("n", leg(-1), [(0, 0.5), (5, 0.7), (12, 0.6), (LANDS, 0.2)], 0, air)])
    # (Head over heels about his hips, forward: slow off the hand, quickest at the top.)
    a = 2 * np.pi * ease(np.clip((np.arange(n) - (TURN - 2)) / (LANDS - TURN + 1.0), 0, 1))
    m["q"] = m["q"].copy()
    m["q"][:, 0] = mul(axis(X, a), m["q"][:, 0])
    return m


@one("miss2", "The man he goes over: bent down for him, both arms round nothing, a hand on his back, and he looks behind him")
def pkUnder():
    return act(46, [(0, dict(STAND, h=(0, 0.44, 0), t=(0.55, 0, 0), l=(0.27, 0.70, 0.24), r=(0.27, 0.70, 0.24), p=(0.20, ANK, 0.12, 0, 0.25), n=(0.20, ANK, -0.10, 0.1, 0.35), eye=(0, 0.7, 3))), (3, dict(e="io", l=(0.34, 0.80, 0.30), r=(0.34, 0.80, 0.30))), (6, dict(e="io", h=(0, 0.385, 0), t=(0.94, 0, 0), b=(0.20, 0, 0), l=(0.27, 0.84, 0.36), r=(0.27, 0.84, 0.36), lf=(-0.4, 0.2, 0.9), rf=(-0.4, 0.2, 0.9), eye=(0, 0.2, 2))),
                    (10, dict(e="io", h=(0, 0.345, -0.01), t=(1.06, 0, 0), b=(0.26, 0, 0), l=(0.02, 0.76, 0.33), r=(0.02, 0.72, 0.30), lf=(-0.85, 0.2, 0.3), rf=(-0.85, 0.2, 0.3), lp=(-0.2, 0, -0.95), rp=(-0.2, 0, -0.95))), (17, dict(e="io", h=(0, 0.36, 0), t=(0.92, 0, 0), eye=(0, 0.1, 1))),
                    (27, dict(e="io", h=(0, 0.44, 0), t=(0.34, 0, 0.35), b=(0.08, 0, 0.45), l=(0.34, 0.66, 0.10), r=(0.32, 0.66, 0.16), lf=(0.4, -0.2, 0.8), rf=(0.4, -0.2, 0.8), lp=(-0.5, 0.6, 0.4), rp=(-0.5, 0.6, 0.4), eye=(3.0, 0.9, -1.5))), (36, dict(e="io", h=(0, 0.45, 0))), (45, dict(STAND, e="io", h=(0, 0.462, 0), p=(0.20, ANK, 0.12, 0, 0.25), n=(0.20, ANK, -0.10, 0.1, 0.35), t=(0.24, 0, 0.2), eye=(1.5, 0.9, 1)))], tight=1.0).out()
