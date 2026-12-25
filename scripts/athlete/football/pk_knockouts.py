"""Pack nfl-knockouts: hits way bigger than life. A man is leveled the way a cartoon is: high, round and flat, and then he is fine. The
runner is the first man, the hitter the second (and third). He keeps the ball tucked. What is thrown is drawn (how high, how many
times round); how he lands is worked out by phys.py. Played only for a big hit (Stage: bigHit), as pictures of a play that is over."""
from amoves import GRASS, STAND, low_
from act import *
from atackle import PI2, carrier, fight, into, tackler
from tackle import OFF

MOVES = {}
# (No beat in which the contact hangs, as atackle.py's hits have: the game holds the picture there itself. From the hit he is off his feet
# in a tenth of a second and on the grass in half of one. The next call is up a second and a half later, and he has to get up in that.)
N = 32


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


def thrown(m, on, off, high, turn=None, go=(0, 0), low=None, snap=1.35, done=1.0):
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
        g = np.clip(u / done, 0, 1)
        w = 1 - (1 - g) ** snap if snap > 1 else g - 0.08 * np.sin(2 * np.pi * g)
        m.q[:, 0] = mul(axis(np.array(ax, float), a * w), m.q[:, 0])
    return m


def hitter(n, v, where, yaw, how="shove", bow=0.45, high=0.45, on=0.07):
    """Comes in as a tackler does, sends him off and stops there: on his feet, nobody in his arms. `on` = how far he still goes after the
    hit. how = each has a way of his own: shove (both arms), slam (over him, arms down after him), chest (runs through him with his chest,
    arms back), sweep (one arm across him), charge (a shoulder, and stays low and side on)."""
    m = Man(n, 0.0, 0.0, yaw, where)
    i = np.arange(n)
    far = np.where(i <= 2, i / 30 * v, 2 / 30 * v + on * (1 - np.exp(-np.maximum(i - 2, 0) / 30 * v / on)))
    m.P = np.array(where, float) + np.outer(far, [np.sin(yaw), np.cos(yaw)])
    m.v = np.gradient(m.P, axis=0) * 30
    m.sp = np.hypot(*m.v.T)
    m.steps([("p", -2, 4), ("n", 6, 70 + n), ("p", 10, 70 + n)], every=7, wide=0.12 if how in ("chest", "slam") else 0.10)
    T = dict(shove=dict(h=[(0, high), (3, high + 0.02), (10, 0.45), (22, 0.475)], w=[(0, bow), (3, bow + 0.10), (9, 0.30), (20, 0.06)], b=[(0, 0.2), (3, 0.05), (10, 0.12), (22, 0.0)], t=0.0),
             slam=dict(h=[(0, high), (3, high + 0.03), (12, 0.37), (20, 0.40), (30, 0.45)], w=[(0, bow), (3, bow - 0.10), (12, 0.86), (19, 0.70), (30, 0.30)], b=[(0, 0.2), (3, -0.05), (12, 0.30), (30, 0.12)], t=0.0),
             chest=dict(h=[(0, high), (4, 0.49), (12, 0.475), (24, 0.47)], w=[(0, bow), (4, 0.02), (12, -0.10), (24, -0.04)], b=[(0, 0.1), (4, -0.20), (14, -0.16), (24, -0.08)], t=0.0),
             sweep=dict(h=[(0, high), (4, 0.44), (12, 0.42), (24, 0.46)], w=[(0, bow), (5, 0.42), (14, 0.34), (26, 0.12)], b=[(0, 0.2), (26, 0.04)], t=[(0, -0.45), (5, 0.65), (12, 0.80), (24, 0.35)]),
             charge=dict(h=[(0, high), (4, 0.42), (14, 0.40), (26, 0.43)], w=[(0, bow), (4, 0.58), (14, 0.50), (26, 0.34)], b=[(0, 0.2), (26, 0.12)], t=[(0, 0.35), (4, 0.75), (14, 0.65), (26, 0.45)]))[how]
    m.trunk(T["h"], T["w"], turn=T["t"], back=T["b"], swing=0.4).legs()
    for s, x in (("p", 1), ("n", -1)):
        A = dict(shove=[(0, (x * 0.18, 0.74, 0.24)), (3, (x * 0.15, 0.82, 0.37)), (6, (x * 0.20, 0.82, 0.34)), (13, (x * 0.36, 0.66, 0.14)), (22, (x * 0.33, 0.58, 0.05))],
                 slam=[(0, (x * 0.18, 0.78, 0.26)), (3, (x * 0.18, 0.90, 0.34)), (10, (x * 0.20, 0.66, 0.36)), (18, (x * 0.27, 0.60, 0.26)), (28, (x * 0.31, 0.58, 0.14))],
                 chest=[(0, (x * 0.24, 0.70, 0.16)), (4, (x * 0.40, 0.70, -0.08)), (12, (x * 0.45, 0.72, -0.04)), (24, (x * 0.42, 0.66, 0.02))],
                 sweep=[(0, (0.40, 0.78, 0.10)), (4, (0.12, 0.80, 0.38)), (9, (-0.12, 0.74, 0.32)), (24, (0.22, 0.62, 0.22))] if x < 0 else [(0, (0.26, 0.66, 0.12)), (6, (0.36, 0.62, -0.10)), (24, (0.34, 0.60, 0.04))],
                 charge=[(0, (x * 0.16, 0.70, 0.22)), (5, (x * 0.18, 0.66, 0.24)), (14, (x * 0.32, 0.62, 0.20)), (26, (x * 0.33, 0.60, 0.16))])[how]
        if how == "sweep" and x < 0:
            A = [(f, (-a[0], a[1], a[2])) for f, a in A]
        m.arm(s, A, [(0, (0, 0.4, 0.9)), (3, (x * 0.2, 0.9, 0.4)), (14, (x * 0.2, -0.5, 0.7))] if how == "shove" else [(0, (x * 0.2, 0.3, 0.9)), (12, (x * 0.3, -0.4, 0.8))],
              [(0, (-x * 0.6, 0, 0.6)), (3, (-x * 0.1, -0.2, 1)), (14, (-x * 0.9, -0.3, 0))] if how == "shove" else [(0, (-x * 0.7, -0.2, 0.4)), (12, (-x * 0.9, -0.3, 0))], [(0, (x * 0.85, -0.4, 0.1)), (14, (x, 0.1, -0.5))])
    return m.look([(0, (0, 0.8, 4)), (9, (0, 0.6, 3)), (17, (0, 0.2, 1.6))])


FALL = [(0, 0.5), (12, 0.25), (20, 0.08), (28, 0.02)]
UP = lambda n, at: [(0, 1), (at - 3, 1), (at, 0), (n - 1, 0)]
STAYS = lambda n: [(0, 1), (n - 1, 1)]
FIRM = lambda n: [(0, 0.5), (n - 1, 0.5)]
# (How far: the game puts the ball where he was hit, so he lands within two yards of it, 0.68 of a height, but uses most of them.)


def snapped(a, by=0.45, off=0.05):
    """How he is caught: his head and shoulders already going, his feet leaving the grass. The picture people see longest."""
    a.h[:, 1] += k1([(0, off), (4, 0), (a.n - 1, 0)], a.n)
    a.q[:, 0] = mul(axis(X, k1([(0, -by), (5, 0), (a.n - 1, 0)], a.n)), a.q[:, 0])
    return a


# up like a plank, flat in the air at once, and slammed down on his back
@one("tkFront2", "Leveled: laid out flat in the air, and slammed down on his back", hit=True)
def koFlat():
    n = N
    a = star(snapped(into(carrier(n, 0.6), ("sit", [(0, 0.35), (4, 0.7), (9, 0)]))), [(0, 0), (3, 0), (10, 1)])
    thrown(a, 0, 14, 0.50, (X, -1.52), (0, -1.02), low=0.15, snap=2.4)
    b = hitter(n, 3.0, (0.0, 0.50), PI2, "slam", 0.48, 0.44)
    return fight([a, b], [UP(n, 15), STAYS(n)], [FALL, FIRM(n)], size=[1, 1.4])


# blown backward, folded round the hit, arms and legs left behind; lands sitting back and slides
@one("tkFront2", "Blown backward: arms and legs trailing, and slides away on his back", hit=True)
def koBlast():
    n = N + 4
    a = snapped(into(carrier(n, 0.6), ("sit", [(0, 0.5), (3, 1), (11, 0.9), (18, 0)])), by=0.25)
    # (Both hands out in front of him, after what he has just been hit away from.)
    a.arm("p", [(0, (0.16, 0.80, 0.36))], [(0, (0.1, 0.5, 0.9))], [(0, (-0.5, -0.8, 0.3))], [(0, (0.7, -0.4, -0.3))], [(0, 0.5), (3, 1), (10, 1), (15, 0), (n - 1, 0)])
    a = star(a, [(0, 0), (11, 0), (20, 1)])
    thrown(a, 0, 13, 0.30, (X, -1.25), (0, -1.28), low=0.15, snap=1.3)
    b = hitter(n, 3.3, (0.0, 0.52), PI2, "chest", 0.42, 0.46)
    return fight([a, b], [UP(n, 14), STAYS(n)], [[(0, 0.5), (13, 0.2), (24, 0.06), (32, 0.01)], FIRM(n)], shoves=[(0, 13, 17, (0, 0, -5), None)], size=[1, 1.5], ground_mu=0.22)


# folded over a shoulder, two quick steps, and thrown off it
@one("tkFront4", "Folded over a shoulder, carried off two steps and thrown down", hit=True)
def koFold():
    n = 40
    b = Man(n, [(0, -2.0), (3, -1.2), (13, -1.0), (17, -0.2), (20, 0), (n - 1, 0)], 0.0, PI2, (0.09, 0.44))
    b.steps([("p", -2, 2.5), ("n", 4, 8), ("p", 9.5, 14), ("n", 15.5, 70 + n), ("p", 19, 70 + n)], every=6, wide=0.10)
    b.trunk([(0, 0.44), (5, 0.47), (12, 0.48), (17, 0.40), (26, 0.46), (n - 1, 0.475)], [(0, 0.55), (5, 0.12), (12, 0.08), (17, 0.62), (26, 0.2), (n - 1, 0.06)], back=[(0, 0.18), (5, 0.0), (17, 0.25), (n - 1, 0.0)]).legs()
    for s, x in (("p", 1), ("n", -1)):
        b.arm(s, [(0, (x * 0.24, 0.74, 0.24)), (4, (x * 0.12, 0.74, 0.28)), (12, (x * 0.12, 0.76, 0.28)), (17, (x * 0.18, 0.80, 0.37)), (26, (x * 0.34, 0.64, 0.12)), (34, (x * 0.33, 0.58, 0.05))], [(0, (0, 0.2, 1)), (4, (-x * 0.7, 0.2, 0.7)), (17, (0, 0.5, 0.9)), (28, (x * 0.2, -0.5, 0.7))], [(0, (-x * 0.9, 0, 0.1)), (4, (-x * 0.5, 0, -0.8)), (17, (-x * 0.2, -0.2, 1)), (28, (-x * 0.9, -0.3, 0))], [(0, (x * 0.85, -0.3, 0.2)), (22, (x, 0.1, -0.5))])
    b.look([(0, (0, 0.72, 4)), (18, (0, 0.2, 1.6))])
    a = into(carrier(n, 0.4), ("curl", [(0, 0.2), (5, 0.85), (12, 0.85), (17, 0)]))
    a = star(a, [(0, 0), (12, 0), (19, 1)])
    # up on to his shoulder, folded over it, and along with him; then off it, on to his back well in front of him
    w = k1([(0, 0), (6, 1), (n - 1, 1)], n)
    off = k1([(0, 0), (12, 0), (21, 1), (n - 1, 1)], n)
    a.P = a.P * (1 - w)[:, None] + (b.P + [-0.05, -0.06] + np.outer(off, [0.0, -0.52])) * w[:, None]
    a.h[:, 1] = (a.h[:, 1] * (1 - w) + 0.79 * w) * (1 - off) + 0.15 * off + 0.10 * np.sin(np.pi * off)
    a.q[:, 0] = mul(axis(X, k1([(0, 0), (6, 1.0), (12, 1.0), (21, -1.50), (n - 1, -1.50)], n)), a.q[:, 0])
    return fight([a, b], [UP(n, 22), STAYS(n)], [[(0, 0.5), (21, 0.2), (30, 0.05), (36, 0.01)], FIRM(n)], size=[1, 1.6])


# spun like a top in the air: twice round before he is down
@one("tkSide3", "Spun like a top in the air", hit=True)
def koSpin():
    n = N + 4
    a = into(carrier(n, 0.6), ("curl", [(0, 0.2), (3, 0.5), (14, 0.5), (18, 0)]))
    a = star(a, [(0, 0), (13, 0), (21, 0.9)])
    # (A little off straight, as a top is that has been knocked.)
    a.q[:, 0] = mul(axis(Z, k1([(0, 0.10), (4, 0.20), (13, 0.14), (18, 0), (n - 1, 0)], n)), a.q[:, 0])
    thrown(a, 0, 17, 0.50, (Y, -3.1 * np.pi), (-1.02, -0.05), snap=1.1)
    b = hitter(n, 3.1, (0.44, 0.04), -PI2 * 0.52, "sweep", 0.38, 0.46)
    return fight([a, b], [UP(n, 18), STAYS(n)], [FALL, FIRM(n)], shoves=[(0, 17, 21, (-4, -6, -5), ["chest", "neck", "top", "armp", "armn"]), (0, 17, 21, (4, 0, 5), ["footp", "footn", "shinp", "shinn"])], size=[1, 1.4])


# a cartwheel over a low hit
@one("tkSide2", "Cartwheels right over a low hit", hit=True)
def koWheel():
    n = N + 4
    a = star(carrier(n, 0.8), [(0, 0.1), (8, 0.8), (18, 1)], wide=0.38)
    # (His legs are taken to his right, so his head goes to his left, over the top of the man.)
    thrown(a, 0, 19, 0.58, (Z, -2.0 * np.pi * 0.93), (0.96, 0.0), snap=1.0)
    b = into(tackler(n, 2.4, (0.40, 0.0), -PI2 * 0.46, 1.05, 0.25, "low"), ("low", [(0, 0), (2, 0), (6, 1)]), ("long", [(0, 0), (6, 0), (12, 1)]))
    b.P = np.array([0.40, 0.0]) + np.outer(np.minimum(np.arange(n) / 30 * 2.4, 0.16 + 0.34 * (1 - np.exp(-np.maximum(np.arange(n) / 30 - 0.067, 0) * 7))), [-1, 0.12])
    b.h[:, 1] = np.interp(np.arange(n), [0, 4, 11, n - 1], [b.h[0, 1], b.h[4, 1], 0.12, 0.12])
    return fight([a, b], [UP(n, 20), [(0, 1), (6, 1), (11, 0), (n - 1, 0)]], [FALL, [(0, 0.4), (12, 0.14), (22, 0.04), (30, 0.01)]], shoves=[(0, 19, 23, (4, -4, -6), ["chest", "neck", "top", "armp", "armn"]), (0, 19, 23, (-3, 0, 5), ["footp", "footn", "shinp", "shinn"])], size=[1, 1.2])


# two of them, from both sides at once: up he goes like a cork, and they bounce off each other
@one("tkGang1", "Hit from both sides at once: squeezed straight up, and all three down", hit=True)
def koPinch():
    n = N + 6
    a = star(into(carrier(n, 0.4), ("curl", [(0, 0.3), (4, 0.7), (9, 0)])), [(0, 0), (4, 0), (10, 1)])
    a.h[:, 1] += k1([(0, 0.05), (4, 0), (n - 1, 0)], n)
    thrown(a, 0, 18, 0.72, (X, -1.50), (0, -0.45), low=0.15, snap=1.2)
    b = star(into(tackler(n, 2.4, (0.40, 0.02), -PI2 * 0.5, 0.36, 0.46, wide=0.2), ("curl", [(0, 0), (4, 0), (9, 0.25)])), [(0, 0), (2, 0), (9, 1)], ball=False)
    c = star(into(tackler(n, 2.4, (-0.40, 0.02), PI2 * 0.5, 0.36, 0.46, wide=0.2), ("curl", [(0, 0), (4, 0), (9, 0.25)])), [(0, 0), (2, 0), (9, 1)], ball=False)
    down = [(0, 0.4), (10, 0.18), (22, 0.05), (32, 0.01)]
    return fight([a, b, c], [UP(n, 19), OFF(1, 2), OFF(1, 2)], [FALL, down, down],
                 shoves=[(1, 2, 6, (18, 4, 0), ["chest", "neck", "armp", "armn"]), (1, 2, 6, (30, 4, 0), None), (2, 2, 6, (-18, 4, 0), ["chest", "neck", "armp", "armn"]), (2, 2, 6, (-30, 4, 0), None)], size=[1, 1.2, 1.2])


# a receiver leveled as he comes down with it: his legs swept on past his head, flat in the air like a plank, and dropped
@one("tkSide3", "Leveled as he comes down with it: laid flat in the air, and dropped", hit=True)
def koCatch():
    n = N + 2
    a = into(carrier(n, 0.8), ("long", [(0, 0.4), (4, 0.7), (11, 0)]))
    a.h[:, 1] += k1([(0, 0.10), (6, 0), (n - 1, 0)], n)
    a = star(a, [(0, 0), (3, 0), (10, 1)])
    a.q[:, 0] = mul(axis(np.array([0.94, 0, 0.342]), k1([(0, -0.35), (6, 0), (n - 1, 0)], n)), a.q[:, 0])
    thrown(a, 0, 15, 0.46, (np.array([0.94, 0, 0.342]), -1.5), (-1.0, -0.82), low=0.15, snap=1.9)
    b = hitter(n, 3.2, (0.31, 0.39), PI2 * 1.22, "shove", 0.42, 0.46)
    return fight([a, b], [UP(n, 16), STAYS(n)], [FALL, FIRM(n)], size=[1, 1.4])


# the passer never saw it coming (from his left): bent like a bow round it, up, and flat on his front
@one("sack1", "Blindside: bent like a bow round the hit, launched, and a belly flop", hit=True)
def koBlind():
    n = N + 2
    a = into(carrier(n, 0.2), ("long", [(0, 0.3), (6, 1)]))
    # (Head and feet stay behind while his ribs go: to his right.)
    a.lean("spine", Z, [(0, -0.35), (3, -0.50), (9, -0.25), (14, 0), (n - 1, 0)])
    a.lean("spine", X, [(0, 0), (4, 0), (9, -0.35), (16, 0), (n - 1, 0)])
    a.h[:, 1] += k1([(0, 0.05), (4, 0), (n - 1, 0)], n)
    thrown(a, 0, 15, 0.44, (X, 1.50), (-1.30, 0.0), low=0.14, snap=1.3)
    b = hitter(n, 3.3, (0.44, 0.08), -PI2 * 0.54, "charge", 0.42, 0.46)
    return fight([a, b], [UP(n, 16), STAYS(n)], [FALL, FIRM(n)], size=[1, 1.5])


# the other way round: a big runner flattens the tackler. (The runner's own half is a truck: he goes on running.)
@one("miss3", "Flattened by the runner: a whole flip backward, and flat on his back out of it", hit=True)
def koTruck():
    # (He has to be on his feet again 1.3 seconds after the hit if the play goes on.)
    n = 32
    b = star(into(tackler(n, 0.6, (0, 0), 0.0, 0.40, 0.45), ("curl", [(0, 0), (6, 1), (11, 0.8), (16, 0)])), [(0, 0), (11, 0), (18, 1)], ball=False)
    thrown(b, 0, 19, 0.62, (X, -2 * np.pi - 1.5), (0, -1.0), low=0.15, snap=1.0, done=0.80)
    return fight([b], [UP(n, 20)], [FALL])


# ── after it ────────────────────────────────────────────────────────────────
BACK = dict(STAND, h=(0, 0.09, 0), t=(-1.45, 0, 0), b=(0.02, 0, 0), p=(0.23, 0.06, 0.44, 0, 0.4), n=(0.23, 0.06, 0.42, 0, 0.4), l=(0.44, 0.84, 0.02), r=(0.44, 0.84, 0.02), eye=(0, 3, 0.4))
PROP = ((0.26, 0.05, -0.11), (0.3, 0, -0.9), (0, -1, 0), (0.7, 0.5, -0.5))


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
