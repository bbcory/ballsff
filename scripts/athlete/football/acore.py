"""Arcade: the core's tackles that did not stand up to the bar, put right. They take the place of the ones of the same name in tackle.py and
atackle.py, which stay as they are (the ordinary set is made from tackle.py). The fall itself is theirs: change how two men come in and
they land another way altogether. Only what went wrong is drawn over it, for as long as it was wrong: a tackler's hands that were in his
own knees on the way in, or two legs in one place on the grass. arcade.py makes them, each kept by its own source."""
import atackle, tackle
from tackle import OFF, PI2, carrier, into, tackler
from atackle import fight
from phys import *

ALL = {}
N = 50
#: How much broader than a plain man's bones the arcade draws the man with the ball, and one who tackles him.
BROAD = [1.3, 1.35]
LAND = [(0, 0.2), (8, 0.06), (30, 0.03), (36, 0.006)]


def move(f):
    ALL[f.__name__] = f
    return f


def old(k):
    return (atackle.ALL.get(k) or tackle.ALL[k])()


def reach(m, keys=((0, 0), (4, 1), (6, 1), (14, 0)), at=(0.17, 0.86, 0.34), sides="pn", up=(0.2, 0.6, 0.8)):
    """His arms out in front of him, elbows wide: off his own legs, and on the man."""
    keys = list(keys) + ([(m.n - 1, keys[-1][1])] if keys[-1][0] < m.n - 1 else [])
    for s in sides:
        x = SGN[s]
        m.arm(s, [(0, (x * at[0], at[1], at[2]))], [(0, (x * up[0], up[1], up[2]))], [(0, (-x * 0.6, -0.5, 0.5))], [(0, (x * 0.95, 0.1, -0.1))], keys)
    return m


def apart(m, by, keys):
    """His legs further from each other (radians each). How much: until the bones of the two are a tenth of a height or more from each other."""
    w = k1(list(keys) + ([(m.n - 1, keys[-1][1])] if keys[-1][0] < m.n - 1 else []), m.n) * by
    for s, x in (("p", 1), ("n", -1)):
        i = I("thigh" + s)
        m.q[:, i] = mul(axis(Z, x * w), m.q[:, i])
    return m


@move
def tkFront1():
    a, b = old("tkFront1")
    return [apart(a, 0.42, [(0, 0), (4, 0), (10, 0.5), (17, 1), (23, 1), (32, 0.4)]), reach(b, [(0, 0), (3, 1), (7, 1), (12, 0)])]


@move
def tkSide1():
    a = into(carrier(N, 2.2), ("curl", [(0, 0), (4, 0), (12, 1)]))
    b = into(tackler(N, 2.6, (0.36, -0.02), -PI2 * 0.40, 0.55, 0.42), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    a, b = fight(roomy([a, b], [1.2, 1.2]), [OFF(1), OFF(2)], [LAND, [(0, 0.4), (14, 0.2), (30, 0.08), (42, 0.02)]],
                 grips=[(1, "handp", 0, "hips", 0.15, 3, 26), (1, "handn", 0, "hips", 0.15, 3, 26)], shoves=[(1, 2, 7, (-5, 0, 1), None)], size=[1, 1.1], girth=[1.2, 1.2])
    return [a, reach(b)]


# (Counted in 216 real downs: these three went into the man with the ball by up to 29 cm, the second man of tkGang1 right through him. They were
# worked out as plain men, who are thinner than the arcade draws them.)
@move
def tkGang1():
    a = into(carrier(N, 1.7), ("curl", [(0, 0), (4, 0), (14, 1)]))
    b = into(tackler(N, 2.2, (0.12, 0.50), PI2 * 1.06, 0.6, 0.42), ("wrap", [(0, 0), (4, 0), (9, 1)]))
    c = into(tackler(N, 2.6, (-0.48, -0.05), PI2 * 0.42, 0.35, 0.47, up=0.04), ("wrap", [(0, 0), (5, 0), (10, 1)]))
    return fight(roomy([a, b, c], BROAD + [1.35]), [OFF(1, 1), OFF(1, 1), OFF(3)], [LAND] + [[(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]] * 2,
                 grips=[(1, "handp", 0, "hips", 0.16, 3, 34), (1, "handn", 0, "hips", 0.16, 3, 34), (2, "handp", 0, "chest", 0.17, 4, 34), (2, "handn", 0, "chest", 0.17, 4, 34)],
                 shoves=[(1, 2, 11, (0, 0, -11), None), (2, 4, 12, (8, -2, -3), None)], size=[1, 1.1, 1.05], girth=BROAD + [1.35])


@move
def tkFront3():
    a = into(carrier(N, 2.4), ("split", [(0, 0), (2, 0), (7, 1), (16, 1), (22, 0.3)]), ("long", [(0, 0), (12, 0), (20, 0.8)]))
    b = into(tackler(N, 2.0, (0.05, 0.54), PI2, 0.95, 0.29, "low"), ("low", [(0, 0), (3, 0), (7, 1)]))
    return fight(roomy([a, b], BROAD), [OFF(1, 1), OFF(1, 1)], [[(0, 0.2), (6, 0.08), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.1), (30, 0.03), (36, 0.006)]],
                 grips=[(1, "handp", 0, "shinn", 0.10, 3, 16), (1, "handn", 0, "shinp", 0.10, 3, 16)], shoves=[(0, 2, 7, (0, 2, 7), ["chest", "neck", "armp", "armn"])], size=[1, 1.1], girth=BROAD)


# side, at the ankles: tripped and stretched out. (This one comes in another way: his foot snapped round as he went down for it.)
@move
def tkSide2():
    a = into(carrier(N, 2.7), ("long", [(0, 0), (3, 0), (10, 1)]))
    b = into(tackler(N, 2.4, (0.38, -0.08), -PI2 * 0.36, 0.98, 0.27, "low", up=0.08), ("low", [(0, 0.25), (10, 1)]))
    a, b = fight([a, b], [OFF(2), OFF(2)], [[(0, 0.2), (8, 0.09), (30, 0.03), (36, 0.006)], [(0, 0.3), (12, 0.16), (28, 0.10), (38, 0.03), (46, 0.006)]],
                 grips=[(1, "handp", 0, "footn", 0.06, 4, 20), (1, "handn", 0, "footp", 0.06, 4, 20)], size=[1, 1.0])
    return [apart(a, 0.30, [(0, 0), (4, 0), (10, 1), (24, 1), (34, 0.5)]), b]


# from behind at full stretch: one hand gets a foot. (He left the ground too suddenly.)
@move
def tkBack2():
    a = into(carrier(N, 2.9), ("long", [(0, 0), (4, 0), (12, 1)]))
    b = into(tackler(N, 2.9, (0.02, -0.60), 0.0, 0.86, 0.32, "low", wide=0.16, up=0.14), ("long", [(0, 0.15), (11, 1)]))
    return fight([a, b], [OFF(3), OFF(2, 3)], [[(0, 0.2), (10, 0.09), (30, 0.03), (36, 0.006)], [(0, 0.4), (16, 0.2), (30, 0.05), (40, 0.006)]],
                 grips=[(1, "handp", 0, "footn", 0.07, 3, 8)], shoves=[(0, 3, 7, (0, -2, -8), ["footn", "shinn"]), (0, 4, 9, (0, -3, 5), ["chest", "neck", "top"])], size=[1, 1.0])


@move
def tkFront4():
    a, b = old("tkFront4")
    return [a, reach(b, [(0, 0), (22, 0), (33, 1)], at=(0.36, 0.78, 0.18))]


@move
def sack1():
    a, b = old("sack1")
    return [a, reach(b)]


# ── the pile, and the pancake ───────────────────────────────────────────────
@move
def tkGang2():
    a, b, c, d = old("tkGang2")
    return [apart(a, 0.35, [(0, 0), (12, 0), (20, 1), (28, 1), (40, 0.5)]), apart(reach(b, [(0, 0), (9, 0), (13, 1), (34, 1), (42, 0.5)]), 0.30, [(0, 0), (8, 0), (14, 1)]), c, reach(d, [(0, 0), (7, 0), (11, 1), (16, 1), (22, 0)])]


@move
def pnCake():
    a, b = old("pnCake")
    return [reach(a, [(0, 0), (6, 0), (10, 1), (15, 1), (22, 0)]), b]
