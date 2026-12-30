"""Hard hits and chase-downs, drawn (Cory asked for these by name). Left to the physics from the first frame, as tackle.py has them, a
big hit was a hug: both men stood there and sank. So what the hit does to a man is drawn here (off his feet, how far, which way over),
and phys.py only has him from the moment he lands. The runner is the first man, the tackler the second; L = he comes from the runner's
left. No beat in which the contact hangs: the game holds the picture there itself. pk_tackles.py and acore.py take them from here."""
from acore import apart, reach
from atackle import PI2, fight, into, tackler
from tackle import OFF
from phys import *

PIN = lambda n, at, e=1: [(0, 1), (at, 1), (at + e, 0), (n - 1, 0)]
DOWN = [(0, 0.5), (12, 0.2), (22, 0.07), (34, 0.02), (42, 0.006)]


def runner(n, v, bow=((0, 0.2),), high=0.52, side=0.0):
    """On the run with the ball, at a speed that may change."""
    m = Man(n, v, side)
    m.steps([("n", -3, 3)], every=9)
    m.trunk(high, list(bow), back=0.14).legs().tuck().pump()
    return m.look()


def flung(m, on, off, high, turn, go, low=0.16, snap=1.5):
    """Off the grass from frame `on` to `off`, `high` heights up at the most, turned about an axis through his hips (axis, radians), and
    going `go` (left, forward) heights a second meanwhile. Fast off the hit, easing toward the landing."""
    i = np.arange(m.n)
    u = np.clip((i - on) / (off - on), 0, 1)
    m.h[:, 1] = m.h[:, 1] * (1 - u) + low * u + 4 * high * u * (1 - u)
    t = np.clip(i - on, 0, off - on) / 30.0
    m.P = m.P[np.minimum(i, on)] + np.outer(t, go)
    m.v = np.gradient(m.P, axis=0) * 30
    m.q[:, 0] = mul(axis(norm(np.array(turn[0], float)), turn[1] * (1 - (1 - u) ** snap)), m.q[:, 0])
    return m


def limbs(m, kind, keys):
    """Into one of tackle.py's shapes, but which way he is over stays as drawn."""
    q0 = m.q[:, 0].copy()
    m = into(m, (kind, keys))
    m.q[:, 0] = q0
    return m


def comer(n, v, where, yaw, high, bow, turn=0.0, tip=0.0, arms="wrap", shape="wrap", at=(3, 9), wide=0.22, up=0.0):
    """Comes in and goes on: speed, height and how far over he is are keys. Feet under him up to at[0], trailing by at[1]."""
    m = tackler(n, 0.0, where, yaw, bow[0][1], high[0][1], arms, wide=wide, up=up)
    s = np.concatenate([[0], np.cumsum(k1(v, n)[:-1] + np.diff(k1(v, n)) / 2) / 30])
    m = Man(n, 0.0, 0.0, yaw, where)
    m.P = np.array(where, float) + np.outer(s, [np.sin(yaw), np.cos(yaw)])
    m.v = np.gradient(m.P, axis=0) * 30
    m.sp = np.hypot(*m.v.T)
    m.steps([("p", -2, 3.5)], every=8)
    m.trunk(high, bow, tip=tip, turn=turn, back=0.18, swing=0.6, lean=0.0).legs()
    lo = {"wrap": 0.74, "waist": 0.70, "low": 0.74}[arms] + up
    for s_, x in (("p", 1), ("n", -1)):
        m.arm(s_, [(0, (x * wide, lo, 0.22)), (3, (x * 0.20, lo, 0.27)), (6, (x * 0.09, lo, 0.26))], [(0, (0, 0.2, 1)), (6, (-x * 0.75, 0.05, 0.65))], [(0, (-x * 0.95, 0, 0.1)), (6, (-x * 0.6, 0, -0.75))], [(0, (x * 0.8, -0.45, -0.1))])
    m.look([(0, (0, 0.72, 4))])
    return limbs(m, shape, [(0, 0), (at[0], 0), (at[1], 1), (n - 1, 1)])


def tkFront2():
    """The big one, square: straight off his feet, laid back in the air, and driven into the grass with the man on top of him."""
    n = 46
    a = limbs(runner(n, 1.0), "sit", [(0, 0.25), (4, 0.7), (12, 0.25), (n - 1, 0.1)])
    flung(a, 0, 12, 0.17, (X, -1.48), (0, -1.75), snap=1.6)
    # (Over him, chest to chest: any lower and the runner comes down on his head and bounces off it.)
    b = comer(n, [(0, 3.0), (3, 2.4), (12, 2.0), (17, 0.7), (22, 0)], (-0.03, 0.50), PI2, [(0, 0.44), (4, 0.51), (10, 0.47), (16, 0.35)], [(0, 0.50), (4, 0.34), (10, 0.80), (16, 1.42)], at=(5, 13), up=0.05)
    a, b = fight([a, b], [PIN(n, 14, 3), PIN(n, 15, 2)], [DOWN, DOWN], size=[1, 1.35])
    return [apart(a, 0.20, [(0, 0), (3, 0), (10, 1)]), b]


def tkSide3():
    """A shoulder right through him from the side: knocked flat out sideways, and he slides."""
    n = 46
    a = limbs(runner(n, 1.4), "curl", [(0, 0.1), (5, 0.6), (12, 0.3), (n - 1, 0.4)])
    flung(a, 0, 13, 0.19, ((-0.45, 0, 0.9), 1.45), (-1.70, 0.35), snap=1.5)
    b = comer(n, [(0, 3.3), (3, 1.7), (10, 1.0), (18, 0.4), (24, 0)], (0.45, 0.02), -PI2 * 0.5, [(0, 0.45), (5, 0.43), (16, 0.20)], [(0, 0.45), (5, 0.62), (16, 1.35)], turn=[(0, 0.2), (4, 0.6), (16, 0.3)], shape="long", at=(5, 13))
    a, b = fight([a, b], [PIN(n, 14), PIN(n, 13, 2)], [DOWN, DOWN], size=[1, 1.35], ground_mu=0.5)
    return [apart(a, 0.25, [(0, 0), (8, 0), (18, 1)]), b]


def tkHitSide():
    """Picked up from the side on the run, carried three steps on a shoulder, and put down hard."""
    n = 54
    b = comer(n, [(0, 2.4), (3, 1.3), (14, 1.2), (20, 0.8), (27, 0)], (0.36, 0.0), -PI2 * 0.5, [(0, 0.42), (4, 0.45), (13, 0.47), (23, 0.28)], [(0, 0.62), (5, 0.34), (13, 0.30), (23, 1.30)], at=(15, 23))
    a = limbs(runner(n, 1.6), "curl", [(0, 0), (5, 0.8), (14, 0.7), (21, 0.3), (n - 1, 0.4)])
    i = np.arange(n)
    on, off = k1([(0, 0), (6, 1), (n - 1, 1)], n), k1([(0, 0), (14, 0), (22, 1), (n - 1, 1)], n)
    # (Hips on the man's shoulder, head on ahead of him; then off it, down on his back in front of him.)
    a.P = a.P * (1 - on)[:, None] + (b.P + [-0.30, 0.05] + np.outer(off, [-0.18, 0])) * on[:, None]
    a.h[:, 1] = (a.h[:, 1] * (1 - on) + 0.80 * on) * (1 - off**1.6) + 0.16 * off**1.6
    a.q[:, 0] = mul(axis(norm(np.array([-0.3, 0, 0.95])), k1([(0, 0), (6, 0.75), (13, 0.85), (22, 1.50), (n - 1, 1.50)], n)), a.q[:, 0])
    # (Both as broad as they are drawn: he lies on the shoulder, not in it.)
    b, a = fight(roomy([b, a], [1.3, 1.2]), [PIN(n, 21, 2), PIN(n, 22)], [[(0, 0.5), (22, 0.2), (32, 0.06), (44, 0.006)]] * 2, size=[1.4, 1], girth=[1.3, 1.2])
    return [apart(a, 0.40, [(0, 0), (22, 0), (36, 1)]), apart(b, 0.20, [(0, 0), (26, 0), (38, 1)])]


def tkBack1():
    """Run down from behind: he runs on with the man hanging on to him, two strides, then his legs go and he is down full length."""
    n = 54
    a = limbs(runner(n, [(0, 2.4), (5, 1.4), (13, 0.9), (22, 0.2), (28, 0), (n - 1, 0)], [(0, 0.2), (7, 0.38), (13, 0.75), (n - 1, 0.9)], [(0, 0.52), (8, 0.49), (14, 0.42)]), "long", [(0, 0), (10, 0), (18, 1), (n - 1, 1)])
    b = comer(n, [(0, 2.8), (5, 1.4), (13, 0.9), (22, 0.2), (28, 0), (n - 1, 0)], (0.05, -0.46), 0.0, [(0, 0.46), (6, 0.38), (14, 0.25)], [(0, 0.42), (6, 0.80), (14, 1.15)], arms="waist", shape="waist", at=(2, 7))
    a, b = fight(roomy([a, b], [1.3, 1.3]), [PIN(n, 13, 4), PIN(n, 5, 6)], [[(0, 0.4), (16, 0.14), (32, 0.04), (44, 0.006)], [(0, 0.4), (10, 0.14), (32, 0.04), (44, 0.006)]],
                 grips=[(1, "handp", 0, "hips", 0.125, 2, 16), (1, "handn", 0, "hips", 0.125, 2, 16), (1, "handp", 0, "shinp", 0.08, 19, 44), (1, "handn", 0, "shinn", 0.08, 19, 44)], size=[1, 1.0], ground_mu=0.5, girth=[1.3, 1.3])
    return [apart(a, 0.35, [(0, 0), (20, 0), (34, 1)]), apart(b, 0.22, [(0, 0), (16, 0), (30, 1)])]


def tkHaul():
    """Caught from behind and pulled right over backwards: his feet run on out from under him."""
    n = 48
    a = limbs(runner(n, 1.9), "sit", [(0, 0), (3, 0.2), (9, 0.9), (16, 0.5), (n - 1, 0.4)])
    flung(a, 2, 14, 0.07, (X, -1.45), (-0.10, 0.35), snap=1.2)
    b = comer(n, [(0, 2.4), (3, 0.6), (8, -0.6), (15, -0.7), (20, 0)], (0.13, -0.34), -0.25, [(0, 0.49), (5, 0.42), (15, 0.17)], [(0, 0.20), (4, -0.05), (15, -1.10)], tip=[(0, 0), (4, 0), (15, -0.55)], arms="waist", shape="sit", at=(4, 12))
    # (His arms let go slowly: he has no more hold on his own shape than that.)
    return fight([a, b], [PIN(n, 15), PIN(n, 9, 5)], [DOWN, [(0, 0.4), (9, 0.08), (20, 0.04), (42, 0.006)]], grips=[(1, "handp", 0, "chest", 0.135, 2, 13), (1, "handn", 0, "chest", 0.135, 2, 13)], size=[1, 1.2])


def sack1():
    """The passer, from behind: hit in the back at full speed, driven out flat in front of himself, and the man lands on him."""
    n = 46
    a = limbs(runner(n, 0.4), "long", [(0, 0.1), (3, 0.5), (11, 1), (n - 1, 1)])
    # (His head and feet stay behind while his back goes: a bow, for as long as he is in the air.)
    a.lean("spine", X, [(0, -0.10), (3, -0.38), (9, -0.22), (15, 0), (n - 1, 0)])
    flung(a, 0, 13, 0.11, (X, 1.42), (0, 1.45), low=0.15, snap=1.35)
    b = comer(n, [(0, 3.1), (3, 2.0), (10, 1.6), (17, 0.9), (23, 0)], (0.08, -0.46), -0.10, [(0, 0.45), (4, 0.46), (15, 0.30)], [(0, 0.48), (4, 0.58), (15, 1.32)], arms="waist", shape="waist")
    a, b = fight([a, b], [PIN(n, 14), PIN(n, 12, 2)], [DOWN, DOWN], size=[1, 1.35])
    return [apart(a, 0.20, [(0, 0), (6, 0), (16, 1)]), apart(b, 0.18, [(0, 0), (12, 0), (26, 1)])]


def tkBack3():
    """Up on his back: he staggers on two steps with the man round his neck and shoulders, his knees go, and both are down on top of the ball."""
    n = 54
    a = limbs(runner(n, [(0, 1.7), (8, 1.2), (16, 1.0), (26, 0.4), (n - 1, 0)], [(0, 0.2), (6, 0.42), (16, 0.80), (n - 1, 1.0)], [(0, 0.52), (8, 0.47), (17, 0.36)]), "long", [(0, 0), (13, 0), (22, 1), (n - 1, 1)])
    b = comer(n, [(0, 2.2), (4, 1.4), (16, 1.0), (26, 0.4), (n - 1, 0)], (0.06, -0.30), -0.10, [(0, 0.50), (6, 0.62), (17, 0.50)], [(0, 0.15), (6, 0.42), (17, 0.95)], shape="wrap", at=(1, 7), up=0.04)
    a, b = fight([a, b], [PIN(n, 15, 3), PIN(n, 13, 4)], [[(0, 0.4), (17, 0.14), (32, 0.04), (44, 0.006)]] * 2,
                 grips=[(1, "handp", 0, "chest", 0.13, 3, 30), (1, "handn", 0, "chest", 0.13, 3, 30)], size=[1, 1.0], ground_mu=0.6)
    return [apart(a, 0.30, [(0, 0), (20, 0), (34, 1)]), apart(b, 0.22, [(0, 0), (16, 0), (30, 1)])]


def tkFront4():
    """Stood up and fought over: his legs go on driving but he is walked back two steps, bent over backwards, and put down under the man."""
    n = 50
    a = limbs(runner(n, [(0, 0.8), (3, 0), (6, -0.7), (11, -0.9), (n - 1, -0.9)], [(0, 0.25), (6, 0.05), (10, -0.12), (n - 1, -0.12)], [(0, 0.52), (6, 0.505), (10, 0.48), (n - 1, 0.48)]), "sit", [(0, 0), (9, 0), (16, 0.6), (n - 1, 0.3)])
    flung(a, 10, 19, 0.03, (X, -1.32), (0, -0.9), snap=1.1)
    b = comer(n, [(0, 1.4), (4, 0.7), (10, 0.9), (18, 0.7), (24, 0)], (0.05, 0.44), PI2, [(0, 0.47), (6, 0.48), (10, 0.47), (20, 0.33)], [(0, 0.40), (6, 0.28), (10, 0.36), (20, 1.35)], turn=[(0, 0), (5, 0.12), (10, -0.10), (18, 0)], at=(11, 19), up=0.05)
    a, b = fight([a, b], [PIN(n, 19, 2), PIN(n, 19, 2)], [DOWN, DOWN], size=[1, 1.2])
    return [apart(a, 0.20, [(0, 0), (11, 0), (21, 1)]), reach(b, [(0, 0), (5, 0), (9, 0.8), (13, 0.8), (20, 0)])]


def tkHit():
    """The big hit: a shoulder up through his chest, both feet off the grass, flat on his back; and the man who did it stays on his feet."""
    n = 44
    a = limbs(runner(n, 1.0), "curl", [(0, 0.2), (4, 0.7), (11, 0.1), (n - 1, 0.1)])
    # (His free arm and his legs are left behind where he was hit.)
    a.arm("p", [(0, (0.24, 0.80, 0.34))], [(0, (0.2, 0.4, 0.9))], [(0, (-0.5, -0.8, 0.3))], [(0, (0.8, -0.4, -0.3))], [(0, 0.3), (4, 1), (11, 1), (18, 0), (n - 1, 0)])
    flung(a, 0, 14, 0.27, (X, -1.50), (0.12, -0.78), snap=1.8)
    b = comer(n, [(0, 3.0), (3, 1.2), (7, 0.3), (10, 0), (n - 1, 0)], (-0.05, 0.50), PI2, [(0, 0.43), (3, 0.48), (12, 0.41), (26, 0.44), (n - 1, 0.46)], [(0, 0.55), (3, 0.22), (12, 0.52), (26, 0.34), (n - 1, 0.22)], turn=[(0, 0.35), (4, -0.45), (14, -0.25), (30, 0)], at=(n + 1, n + 2))
    a, b = fight([a, b], [PIN(n, 15), [(0, 1), (n - 1, 1)]], [DOWN, [(0, 0.5), (n - 1, 0.5)]], size=[1, 1.35])
    return [apart(a, 0.22, [(0, 0), (3, 0), (11, 1)]), b]


FAR = 0.42


def sack2():
    """The passer, from in front: arms round his thighs, picked right up, and planted on his back under the man."""
    n = 48
    b = comer(n, [(0, 2.6), (3, 1.2), (12, 0.8), (18, 0.6), (24, 0)], (0.06, 0.46), PI2, [(0, 0.40), (5, 0.44), (11, 0.485), (19, 0.29)], [(0, 0.66), (5, 0.40), (11, 0.12), (19, 1.34)], arms="waist", at=(12, 19))
    a = limbs(runner(n, 0.2), "sit", [(0, 0), (6, 0.5), (12, 0.7), (18, 0.3), (n - 1, 0.1)])
    on, off = k1([(0, 0), (8, 1), (n - 1, 1)], n), k1([(0, 0), (11, 0), (18, 1), (n - 1, 1)], n)
    # (Up against the man's chest, hips as high as his shoulders; then over backwards, off him and down.)
    a.P = a.P * (1 - on)[:, None] + (b.P + [-0.03, -0.17] + np.outer(off, [0, -0.20])) * on[:, None]
    a.h[:, 1] = (a.h[:, 1] * (1 - on) + 0.70 * on) * (1 - off**1.7) + 0.16 * off**1.7
    a.q[:, 0] = mul(axis(X, k1([(0, 0), (8, -0.10), (12, -0.45), (18, -1.48), (n - 1, -1.48)], n)), a.q[:, 0])
    a, b = fight([a, b], [PIN(n, 18, 2), PIN(n, 19, 2)], [DOWN, DOWN], size=[1, 1.35])
    return [apart(a, 0.26, [(0, 0), (4, 0), (12, 1)]), apart(b, 0.12, [(0, 0), (16, 0), (26, 1)])]


def tkToss():
    """Picked up from the side by a big man, swung round, and thrown away on to his back. The big man keeps his feet."""
    n = 48
    b = comer(n, [(0, 1.7), (4, 0.4), (8, 0), (n - 1, 0)], (0.31, 0.03), -PI2 * 0.52, [(0, 0.42), (5, 0.43), (11, 0.485), (17, 0.44), (28, 0.45), (n - 1, 0.465)], [(0, 0.50), (5, 0.42), (11, 0.05), (17, 0.52), (28, 0.36), (n - 1, 0.20)], turn=[(0, 0), (5, -0.10), (11, 0.25), (17, 0.60), (28, 0.30), (n - 1, 0.1)], arms="waist", at=(n + 1, n + 2))
    a = limbs(runner(n, [(0, 1.5), (5, 0.4), (n - 1, 0)]), "split", [(0, 0), (5, 0.5), (12, 0.5), (18, 0), (n - 1, 0)])
    lift = k1([(0, 0), (9, 1), (n - 1, 1)], n)
    a.h[:, 1] += 0.20 * lift
    # (On his hip, legs swinging up; then he lets go of him.)
    a.q[:, 0] = mul(axis(norm(np.array([-0.35, 0, 0.94])), k1([(0, 0), (10, 0.50), (n - 1, 0.50)], n)), a.q[:, 0])
    flung(a, 10, 21, 0.10, ((-0.55, 0, 0.84), 1.05), (-1.15, -0.10), low=0.16, snap=1.2)
    a, b = fight([a, b], [PIN(n, 21, 2), [(0, 1), (n - 1, 1)]], [DOWN, [(0, 0.5), (n - 1, 0.5)]], size=[1, 1.5])
    return [apart(a, 0.24, [(0, 0), (10, 0), (20, 1)]), b]


def tkTrip():
    """By one hand: a man at full stretch gets hold of a foot, he stumbles on over it, arm out, and goes down full length."""
    n = 50
    a = limbs(runner(n, [(0, 2.3), (6, 1.7), (14, 1.2), (22, 0.6), (30, 0), (n - 1, 0)], [(0, 0.22), (7, 0.55), (13, 0.85), (n - 1, 1.0)], [(0, 0.52), (7, 0.47), (13, 0.42), (n - 1, 0.42)]), "long", [(0, 0), (8, 0), (15, 1), (n - 1, 1)])
    flung(a, 13, 22, 0.03, (X, 0.72), (0, 0.85), low=0.15, snap=1.2)
    b = comer(n, [(0, 1.5), (4, 0.5), (8, 0), (n - 1, 0)], (0.50, 0.22), -PI2 * 0.60, [(0, 0.31), (7, 0.19), (13, 0.135)], [(0, 0.98), (7, 1.32), (13, 1.50)], arms="low", shape="long", at=(1, 9), up=0.12)
    a, b = fight([a, b], [PIN(n, 21, 3), PIN(n, 12, 3)], [[(0, 0.4), (22, 0.12), (34, 0.04), (44, 0.006)], DOWN], grips=[(1, "handn", 0, "footp", 0.07, 3, 8)], size=[1, 1.0], ground_mu=0.6)
    return [apart(a, 0.22, [(0, 0), (12, 0), (22, 1)]), apart(b, 0.22, [(0, 0), (3, 0), (12, 1)])]


def swung(m, keys):
    """Turned about his own middle (to his left, radians) before anything else is done to him."""
    m.q[:, 0] = mul(axis(Y, k1(keys, m.n)), m.q[:, 0])
    return m


def sack3():
    """The passer, from the side: caught high at full speed, spun half round by it, and down on his back with the man across him."""
    n = 46
    a = swung(limbs(runner(n, 0.3), "sit", [(0, 0), (3, 0.3), (10, 0.7), (18, 0.2), (n - 1, 0.1)]), [(0, 0), (2, 0), (15, 1.5), (n - 1, 1.5)])
    flung(a, 2, 16, 0.08, ((-0.35, 0, 0.94), 1.46), (-1.0, -0.10), snap=1.3)
    b = comer(n, [(0, 2.9), (4, 1.7), (12, 1.2), (18, 0.6), (24, 0)], (0.42, -0.06), -PI2 * 0.47, [(0, 0.47), (6, 0.48), (17, 0.33)], [(0, 0.32), (6, 0.42), (17, 1.34)], turn=[(0, 0), (6, 0.25), (17, 0.35)], at=(5, 14), up=0.05)
    a, b = fight([a, b], [PIN(n, 17), PIN(n, 17, 2)], [DOWN, DOWN], size=[1, 1.35])
    return [apart(a, 0.26, [(0, 0), (4, 0), (14, 1)]), apart(b, 0.14, [(0, 0), (12, 0), (24, 1)])]


def tkSwing():
    """Caught round the shoulders on the run and swung right round the man who has him: both go down side by side."""
    n = 46
    a = swung(limbs(runner(n, [(0, 2.0), (4, 0.8), (n - 1, 0.4)]), "split", [(0, 0), (4, 0.2), (10, 0.6), (18, 0), (n - 1, 0)]), [(0, 0), (2, 0), (17, 2.3), (n - 1, 2.3)])
    flung(a, 3, 18, 0.07, ((-0.5, 0, 0.87), 1.42), (-0.55, 0.55), snap=1.1)
    b = comer(n, [(0, 1.6), (4, 0.6), (18, 0.2), (24, 0)], (0.29, 0.14), -PI2 * 0.60, [(0, 0.47), (8, 0.46), (19, 0.18)], [(0, 0.32), (8, 0.05), (19, -0.95)], turn=[(0, 0), (8, 0.7), (19, 1.5)], tip=[(0, 0), (8, 0), (19, 0.35)], shape="sit", at=(7, 16), up=0.04)
    a, b = fight([a, b], [PIN(n, 19), PIN(n, 17, 3)], [DOWN, DOWN], grips=[(1, "handp", 0, "chest", 0.135, 3, 17), (1, "handn", 0, "chest", 0.135, 3, 17)], size=[1, 1.2])
    return [apart(a, 0.24, [(0, 0), (6, 0), (17, 1)]), reach(apart(b, 0.18, [(0, 0), (8, 0), (20, 1)]), [(0, 0), (10, 0), (14, 1), (20, 1), (28, 0)])]


def tkSling():
    """From behind, and he gains nothing by it: caught round the middle, his feet swung out from under him, and laid down where he was caught."""
    n = 46
    a = swung(limbs(runner(n, [(0, 1.9), (3, 0.6), (6, 0), (n - 1, 0)]), "curl", [(0, 0), (4, 0.2), (11, 0.6), (18, 0.2), (n - 1, 0.2)]), [(0, 0), (2, 0), (16, -1.7), (n - 1, -1.7)])
    flung(a, 3, 17, 0.10, ((-0.2, 0, -0.98), 1.45), (0.80, -0.42), snap=1.2)
    b = comer(n, [(0, 2.4), (3, 0.6), (7, 0), (n - 1, 0)], (-0.07, -0.33), 0.0, [(0, 0.45), (7, 0.44), (18, 0.24)], [(0, 0.42), (7, 0.30), (18, 1.05)], turn=[(0, 0), (7, 0.30), (18, 0.10)], tip=[(0, 0), (8, 0), (18, 0.35)], arms="waist", shape="waist", at=(8, 18))
    a, b = fight([a, b], [PIN(n, 18), PIN(n, 17, 2)], [DOWN, DOWN], size=[1, 1.2])
    return [apart(a, 0.24, [(0, 0), (6, 0), (16, 1)]), apart(b, 0.18, [(0, 0), (10, 0), (22, 1)])]


def tkGang2():
    """One low in front, one high from each side, and all of them on top of him."""
    n = 54
    a = limbs(runner(n, [(0, 1.5), (4, 0.4), (8, -0.3), (n - 1, -0.3)], [(0, 0.25), (6, 0.10), (n - 1, 0.10)], [(0, 0.52), (7, 0.47), (n - 1, 0.46)]), "sit", [(0, 0), (5, 0), (15, 0.7), (n - 1, 0.3)])
    flung(a, 8, 21, 0.0, ((1, 0, 0.12), -1.38), (0, -0.75), low=0.15, snap=1.0)
    b = comer(n, [(0, 2.1), (4, 0.9), (14, 0.6), (22, 0)], (0.04, 0.47), PI2, [(0, 0.41), (8, 0.40), (19, 0.22)], [(0, 0.62), (8, 0.66), (19, 1.36)], at=(7, 18))
    c = comer(n, [(0, 2.3), (6, 0.7), (14, 0.25), (20, 0)], (-0.56, -0.02), PI2 * 0.47, [(0, 0.47), (9, 0.47), (24, 0.33)], [(0, 0.35), (9, 0.50), (24, 1.35)], at=(11, 22), up=0.05)
    d = comer(n, [(0, 2.0), (9, 0.9), (20, 0.6), (30, 0)], (0.66, 0.06), -PI2 * 0.55, [(0, 0.48), (12, 0.49), (28, 0.42)], [(0, 0.30), (12, 0.45), (28, 1.38)], at=(8, 22), up=0.06)
    # (Four big men round one: on their drawn ways they were in him and in each other, belly in thigh, 20 cm deep: counted in 216 real downs.)
    thick = [1.3, 1.4, 1.35, 1.35]
    men = fight(roomy([a, b, c, d], thick), [PIN(n, 21, 2), PIN(n, 19, 3), PIN(n, 17, 3), PIN(n, 21, 3)], [DOWN] * 4, size=[1, 1.1, 1.05, 1.0], girth=thick)
    men[1] = reach(men[1], [(0, 0), (24, 0), (36, 1)], at=(0.24, 0.84, 0.28))
    return [apart(men[0], 0.22, [(0, 0), (8, 0), (20, 1)])] + [apart(m, 0.16, [(0, 0), (14, 0), (28, 1)]) for m in men[1:]]


def pnCake():
    """The blocker finishes his man: hands in his chest, legs going, and he puts him flat on his back and goes down over him. Two linemen, so both
    are as broad as they are drawn: as plain men they stood 29 cm inside each other at the start, belly in chest."""
    n = 50
    thick = [1.45, 1.4]
    a = limbs(comer(n, [(0, 1.2), (6, 1.8), (14, 2.3), (22, 1.6), (30, 0)], (0.0, 0.0), 0.0, [(0, 0.45), (8, 0.45), (20, 0.40)], [(0, 0.42), (8, 0.46), (20, 1.15)], at=(12, 20)), "wrap", [(0, 0), (8, 0), (16, 0.4), (n - 1, 0.4)])
    b = limbs(comer(n, [(0, -1.4), (6, -1.9), (12, -0.7), (17, 0)], (0.0, 0.66), PI2, [(0, 0.46), (6, 0.44), (16, 0.26)], [(0, 0.24), (6, 0.02), (16, -0.7)], at=(6, 14)), "sit", [(0, 0), (4, 0), (12, 0.8), (n - 1, 0.4)])
    men = fight(roomy([b, a], thick[::-1]), [PIN(n, 11, 2), PIN(n, 19, 3)], [DOWN, DOWN], size=[1.1, 1.3], girth=thick[::-1])
    return [apart(men[1], 0.18, [(0, 0), (12, 0), (24, 1)]), apart(men[0], 0.20, [(0, 0), (8, 0), (18, 1)])]


# (These come out worse drawn in as far as that.)
LOOSE = dict(tkGang2=0.55, tkDrive=0.60)


def reel(men, most=FAR):
    """The game spots the ball where he was hit, so he ends near there: `most` heights from it (1.2 yards), whatever the fall made of it.
    All of them are drawn in alike, along the way he went, so they stay on each other as they fell; one he has left far behind is not."""
    a = men[0]
    y = axis(Y, a["path"][:, 2])
    at = rot(y, a["h"])[:, [0, 2]] + a["path"][:, :2]
    d = at - at[0]
    end = float(np.linalg.norm(d[-1]))
    if end <= most:
        return men
    way = smooth(d, 2.0)
    way = (way - way[0]) * (1 - most / end)
    out = []
    for m in men:
        p = m["path"].copy()
        last = (rot(axis(Y, p[-1:, 2]), m["h"][-1:])[0, [0, 2]] + p[-1, :2])
        if np.linalg.norm(last - at[-1]) < 2.0:
            p[:, :2] -= way
        out.append({**m, "path": p})
    return out


CORE = dict(tkFront2=tkFront2, tkFront4=tkFront4, tkSide3=tkSide3, tkBack1=tkBack1, tkBack3=tkBack3, tkSwing=tkSwing, tkGang2=tkGang2, sack1=sack1, pnCake=pnCake)
