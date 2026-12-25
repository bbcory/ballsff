"""Pack nfl-knockouts: hits way bigger than life. A man is leveled the way a cartoon is: high, round and flat, and then he is fine. The
runner is the first man, the hitter the second (and third). He keeps the ball tucked. What is thrown is drawn (how high, how many
times round); how he lands is worked out by phys.py. Played only for a big hit (Stage: bigHit), as pictures of a play that is over."""
import atackle
from amoves import GRASS, STAND, low_
from act import *
from atackle import GROUNDED, PI2, carrier, fight, into, tackler
from tackle import OFF

MOVES = {}
# How long the contact hangs (frame, how much slower).
atackle.STOP.update(koFlat=(4, 5), koBlast=(3, 6), koFold=(4, 2), koSpin=(3, 4), koWheel=(3, 4), koPinch=(4, 6), koCatch=(4, 5), koBlind=(3, 6))


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def star(m, keys, wide=0.44, ball=True):
    """Arms and legs out flat: how a man lies who has just been leveled. (The ball stays in his right arm.)"""
    o = Man(m.n, 0.0)
    o.steps([("p", -9, m.n + 9, 0.05, 0.0), ("n", -9, m.n + 9, 0.05, 0.0)])
    o.set_foot("p", [(0, (0.23, 0.05, 0.02))], 0.2).set_foot("n", [(0, (-0.22, 0.05, 0.03))], 0.2)
    o.trunk(0.52, 0.0, back=-0.04)
    o.legs().tuck()
    o.arm("p", [(0, (wide, 0.84, 0.02))], [(0, (0.95, 0.25, 0.1))], [(0, (0, 0.1, 1))], [(0, (0.3, -0.8, -0.5))])
    if not ball:
        o.arm("n", [(0, (-wide, 0.84, 0.02))], [(0, (-0.95, 0.25, 0.1))], [(0, (0, 0.1, 1))], [(0, (-0.3, -0.8, -0.5))])
    w = k1(keys, m.n)
    m.q = np.stack([slerp(m.q[:, b], o.q[:, b], w) for b in range(NB)], 1)
    return m


def thrown(m, on, off, high, turn=None, go=(0, 0), low=None, snap=1.35):
    """Off the grass from frame `on` to `off`, `high` heights up at the top, turning about an axis through his hips, and going `go`
    (left, forward) heights a second meanwhile. `low` = how high his hips are as he comes down (lying: he lands flat, never on his head)."""
    i = np.arange(m.n)
    u = np.clip((i - on) / (off - on), 0, 1)
    if low is not None:
        m.h[:, 1] = m.h[:, 1] * (1 - u) + low * u
    m.h[:, 1] += 4 * high * u * (1 - u)
    t = np.clip(i - on, 0, off - on) / 30.0
    m.P = m.P * 0 + m.P[on] * np.clip(i / max(on, 1), 0, 1)[:, None] + np.outer(t, go)
    m.v = np.gradient(m.P, axis=0) * 30
    if turn:
        ax, a = turn
        # (Fast off the hit and easing toward the landing.)
        m.q[:, 0] = mul(axis(np.array(ax, float), a * (1 - (1 - u) ** snap)), m.q[:, 0])
    return m


def hitter(n, v, where, yaw, bow=0.45, high=0.45, wide=0.2, up=0.0, arms="wrap", on=0.3):
    """Comes in as a tackler does, and pulls up: on his feet, chest up, a step past where he hit him. `on` = how far he still goes."""
    m = Man(n, 0.0, 0.0, yaw, where)
    i = np.arange(n)
    # (3 frames at full speed, then the rest of `on` dying away.)
    far = np.where(i <= 3, i / 30 * v, 3 / 30 * v + on * (1 - np.exp(-np.maximum(i - 3, 0) / 30 * v / on)))
    way = np.array([np.sin(yaw), np.cos(yaw)])
    m.P = np.array(where, float) + np.outer(far, way)
    m.v = np.gradient(m.P, axis=0) * 30
    m.sp = np.hypot(*m.v.T)
    m.steps([("p", -2, 4), ("n", 7, 70 + n), ("p", 13, 70 + n)], every=8, wide=0.10)
    m.trunk([(0, high), (6, high), (20, 0.44), (34, 0.475)], [(0, bow), (6, bow + 0.05), (18, 0.40), (34, 0.12)], back=[(0, 0.18), (20, 0.15), (34, 0.04)], swing=0.4).legs()
    lo = 0.74 if arms == "wrap" else 0.70
    for s, x in (("p", 1), ("n", -1)):
        m.arm(s, [(0, (x * wide, lo + up, 0.24)), (3, (x * 0.16, lo + up, 0.28)), (7, (x * 0.13, lo + up, 0.27)), (18, (x * 0.31, 0.62, 0.18)), (34, (x * 0.31, 0.57, 0.08))], [(0, (0, 0.2, 1)), (7, (-x * 0.5, 0.1, 0.8)), (20, (x * 0.15, -0.5, 0.7))],
              [(0, (-x * 0.95, 0, 0.1)), (7, (-x * 0.7, 0, -0.5)), (20, (-x * 0.9, -0.3, 0))], [(0, (x * 0.85, -0.3, 0.2)), (20, (x, 0.1, -0.5))])
    return m.look([(0, (0, 0.72, 4)), (12, (0, 0.6, 3)), (24, (0, 0.2, 1.4))])


FALL = [(0, 0.5), (14, 0.25), (26, 0.10), (40, 0.03), (52, 0.006)]
UP = lambda n, at: [(0, 1), (at - 4, 1), (at, 0), (n - 1, 0)]
STAYS = lambda n: [(0, 1), (3, 0.6), (8, 0.9), (n - 1, 0.9)]
FIRM = lambda n: [(0, 0.5), (n - 1, 0.5)]
# (How far: the game puts the ball where he was hit, so he lands within two yards of it, 0.68 of a height, and not further on.)


# lifted off his feet and driven flat on his back: the man who hit him goes down with him
@one("tkFront2", "Leveled: lifted off his feet and driven flat on his back", hit=True)
def koFlat():
    n = 60
    a = star(into(carrier(n, 1.4), ("sit", [(0, 0), (1, 0), (7, 0.7), (15, 0)])), [(0, 0), (6, 0), (15, 1)])
    thrown(a, 2, 21, 0.44, (X, -1.52), (0, -0.70), low=0.17)
    b = into(tackler(n, 2.4, (0.0, 0.50), PI2, 0.50, 0.44, "waist"), ("wrap", [(0, 0), (4, 0), (9, 0.8)]), ("long", [(0, 0), (12, 0), (20, 0.8)]))
    b.P = np.array([0.0, 0.50]) + np.outer(np.interp(np.arange(n), [0, 3, 20, n - 1], [0, 0.20, 0.62, 0.62]), [0, -1])
    b.h[:, 1] += k1([(0, 0), (3, 0), (10, 0.16), (20, 0), (n - 1, 0)], n)
    return fight([a, b], [UP(n, 22), [(0, 1), (12, 0.7), (19, 0), (n - 1, 0)]], [FALL, [(0, 0.4), (18, 0.16), (34, 0.04), (48, 0.006)]],
                 shoves=[(1, 18, 21, (0, -6, 0), None)], size=[1, 1.3])


# blown backward, and slides on the turf
@one("tkFront2", "Blown backward: off his feet, and slides away on his back", hit=True)
def koBlast():
    n = 62
    a = star(into(carrier(n, 1.4), ("sit", [(0, 0), (1, 0), (6, 1), (14, 0)])), [(0, 0), (8, 0), (18, 1)])
    thrown(a, 1, 20, 0.38, (X, -1.50), (0, -0.80), low=0.16)
    b = hitter(n, 3.2, (0.0, 0.52), PI2, 0.42, 0.46, on=0.18)
    return fight([a, b], [UP(n, 21), STAYS(n)], [[(0, 0.5), (18, 0.24), (34, 0.08), (54, 0.01)], FIRM(n)], size=[1, 1.5], ground_mu=0.16)


# folded over a shoulder and carried two steps
@one("tkFront4", "Folded over a shoulder, carried off two steps and put down", hit=True)
def koFold():
    n = 64
    # (He goes the way he faces: back.)
    b = Man(n, [(0, -2.0), (4, -1.0), (18, -0.85), (25, -0.3), (30, 0), (n - 1, 0)], 0.0, PI2, (0.09, 0.44))
    b.steps([("p", -2, 3.5), ("n", 6, 11), ("p", 13.5, 19), ("n", 21, 70 + n), ("p", 26, 70 + n)], every=8, wide=0.10)
    b.trunk([(0, 0.44), (7, 0.47), (18, 0.48), (28, 0.36), (40, 0.44), (n - 1, 0.475)], [(0, 0.55), (7, 0.16), (18, 0.14), (27, 0.85), (40, 0.4), (n - 1, 0.12)], back=[(0, 0.18), (7, 0.02), (27, 0.3), (n - 1, 0.04)]).legs()
    for s, x in (("p", 1), ("n", -1)):
        b.arm(s, [(0, (x * 0.24, 0.74, 0.24)), (6, (x * 0.12, 0.72, 0.28)), (22, (x * 0.12, 0.70, 0.28)), (30, (x * 0.30, 0.66, 0.20)), (44, (x * 0.31, 0.57, 0.08))], [(0, (0, 0.2, 1)), (6, (-x * 0.7, 0.2, 0.7)), (30, (0, 0, 1)), (44, (x * 0.15, -0.5, 0.7))], [(0, (-x * 0.9, 0, 0.1)), (6, (-x * 0.5, 0, -0.8)), (30, (-x * 0.9, -0.3, 0))], [(0, (x * 0.85, -0.3, 0.2)), (30, (x, 0.1, -0.5))])
    b.look([(0, (0, 0.72, 4)), (26, (0, 0.2, 1.4))])
    a = into(carrier(n, 0.6), ("curl", [(0, 0), (1, 0), (7, 0.85), (20, 0.85), (27, 0)]))
    a = star(a, [(0, 0), (20, 0), (28, 1)])
    # up on to his shoulder, folded over it, and along with him; then off it on to his back in front of him
    w = k1([(0, 0), (1, 0), (8, 1), (n - 1, 1)], n)
    off = k1([(0, 0), (20, 0), (28, 1), (n - 1, 1)], n)
    a.P = a.P * (1 - w)[:, None] + (b.P + [-0.05, -0.06] + np.outer(off, [0.0, -0.22])) * w[:, None]
    a.h[:, 1] = (a.h[:, 1] * (1 - w) + 0.79 * w) * (1 - off) + 0.20 * off
    a.q[:, 0] = mul(axis(X, k1([(0, 0), (1, 0), (8, 1.0), (20, 1.0), (28, -1.50), (n - 1, -1.45)], n)), a.q[:, 0])
    return fight([a, b], [UP(n, 29), STAYS(n)], [[(0, 0.5), (28, 0.2), (42, 0.06), (56, 0.006)], FIRM(n)], size=[1, 1.6])


# spun like a top in the air
@one("tkSide3", "Spun like a top in the air", hit=True)
def koSpin():
    n = 62
    a = into(carrier(n, 1.6), ("curl", [(0, 0), (1, 0), (6, 0.35), (20, 0.35), (26, 0.1)]))
    a = star(a, [(0, 0), (22, 0), (32, 0.9)])
    thrown(a, 2, 25, 0.42, (Y, -4.4 * np.pi), (-0.62, 0.0))
    b = hitter(n, 3.1, (0.40, 0.10), -PI2 * 0.52, 0.34, 0.47, up=0.04, on=0.16)
    return fight([a, b], [UP(n, 26), STAYS(n)], [FALL, FIRM(n)], shoves=[(0, 25, 29, (-3, 0, -3), ["chest", "neck", "top", "armp", "armn"]), (0, 25, 29, (3, 0, 3), ["footp", "footn", "shinp", "shinn"])], size=[1, 1.4])


# a cartwheel over a low hit
@one("tkSide2", "Cartwheels right over a low hit", hit=True)
def koWheel():
    n = 62
    a = star(carrier(n, 1.6), [(0, 0), (1, 0), (7, 1)])
    # (His legs are taken to his right, so his head goes to his left, over the top of the man.)
    thrown(a, 1, 24, 0.42, (Z, -2.0 * np.pi * 0.93), (0.70, 0.05))
    b = into(tackler(n, 2.4, (0.40, 0.0), -PI2 * 0.46, 1.05, 0.25, "low"), ("low", [(0, 0), (2, 0), (6, 1)]), ("long", [(0, 0), (9, 0), (17, 0.8)]))
    b.P = np.array([0.40, 0.0]) + np.outer(np.minimum(np.arange(n) / 30 * 2.4, 0.16 + 0.30 * (1 - np.exp(-np.maximum(np.arange(n) / 30 - 0.067, 0) * 8))), [-1, 0.12])
    return fight([a, b], [UP(n, 25), OFF(4, 5)], [FALL, [(0, 0.4), (16, 0.16), (32, 0.04), (44, 0.006)]], shoves=[(0, 24, 29, (3, -1, -5), ["chest", "neck", "top", "armp", "armn"]), (0, 24, 29, (-2, 0, 4), ["footp", "footn", "shinp", "shinn"])], size=[1, 1.2])


# two of them, from both sides at once: up he goes like a cork
@one("tkGang1", "Hit from both sides at once: squeezed straight up, and all three down", hit=True)
def koPinch():
    n = 62
    a = star(into(carrier(n, 1.0), ("curl", [(0, 0), (2, 0), (7, 0.7), (14, 0)])), [(0, 0), (8, 0), (15, 1)])
    thrown(a, 3, 27, 0.68, (X, -1.50), (0, -0.25), low=0.17)
    b = star(into(tackler(n, 2.6, (0.40, 0.02), -PI2 * 0.5, 0.36, 0.46, wide=0.2), ("sit", [(0, 0), (5, 0), (12, 0.8)])), [(0, 0), (9, 0), (18, 1)], ball=False)
    c = star(into(tackler(n, 2.6, (-0.40, 0.02), PI2 * 0.5, 0.36, 0.46, wide=0.2), ("curl", [(0, 0), (6, 0), (13, 0.25)])), [(0, 0), (4, 0), (12, 1)], ball=False)
    return fight([a, b, c], [UP(n, 28), OFF(3, 2), OFF(3, 2)], [FALL, GROUNDED, GROUNDED],
                 shoves=[(1, 4, 8, (12, 4, 0), ["chest", "neck", "armp", "armn"]), (1, 4, 8, (14, 3, 0), None), (2, 4, 8, (-12, 4, 0), ["chest", "neck", "armp", "armn"]), (2, 4, 8, (-14, 3, 0), None)], size=[1, 1.2, 1.2])


# a receiver leveled as he comes down with it: turned flat in the air like a plank, hangs there, and drops
@one("tkSide3", "Leveled as he comes down with it: laid flat in the air, and dropped", hit=True)
def koCatch():
    n = 62
    a = into(carrier(n, 1.4), ("long", [(0, 0.3), (1, 0.3), (7, 0.6), (20, 0)]))
    a.h[:, 1] += k1([(0, 0.07), (2, 0.07), (8, 0), (n - 1, 0)], n)
    a = star(a, [(0, 0), (6, 0), (14, 1)])
    # (Legs swept on, head back: over on to his back, feet leading.)
    thrown(a, 2, 25, 0.46, (np.array([0.94, 0, 0.342]), -1.5), (-0.55, -0.45), low=0.17)
    b = hitter(n, 3.2, (0.30, 0.38), PI2 * 1.22, 0.42, 0.46, on=0.16)
    return fight([a, b], [UP(n, 26), STAYS(n)], [FALL, FIRM(n)], size=[1, 1.4])


# the passer never saw it coming (from his left): bent like a bow round it, up, and flat on his front
@one("sack1", "Blindside: bent like a bow round the hit, popped up in the air, and a belly flop", hit=True)
def koBlind():
    n = 62
    a = into(carrier(n, 0.2), ("long", [(0, 0), (2, 0), (9, 1)]))
    # (Head and feet stay behind while his ribs go: to his right.)
    a.lean("spine", Z, [(0, 0), (1, 0), (5, -0.45), (13, -0.25), (22, 0), (n - 1, 0)])
    a.lean("spine", X, [(0, 0), (8, 0), (15, -0.30), (26, 0), (n - 1, 0)])
    thrown(a, 1, 24, 0.52, (X, 1.50), (-0.60, 0.0), low=0.15)
    b = hitter(n, 3.3, (0.42, 0.10), -PI2 * 0.54, 0.42, 0.46, on=0.16)
    return fight([a, b], [UP(n, 25), STAYS(n)], [FALL, FIRM(n)], size=[1, 1.5])


# the other way round: a big runner flattens the tackler. (The runner's own half is a truck: he goes on running.)
@one("miss3", "Flattened by the runner: heels over head backward, and flat out", hit=True)
def koTruck():
    # (He has to be on his feet again 1.3 seconds after the hit if the play goes on: down by half a second.)
    n = 42
    b = star(into(tackler(n, 0.6, (0, 0), 0.0, 0.40, 0.45), ("curl", [(0, 0), (1, 0), (5, 1), (14, 0.6)])), [(0, 0), (14, 0), (23, 1)])
    thrown(b, 0, 21, 0.30, (X, -2 * np.pi * 0.96), (0, -0.80), snap=1.12)
    return fight([b], [[(0, 1), (18, 1), (22, 0), (n - 1, 0)]], [[(0, 0.5), (18, 0.2), (26, 0.05), (38, 0.006)]])


# ── after it ────────────────────────────────────────────────────────────────
BACK = dict(STAND, h=(0, 0.09, 0), t=(-1.45, 0, 0), b=(0.02, 0, 0), p=(0.23, 0.06, 0.44, 0, 0.4), n=(0.23, 0.06, 0.42, 0, 0.4), l=(0.44, 0.84, 0.02), r=(0.44, 0.84, 0.02), eye=(0, 3, 0.4))
PROP = ((0.27, 0.05, -0.15), (0.3, 0, -0.9), (0, -1, 0), (0.7, 0.5, -0.5))


@one("upBack", "Lies there a beat with his arms out, sits up, shakes his head, and gets up")
def koUpSlow():
    return act(80, [(0, BACK), (6, dict(e="io", b=(0.08, 0.04, 0.10), l=(0.41, 0.76, 0.05), r=(0.44, 0.88, 0.03), p=(0.23, 0.10, 0.42, 0, 0.4))), (12, dict(e="io", b=(0.05, -0.04, -0.08), l=(0.34, 0.62, 0.05), r=(0.34, 0.62, 0.05), p=(0.21, 0.05, 0.42, 0, 0.35), n=(0.23, 0.09, 0.40, 0, 0.4))),
                    (24, dict(e="io", h=(0, 0.115, 0.02), t=(-0.40, 0.05, 0.05), b=(0.34, 0, 0), l=(0.33, 0.62, 0.05), r=(0.33, 0.62, 0.05), p=(0.20, ANK, 0.38, 0, 0.35), n=(0.20, ANK, 0.38, 0, 0.35), eye=(0, 0.6, 3), L=(*PROP, 17, 36), R=(*PROP, 17, 39))),
                    (29, dict(e="io", h=(0.015, 0.115, 0.02), t=(-0.36, 0.09, 0.20), b=(0.38, 0.05, 0.16), eye=(1.6, 0.6, 2.4))), (34, dict(e="io", h=(-0.015, 0.115, 0.02), t=(-0.42, -0.09, -0.20), b=(0.32, -0.05, -0.16), eye=(-1.6, 0.6, 2.4))), (39, dict(e="io", h=(0.01, 0.118, 0.03), t=(-0.34, 0.06, 0.12), b=(0.38, 0.03, 0.1), eye=(1.2, 0.6, 2.6), p=(0.20, ANK, 0.35, 0, 0.35))), (44, dict(e="io", h=(0, 0.13, 0.05), t=(-0.20, 0, 0), b=(0.36, 0, 0), eye=(0, 0.6, 3), n=(0.20, ANK, 0.32, 0, 0.35))),
                    (55, dict(e="io", h=(0, 0.27, 0.20), t=(0.66, 0, 0), b=(0.18, 0, 0), l=(0.33, 0.70, 0.24), r=(0.33, 0.70, 0.24))), (68, dict(e="io", h=(0, 0.45, 0.30), t=(0.24, 0, 0), b=(0.04, 0, 0), l=(0.33, 0.62, 0.12), r=(0.33, 0.62, 0.12), eye=(0, 0.95, 4))),
                    (79, dict(STAND, e="io", h=(0, 0.462, 0.32), p=(0.20, ANK, 0.36, 0, 0.35), n=(0.20, ANK, 0.33, 0, 0.35)))], tight=0.9).out()


@one("upBack", "Pops straight up, shakes it off, and he is fine")
def koUpPop():
    return act(58, [(0, BACK), (9, dict(e="io", h=(0, 0.12, -0.02), t=(-1.15, 0, 0), b=(0.42, 0, 0), l=(0.36, 0.66, 0.12), r=(0.36, 0.66, 0.12), p=(0.18, 0.24, 0.34, 0, 0.3), n=(0.18, 0.24, 0.32, 0, 0.3), eye=(0, 0.8, 2))),
                    (19, dict(e="io", h=(0, 0.31, 0.20), t=(0.50, 0, 0), b=(0.20, 0, 0), l=(0.36, 0.74, 0.22), r=(0.36, 0.74, 0.22), p=(0.23, ANK, 0.30, 0, 0.4), n=(0.23, ANK, 0.26, 0, 0.4), eye=(0, 0.6, 3))),
                    (28, dict(e="snap", h=(0, 0.475, 0.27), t=(-0.03, 0, 0), b=(-0.08, 0, 0), l=(0.40, 0.70, 0.04), r=(0.40, 0.70, 0.04), eye=(0, 1.0, 4))),
                    (33, dict(e="io", h=(0.03, 0.445, 0.27), t=(0.12, 0.06, 0.28), b=(0.06, 0.04, 0.16), l=(0.38, 0.64, 0.12), r=(0.38, 0.66, -0.02), eye=(2.2, 0.8, 2.4))), (38, dict(e="io", h=(-0.03, 0.455, 0.27), t=(0.10, -0.06, -0.28), b=(0.06, -0.04, -0.16), l=(0.38, 0.66, -0.02), r=(0.38, 0.64, 0.12), eye=(-2.2, 0.8, 2.4))), (43, dict(e="io", h=(0.02, 0.45, 0.27), t=(0.12, 0.04, 0.20), b=(0.05, 0.02, 0.1), l=(0.36, 0.62, 0.12), r=(0.36, 0.62, 0.02), eye=(1.6, 0.9, 3))),
                    (57, dict(STAND, e="io", h=(0, 0.468, 0.27), p=(0.23, ANK, 0.30, 0, 0.4), n=(0.23, ANK, 0.26, 0, 0.4)))], tight=1.0).out()


UPRIGHT = dict(STAND, h=(0, 0.468, 0), p=(0.20, ANK, 0.05, 0, 0.4), n=(0.20, ANK, -0.02, 0, 0.4))


@one("clFlex", "The hitter: a quick flex, low and wide")
def koFlex():
    f = dict(lf=(-0.2, 0.85, 0.35), lp=(-0.75, -0.1, -0.6), le=(0.8, -0.1, 0.5), rf=(-0.2, 0.85, 0.35), rp=(-0.75, -0.1, -0.6), re=(0.8, -0.1, 0.5))
    f = {k: v for k, v in f.items() if k in DEF}
    return act(46, [(0, UPRIGHT), (6, dict(e="io", h=(0, 0.44, 0), t=(0.30, 0, 0), b=(0.16, 0, 0), l=(0.30, 0.58, 0.20), r=(0.30, 0.58, 0.20), p=(0.25, ANK, 0.06, 0, 0.5), eye=(0, 0.5, 3))),
                    (13, dict(f, e="hit", h=(0, 0.42, 0.01), t=(0.16, 0, 0), b=(0.10, 0, 0), l=(0.38, 0.90, 0.12), r=(0.38, 0.90, 0.12), n=(0.25, ANK, -0.02, 0, 0.5), eye=(0, 0.8, 4))), (22, dict(e="io", h=(0, 0.405, 0.01), t=(0.20, 0.03, 0.06), l=(0.36, 0.88, 0.13), r=(0.36, 0.88, 0.13))), (30, dict(e="io", h=(0, 0.415, 0.01), t=(0.17, -0.03, -0.06))),
                    (45, dict(UPRIGHT, e="io"))]).out()


@one("gsLeg", "The hitter: stands over him and looks down")
def koStare():
    # hands on his hips' level, chest out; leans in over him, nods at him twice, and straightens up
    return act(50, [(0, UPRIGHT), (8, dict(e="hit", h=(0, 0.475, 0.0), t=(-0.04, 0, 0.12), b=(-0.10, 0, 0.05), l=(0.38, 0.66, -0.02), r=(0.38, 0.66, -0.02), p=(0.24, ANK, 0.12, 0, 0.35), eye=(0, 0.3, 1.2))), (17, dict(e="io", h=(0.02, 0.43, 0.05), t=(0.38, 0.05, 0.05), b=(0.14, 0, 0), l=(0.40, 0.74, 0.06), r=(0.36, 0.60, -0.06), eye=(0, 0.0, 0.8))),
                    (23, dict(e="io", h=(0.0, 0.455, 0.04), t=(0.24, 0, -0.06), b=(0.04, 0, 0), l=(0.38, 0.66, 0.0), r=(0.38, 0.66, 0.0), eye=(0, 0.25, 0.9))), (29, dict(e="io", h=(-0.02, 0.43, 0.05), t=(0.36, -0.05, -0.10), b=(0.14, 0, 0), l=(0.36, 0.60, -0.06), r=(0.40, 0.74, 0.06), eye=(0, 0.0, 0.8))),
                    (38, dict(e="io", h=(0, 0.47, 0.02), t=(0.02, 0, -0.2), b=(-0.06, 0, -0.1), l=(0.36, 0.60, 0.0), r=(0.36, 0.60, 0.0), eye=(0.8, 0.9, 3))), (49, dict(UPRIGHT, e="io"))]).out()
