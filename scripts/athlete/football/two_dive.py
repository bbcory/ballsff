"""Pack nfl-dive: going flat out for a ball, and getting up again (BB Players/CATCH.md). A dive is three pieces, because he may stay down or be off again at any moment:
  dv…  from the press to the end of his slide     dg…  he lies there (goes round)     du…  up and into a run, from that very pose
The game carries him, slide and all, and lifts him while he is up; here he is drawn on the spot, facing as he faced at the press. To his left; the game turns it over for the
right. MARKS: frames where he is flat, where his palms are on the ball, and where he first touches the grass: the game stretches the time between them, the picture stays.
Hands are empty and stay where a ball in them looks right."""
import two_catches as C
from two_kit import *

MOVES, MARKS = {}, dict(dvSide=(4.5, 9, 18))
# Which way he flies (degrees from ahead, to his left), with which hands, how he stays down and how he gets up: dive_table.py gives it to the game.
HOW = dict(dvSide=(80, "both", "dgSide", "duSide"))


def move(f):
    MOVES[f.__name__] = f
    return f


def body(n, keys, loop=False):
    """All of him at once. A key: h hips; lay how far over he is (0 upright, 1.5 flat) and way which way that is (0 ahead, 1.57 to his left); roll about his own length (+ = his
    chest toward the grass when he goes left); bow; b his chest against his hips (bow, tip, turn); p n his ankles from his hips as HE sees them (out, down, ahead, toes down),
    or P N a foot on the grass (left, ahead, heel up); l r his hands on a man standing straight (place, fingers, palm, elbow); eye as he sees it."""
    ch, cur = {}, {}
    for f, k in keys:
        cur = {**cur, **k}
        for a, v in cur.items():
            ch.setdefault(a, []).append((f, v))
    if loop:
        for a in ch:
            ch[a].append((n, ch[a][0][1]))
    T = lambda a: curve([(f, tuple(np.atleast_1d(v))) for f, v in ch[a]], n)
    m = Man(n, 0.0)
    m.c[:] = 0
    m.h = T("h").copy()
    lay, way, roll, bow = (T(a)[:, 0] for a in ("lay", "way", "roll", "bow"))
    over = mul(axis(Y, way), mul(axis(X, lay), axis(Y, -way)))
    q0 = mul(over, mul(axis(Y, roll), axis(X, bow)))
    m.q[:, 0] = q0
    b = T("b")
    for j in ("spine", "chest"):
        m.q[:, I(j)] = mul(axis(Y, b[:, 2] * 0.5), mul(axis(Z, b[:, 1] * 0.5), axis(X, b[:, 0] * 0.5)))
    turn = {}
    for s, a, g in (("p", "p", "P"), ("n", "n", "N")):
        x = SGN[s]
        v = T(a)
        free = m.h + rot(q0, np.stack([x * v[:, 0], -v[:, 1], v[:, 2]], 1))
        on = np.zeros(n)
        G = np.zeros((n, 3))
        for f, k in keys:
            if g in k and k[g] is not None:
                f0, f1, px, pz, heel = k[g]
                w = np.interp(np.arange(n), [f0 - 3, f0, f1, f1 + 3.5], [0 if f0 > 0 else 1, 1, 1, 0])
                w = w * w * (3 - 2 * w)
                up = np.interp(np.arange(n), [f0, f1, f1 + 3], [0, heel, heel])
                # (A heel that comes up turns about the toes: they stay where they are.)
                spot = np.array([px, ANK, pz]) + TOE - rot(axis(X, up), np.tile(TOE, (n, 1)))
                G = np.where(w[:, None] > on[:, None], spot, G)
                turn[s] = np.where(w > on, up, turn.get(s, np.zeros(n)))
                on = np.maximum(on, w)
        m.ank[s] = free * (1 - on[:, None]) + G * on[:, None]
        m.pit[s], m.fyaw[s] = turn.get(s, np.zeros(n)), np.zeros(n)
        turn[s] = (on, v[:, 3], turn.get(s, np.zeros(n)))
    m.legs(0.12, 0.99)
    # (His feet go round with him: only one that stands on the grass is flat on it.)
    G, _ = fk(m.q, m.h)
    for s in "pn":
        f = I("foot" + s)
        on, toe, up = turn[s]
        fwd = JP[I("toe" + s)] - JP[f]
        yaw0 = np.full(n, np.arctan2(fwd[0], fwd[2]))
        mine = mul(q0, mul(axis(X, toe), axis(Y, -yaw0)))
        flat = mul(axis(Y, np.full(n, SGN[s] * 0.1)), mul(axis(X, up), axis(Y, -yaw0)))
        m.q[:, f] = mul(inv(G[:, I("shin" + s)]), slerp(mine, flat, on))
        m.q[:, I("toe" + s)] = axis(X, np.zeros(n))
    for s, a in (("p", "l"), ("n", "r")):
        x = np.array([SGN[s], 1, 1])
        part = lambda i: curve([(f, tuple(np.array(v[i], float) * x)) for f, v in ch[a]], n)
        m.arm(s, part(0), norm(part(1)), norm(part(2)), part(3))
    # (A hand flat on the grass: L or R = from, to, left, ahead.)
    for f, k in keys:
        for g, s in (("L", "p"), ("R", "n")):
            if g in k:
                f0, f1, px, pz = k[g]
                x = SGN[s]
                m.hand(s, [(0, (px, 0.052, pz))], [(0, (0.25, -0.10, 0.96))], [(0, (0, -1, 0.0))], [(0, (0.3 * x, 0.75, -0.5))], [(max(0, f0 - 3), 0), (f0, 1), (f1, 1), (f1 + 3, 0)] if f0 > 0 else [(0, 1), (f1, 1), (f1 + 3, 0)])
    e = T("eye")
    at_ = m.h + rot(q0, e - np.array([0, 0.5, 0]))
    m.look([(i, tuple(at_[i])) for i in range(n)], 0.75)
    if loop:
        m.loop = True
    return m


LONG = lambda x=0.07, y=1.26, z=0.20: ((x, y, z), (0.0, 0.94, 0.33), (-0.45, -0.15, 0.88), (1, 0.05, -0.2))  # at the end of it, palms open to the ball
CRADLE = dict(l=((0.02, 0.80, 0.20), (-0.75, 0.35, 0.5), (0.1, 0.35, -0.9), (0.9, -0.4, 0.0)), r=((0.10, 0.74, 0.185), (-0.65, 0.55, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.5, -0.3)))
SIDE = dict(l=((0.05, 0.86, 0.25), (-0.6, 0.55, 0.45), (0.0, 0.1, -0.95), (0.35, 0.55, 0.75)), r=((0.10, 0.76, 0.20), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.4, -0.3)))
LYING = dict(h=(0, 0.135, 0), lay=1.47, way=1.40, roll=0.55, bow=0.06, b=(0.08, 0.34, 0.06), p=(-0.01, 0.40, 0.04, 1.2), n=(0.11, 0.36, 0.10, 0.9), eye=(0, 0.85, 2.5), **SIDE)


@move
def dvSide():
    # off the outside foot the moment he presses: over, long and thin, everything reaching; side and forearm take the grass, he slides, and it is his
    m = body(29, [
        (0, dict(h=(0, 0.455, 0), lay=0.06, way=1.40, roll=0, bow=0.26, b=(0.10, 0, 0), p=(0.09, 0.36, 0.12, 0.3), n=(0.10, 0.40, -0.06, 0.4), N=(0, 2.2, -0.15, -0.02, 0.9), eye=(1.5, 0.9, 2.0), l=((0.21, 0.72, 0.21), (-0.05, 0.6, 0.8), (-0.8, -0.2, 0.3), (0.9, -0.15, -0.4)), r=((0.21, 0.70, 0.14), (0.05, 0.5, 0.85), (-0.8, -0.2, 0.3), (0.9, 0.0, -0.4)))),
        (2, dict(h=(0.05, 0.385, 0), lay=0.46, bow=0.20, b=(0.02, -0.16, 0.10), p=(0.06, 0.27, 0.17, 0.4), n=(0.13, 0.44, -0.06, 0.8), eye=(0.8, 1.2, 1.6), l=((0.18, 0.88, 0.26), (0.1, 0.8, 0.55), (-0.5, -0.2, 0.8), (1, -0.1, 0.0)), r=((0.17, 0.86, 0.23), (0.0, 0.8, 0.6), (-0.5, -0.2, 0.8), (1, -0.1, -0.1)))),
        (4.5, dict(h=(0.06, 0.300, 0), lay=1.17, roll=0.15, bow=0.04, b=(-0.10, -0.10, 0.12), p=(0.03, 0.36, 0.10, 1.0), n=(0.12, 0.45, -0.08, 1.2), eye=(0.1, 1.8, 1.2), l=LONG(0.09, 1.20, 0.22), r=LONG(0.08, 1.18, 0.25))),
        (9, dict(h=(0.04, 0.225, 0), lay=1.42, roll=0.22, bow=-0.06, b=(-0.26, -0.10, 0.12), p=(0.07, 0.450, -0.04, 1.3), n=(0.14, 0.385, -0.20, 1.4), l=LONG(), r=LONG(0.07, 1.25, 0.23))),
        (14, dict(h=(0.02, 0.190, 0), lay=1.47, roll=0.35, b=(-0.22, 0.06, 0.08), p=(0.03, 0.445, -0.08, 1.35), n=(0.15, 0.345, -0.25, 1.45))),
        (18, dict(h=(0.01, 0.142, 0), lay=1.49, roll=0.48, bow=0.02, b=(-0.04, 0.26, 0.06), p=(0.0, 0.45, 0.0, 1.3), n=(0.16, 0.355, -0.24, 1.5), eye=(0, 1.3, 1.6), l=((0.09, 1.05, 0.17), (0.0, 0.85, 0.5), (-0.5, -0.1, 0.85), (1, 0.0, 0.0)), r=((0.07, 1.03, 0.18), (0.0, 0.85, 0.5), (-0.5, -0.1, 0.85), (1, 0.0, 0.0)))),
        (22, dict(h=(0, 0.135, 0), roll=0.54, b=(0.04, 0.34, 0.06), p=(0.0, 0.43, 0.03, 1.3), n=(0.15, 0.40, -0.02, 1.2), eye=(0, 1.0, 2.0), l=((0.05, 0.93, 0.25), (-0.5, 0.65, 0.45), (0.0, 0.1, -0.95), (0.4, 0.4, 0.75)), r=((0.09, 0.86, 0.21), (-0.5, 0.65, 0.5), (-0.25, 0.25, -0.9), (0.95, -0.35, -0.2)))),
        (28, LYING)])
    return m.out()


@move
def dgSide():
    # on his side with it tucked away: he breathes, a foot slides
    n = 60
    up = dict(h=(0.020, 0.152, 0.016), b=(-0.02, 0.46, 0.0), n=(0.14, 0.27, 0.22, 0.4), eye=(0.3, 1.0, 1.6), r=((0.13, 0.80, 0.24), (-0.55, 0.6, 0.55), (-0.35, 0.2, -0.9), (0.95, -0.2, -0.2)))
    return body(n, [(0, LYING), (14, {**LYING, "h": (0.010, 0.143, 0.008), "b": (0.05, 0.38, 0.07), "n": (0.12, 0.34, 0.14, 0.8)}), (30, {**LYING, **up}), (46, {**LYING, "h": (0.006, 0.138, 0.003), "b": (0.13, 0.31, 0.05), "p": (-0.01, 0.38, 0.07, 1.1)})], loop=True).out(loop=True)


@move
def duSide():
    # the forearm under him, one knee under, the other foot in front, and off that he runs: half a second
    m = body(17, [
        (0, LYING),
        (4, dict(h=(0.0, 0.205, 0), lay=1.10, roll=0.50, bow=0.24, b=(0.12, 0.20, 0.04), L=(3, 7, 0.36, 0.14), p=(0.0, 0.28, 0.02, 1.2), n=(0.11, 0.30, 0.14, 0.7), eye=(0, 0.9, 3), l=((0.24, 0.62, 0.20), (0.35, 0.0, 0.9), (-0.2, -0.95, 0.1), (0.8, 0.1, -0.5)))),
        (8, dict(h=(-0.01, 0.305, 0), lay=0.66, roll=0.30, bow=0.46, b=(0.12, 0.02, 0.0), p=(0.06, 0.25, -0.12, 1.1), n=(0.11, 0.27, 0.16, 0.2), N=(9, 12, -0.10, 0.06, 0.9), l=((0.30, 0.60, 0.08), (0.2, -0.3, 0.9), (-0.8, -0.4, 0.2), (0.8, 0.1, -0.6)))),
        (12, dict(h=(0, 0.405, 0.02), lay=0.22, roll=0.08, bow=0.66, b=(0.14, 0, -0.10), p=(0.13, 0.21, 0.20, 0.2), n=(0.13, 0.31, -0.23, 0.9), l=((0.24, 0.66, 0.16), (0, 0.4, 0.9), (-0.9, -0.2, 0), (0.8, -0.2, -0.6)))),
        (16, dict(h=(0, 0.445, 0.02), lay=0.03, roll=0.0, bow=0.50, b=(0.12, 0, 0.08), p=(0.13, 0.322, 0.18, -0.12), n=(0.13, 0.27, -0.24, 1.0), eye=(0, 0.95, 6), l=((0.21, 0.66, 0.02), (0, 0.4, 0.9), (-0.9, -0.2, 0), (0.8, 0.0, -0.7))))])
    return m.out()


INFO = dict(dvSide=("ctDive", "Dive to the side, both hands"), dgSide=("idKnees", "Lies on his side with it"), duSide=("miss1", "Up off his side and running"))
