"""Pack nfl-dive: going flat out for a ball, and getting up again (BB Players/CATCH.md). A dive is three pieces, because he may stay down or be off again at any moment:
  dv…  from the press to the end of his slide     dg…  he lies there (goes round)     du…  up and into a run, from that very pose
The game carries him, slide and all, and lifts him while he is up; here he is drawn on the spot, facing as he faced at the press. To his left; the game turns it over for the
right. MARKS: frames where he is flat, where his palms are on the ball, and where he first touches the grass: the game stretches the time between them, the picture stays.
Hands are empty and stay where a ball in them looks right."""
import two_catches as C
from two_kit import *

MOVES = {}
MARKS = dict(dvSide=(4.5, 9, 18), dvAhead=(4.5, 9, 18), dvDiag=(4.5, 9, 18), dvScoop=(5, 8, 13), dvOver=(4.5, 9, 18), dvOne=(4.5, 9, 18), dvBack=(5.6, 9, 18), dvTop=(5, 9, 18), dvMiss=(4.5, 9, 18), dvFeet=(5, 9, 18))
# Which way he flies (degrees from ahead, to his left), with which hands, how he stays down, how he gets up and how he does that when JUMP is pressed: dive_table.py gives it
# to the game.
AHEAD, SIDE, DIAG, BACK, FEET, MISS = (("dg" + x, "du" + x, "dq" + x) for x in ("Ahead", "Side", "Diag", "Back", "Feet", "Miss"))
HOW = dict(
    dvSide=(80, "both", *SIDE), dvAhead=(0, "both", *AHEAD), dvDiag=(42, "both", *DIAG), dvScoop=(0, "both", *AHEAD), dvOver=(0, "both", *AHEAD), dvOne=(80, "left", *SIDE),
    dvBack=(125, "both", *BACK), dvTop=(0, "both", *AHEAD), dvMiss=(30, "both", *MISS), dvFeet=(0, "both", *FEET),
)


def move(f):
    MOVES[f.__name__] = f
    return f


def body(n, keys, loop=False):
    """`draw_` twice: the second time whatever was in the grass the first time is held up out of it (a foot with its leg, a hand with its arm)."""
    up = {}
    for _ in range(3):
        m = draw_(n, keys, loop, up)
        W = fk(m.q, m.h)[1]
        for s in "pn":
            for k, js in (("leg", ("foot", "toe", "shin")), ("arm", ("hand", "fing", "fore"))):
                low = np.clip(0.012 - np.min([W[:, I(j + s), 1] for j in js], axis=0), 0, None)
                pad = 3
                a = np.pad(low, pad, "wrap" if loop else "edge")
                wide = np.array([max(a[i + pad + d] * np.cos(d / (pad + 1) * np.pi / 2) for d in range(-pad, pad + 1)) for i in range(n)])
                if not loop:  # (Its ends are somebody else's too: they stay as they are drawn.)
                    wide[0], wide[-1] = low[0], low[-1]
                up[k + s] = up.get(k + s, 0) + wide
    return m


def draw_(n, keys, loop, lift):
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
        free[:, 1] += lift.get("leg" + s, 0)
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
    if "splay" in ch:  # (Sitting: the knee of the leg that is folded under him falls outward to the grass.)
        o = np.clip(T("splay"), 0, 1)
        m.q = limb(m.q, m.h, (I("thighn"), I("shinn"), I("footn")), m.ank["n"], norm(np.array([-0.05, 0.6, 0.8]) * (1 - o) + np.array([-1.0, 0.12, 0.25]) * o), keep=False)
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
        at = m.on_chest(part(0))
        at[:, 1] += lift.get("arm" + s, 0)
        o = m.on_chest(part(3), True)
        m.hand(s, at, m.on_chest(norm(part(1)), True), m.on_chest(norm(part(2)), True), [(i, o[i]) for i in range(n)], ((0, 1),))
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


def mix(a, b, k):
    """Between two poses (or two hands, or two numbers)."""
    if a is None or isinstance(a, dict):
        return a and {x: mix(a[x], b[x], k) for x in a}
    if isinstance(a, tuple):
        return tuple(mix(x, y, k) for x, y in zip(a, b))
    return a * (1 - k) + b * k


def foot(x, down, ahead, pitch, heel):
    """An ankle from his hips as WE see it (hips tipped `pitch`), and how far his heel is up."""
    return (x, down * np.cos(pitch) - ahead * np.sin(pitch), down * np.sin(pitch) + ahead * np.cos(pitch), heel - pitch)


def hand(x, y, z, f=(0.0, 0.94, 0.33), p=(-0.45, -0.15, 0.88), e=(1, 0.05, -0.2)):
    return ((x, y, z), f, p, e)


CURL = dict(f=(-0.6, 0.55, 0.45), p=(0.0, 0.1, -0.95), e=(0.35, 0.55, 0.75))
PALMS = dict(f=(-0.35, 0.8, 0.45), p=(-0.1, 0.2, -0.95), e=(1, -0.2, 0.1))
PUSH = (0.8, 0.1, -0.5)
GO = dict(l=((0.24, 0.66, 0.16), (0, 0.4, 0.9), (-0.9, -0.2, 0), (0.8, -0.2, -0.6)), r=((0.10, 0.84, 0.27), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.4, -0.3)))

# In the air, on his side (he goes left) and on his chest (he goes ahead); a diagonal is in between. He rises with his chest up, is bent back like a bow, the upper arm gives the last
# bit as the ball comes; then his head goes down along the way he falls, he gives in, and his legs close for the grass.
AIR_SIDE = [
    (4.5, dict(h=(0.06, 0.300, 0), lay=1.12, roll=0.15, bow=0.06, b=(-0.16, -0.12, 0.14), p=(0.03, 0.350, 0.12, 1.0), n=(0.12, 0.45, -0.10, 1.2), eye=(0.1, 1.8, 1.3), l=hand(0.09, 1.17, 0.24), r=hand(0.14, 0.98, 0.32))),
    (7, dict(h=(0.05, 0.250, 0), lay=1.31, roll=0.20, bow=-0.04, b=(-0.30, -0.14, 0.14), p=(0.06, 0.425, 0.02, 1.2), n=(0.14, 0.41, -0.19, 1.35), eye=(0, 1.8, 1.3), l=hand(0.07, 1.26, 0.20), r=hand(0.09, 1.14, 0.28))),
    (9, dict(h=(0.04, 0.228, 0), lay=1.40, roll=0.22, bow=-0.08, b=(-0.34, -0.10, 0.12), p=(0.07, 0.450, -0.05, 1.3), n=(0.14, 0.37, -0.25, 1.45), eye=(0, 1.8, 1.3), l=hand(0.07, 1.27, 0.19), r=hand(0.06, 1.28, 0.22))),
    (12.5, dict(h=(0.03, 0.205, 0), lay=1.49, roll=0.30, bow=-0.02, b=(-0.24, 0.02, 0.10), p=(0.05, 0.450, -0.07, 1.35), n=(0.15, 0.33, -0.27, 1.5), eye=(0, 1.55, 1.5), l=hand(0.08, 1.17, 0.21), r=hand(0.07, 1.14, 0.25))),
    (15.5, dict(h=(0.02, 0.178, 0), lay=1.56, roll=0.40, bow=0.03, b=(-0.08, 0.14, 0.08), p=(0.02, 0.450, -0.03, 1.3), n=(0.14, 0.41, -0.17, 1.45), eye=(0, 1.35, 1.6), l=hand(0.09, 1.08, 0.21), r=hand(0.08, 1.03, 0.24)))]
AIR_FRONT = [
    (4.5, dict(h=(0, 0.300, 0.05), lay=1.02, roll=0.0, bow=0.10, b=(-0.20, 0, 0.02), p=(0.10, 0.36, 0.05, 1.1), n=(0.09, 0.45, -0.08, 1.2), eye=(0, 1.7, 1.8), l=hand(0.08, 1.12, 0.26), r=hand(0.11, 1.00, 0.33))),
    (7, dict(h=(0, 0.262, 0.05), lay=1.24, roll=0.0, bow=-0.02, b=(-0.34, 0, 0.05), p=(0.10, 0.43, -0.05, 1.25), n=(0.10, 0.42, -0.17, 1.35), eye=(0, 1.8, 1.7), l=hand(0.07, 1.22, 0.24), r=hand(0.09, 1.12, 0.31))),
    (9, dict(h=(0, 0.243, 0.04), lay=1.36, roll=0.0, bow=-0.08, b=(-0.40, 0, 0.05), p=(0.10, 0.45, -0.09, 1.35), n=(0.11, 0.38, -0.24, 1.45), eye=(0, 1.8, 1.7), l=hand(0.07, 1.25, 0.23), r=hand(0.07, 1.25, 0.24))),
    (12.5, dict(h=(0, 0.225, 0.03), lay=1.48, roll=0.0, bow=-0.02, b=(-0.34, 0, 0.02), p=(0.10, 0.445, -0.12, 1.4), n=(0.12, 0.34, -0.26, 1.5), eye=(0, 1.7, 1.7), l=hand(0.08, 1.14, 0.22), r=hand(0.08, 1.13, 0.23))),
    (15.5, dict(h=(0, 0.185, 0.02), lay=1.56, roll=0.0, bow=0.02, b=(-0.30, 0, 0.0), p=(0.10, 0.44, -0.13, 1.4), n=(0.11, 0.41, -0.18, 1.45), eye=(0, 1.55, 1.8), l=hand(0.09, 1.03, 0.20), r=hand(0.09, 1.02, 0.20)))]
# The grass: shoulder and hip go down into it and come back a little, his legs after them; and then he has it.
LAND_SIDE = [
    (18, dict(h=(0.01, 0.146, 0), lay=1.56, roll=0.47, bow=0.05, b=(0.0, 0.26, 0.06), p=(0.0, 0.45, 0.01, 1.3), n=(0.14, 0.43, -0.12, 1.4), eye=(0, 1.2, 1.7), l=hand(0.08, 1.01, 0.22), r=hand(0.08, 0.95, 0.24))),
    (20, dict(h=(0, 0.122, 0), lay=1.50, roll=0.58, bow=0.10, b=(0.12, 0.32, 0.06), p=(0.0, 0.44, 0.03, 1.3), n=(0.14, 0.42, -0.05, 1.3), eye=(0, 1.05, 1.9), l=hand(0.05, 0.94, 0.25, **CURL), r=((0.10, 0.84, 0.21), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.4, -0.3)))),
    (22.5, dict(h=(0, 0.147, 0), lay=1.46, roll=0.53, bow=0.05, b=(0.05, 0.36, 0.06), p=(-0.01, 0.42, 0.03, 1.25), n=(0.13, 0.39, 0.03, 1.1), eye=(0, 0.95, 2.2), l=hand(0.05, 0.89, 0.25, **CURL), r=((0.10, 0.79, 0.205), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.4, -0.3)))),
    (28, dict(h=(0, 0.135, 0), lay=1.47, roll=0.55, bow=0.06, b=(0.08, 0.34, 0.06), p=(-0.01, 0.40, 0.04, 1.2), n=(0.11, 0.36, 0.10, 0.9), eye=(0, 0.85, 2.5), l=hand(0.05, 0.86, 0.25, **CURL), r=((0.10, 0.76, 0.20), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (0.95, -0.4, -0.3))))]
LAND_FRONT = [
    (18, dict(h=(0, 0.140, 0.01), lay=1.57, roll=0.0, bow=0.03, b=(-0.36, 0, 0.0), p=(0.10, 0.42, -0.17, 1.4), n=(0.10, 0.41, -0.19, 1.4), eye=(0, 1.45, 1.8), l=hand(0.09, 0.97, 0.20, **PALMS), r=hand(0.09, 0.96, 0.20, **PALMS))),
    (20, dict(h=(0, 0.110, 0), lay=1.55, roll=0.0, bow=0.0, b=(-0.30, 0, 0.0), p=(0.10, 0.39, -0.21, 1.4), n=(0.11, 0.36, -0.25, 1.4), eye=(0, 1.35, 1.9), l=hand(0.07, 0.92, 0.19, **PALMS), r=hand(0.08, 0.90, 0.18, **PALMS))),
    (22.5, dict(h=(0, 0.124, 0), lay=1.53, roll=0.0, bow=-0.02, b=(-0.42, 0, 0.0), p=(0.10, 0.43, -0.08, 1.4), n=(0.12, 0.36, -0.24, 1.4), eye=(0, 1.3, 2.1), l=hand(0.05, 0.89, 0.23, **PALMS), r=hand(0.07, 0.87, 0.22, **PALMS))),
    (28, dict(h=(0, 0.115, 0), lay=1.53, roll=0.0, bow=-0.02, b=(-0.42, 0.03, 0.03), p=(0.10, 0.45, -0.01, 1.4), n=(0.12, 0.42, -0.10, 1.4), eye=(0, 1.25, 2.3), l=hand(0.05, 0.88, 0.23, **PALMS), r=hand(0.07, 0.86, 0.22, **PALMS)))]


def between(a, b, k):
    return [(f, mix(x, y, k)) for (f, x), (_, y) in zip(a, b)]


def dive(way, at=lambda f: f, air=None, off=None, only=False):
    """The whole dive, `way` degrees to his left. `at` moves the clock; `air` instead of how he is in the air; `off` other pushing off."""
    k, y = min(1.0, way / 80), np.radians(way)
    first = [
        (0, dict(h=(0, 0.455, 0), lay=0.06, way=y, roll=0, bow=0.26 + 0.14 * (1 - k), b=(0.10, 0, 0), p=(0.09, 0.36, 0.12, 0.3), n=(0.10, 0.40, -0.06, 0.4), N=(0, 2.2, -0.15 * k - 0.09 * (1 - k), -0.02 - 0.24 * (1 - k), 0.9 + 0.2 * (1 - k)), eye=(1.5 * k, 0.9, 2.0),
                 l=((0.21, 0.72, 0.21), (-0.05, 0.6, 0.8), (-0.8, -0.2, 0.3), (0.9, -0.15, -0.4)), r=((0.21, 0.70, 0.14), (0.05, 0.5, 0.85), (-0.8, -0.2, 0.3), (0.9, 0.0, -0.4)))),
        (2, dict(h=(0.05 * k, 0.385, 0.05 * (1 - k)), lay=0.46 + 0.10 * (1 - k), bow=0.20 + 0.10 * (1 - k), b=(0.02, -0.16 * k, 0.10 * k), p=(0.06 + 0.04 * (1 - k), 0.27, 0.17, 0.4), n=(0.13, 0.44, -0.06, 0.8), eye=(0.8 * k, 1.2, 1.6),
                 l=((0.18, 0.88, 0.26), (0.1, 0.8, 0.55), (-0.5, -0.2, 0.8), (1, -0.1, 0.0)), r=((0.16, 0.88, 0.25), (0.0, 0.8, 0.6), (-0.5, -0.2, 0.8), (1, -0.1, -0.1))))]
    if only:
        return first
    keys = (off or first) + (air or between(AIR_FRONT, AIR_SIDE, k)) + between(LAND_FRONT, LAND_SIDE, k)
    return body(29, [(at(f), v) for f, v in keys]).out()


def lying(way):
    k = min(1.0, way / 80)
    return {**mix(LAND_FRONT[-1][1], LAND_SIDE[-1][1], k), "way": np.radians(way)}


def stays(way):
    """He breathes, looks round, a foot slides. Goes round."""
    k, L = min(1.0, way / 80), lying(way)
    more = lambda h, b, p, n: {**L, "h": tuple(np.add(L["h"], h)), "b": tuple(np.add(L["b"], b)), "p": tuple(np.add(L["p"], p)), "n": tuple(np.add(L["n"], n))}
    return body(60, [(0, L), (14, more((0.010 * k, 0.008, 0.008 * k), (-0.03, 0.04 * k, 0.05), (0, 0, 0, 0), (0.01, -0.02, 0.04 * k - 0.03, -0.1))),
                     (30, {**more((0.020 * k, 0.017 * k + 0.004, 0.016 * k), (-0.10 * k - 0.04, 0.12 * k, 0.16 - 0.22 * k), (0, 0, 0, 0), (0.03, -0.09, 0.12 * k - 0.10, -0.4 * k)), "eye": (0.5 - 0.3 * k, 1.1, 1.7)}),
                     (46, more((0.006 * k, 0.003, 0.003 * k), (0.05, -0.03, -0.03), (0, -0.02, 0.03 * k - 0.02, -0.1), (0, 0, 0, 0)))], loop=True).out(loop=True)


def rises(way, from_=None, empty=False):
    """The forearm (on his chest: both hands) under him, a knee, the other foot in front, and low off that into his run: he never stands up straight."""
    k, y = min(1.0, way / 80), np.radians(way)
    free = lambda x, yy, z: ((x, yy, z), (0.35, 0.0, 0.9), (-0.2, -0.95, 0.1), PUSH)
    side = {4: dict(h=(0.0, 0.205, 0), lay=1.10, roll=0.50, bow=0.24, b=(0.12, 0.20, 0.04), p=(0.0, 0.28, 0.02, 1.2), n=(0.11, 0.30, 0.14, 0.7), eye=(0, 0.9, 3), l=free(0.24, 0.62, 0.20), r=GO["r"]),
            8: dict(h=(-0.01, 0.300, 0), lay=0.70, roll=0.30, bow=0.52, b=(0.14, 0.02, 0.0), p=(0.11, 0.25, -0.12, 1.1), n=(0.15, 0.27, 0.16, 0.2), eye=(0, 0.9, 3), l=((0.30, 0.60, 0.08), (0.2, -0.3, 0.9), (-0.8, -0.4, 0.2), PUSH), r=GO["r"])}
    front = {4: dict(h=(0.0, 0.215, -0.02), lay=1.30, roll=0.0, bow=0.12, b=(-0.10, 0, 0), p=(0.10, 0.28, -0.06, 1.2), n=(0.12, 0.30, 0.10, 0.9), eye=(0, 1.0, 3), l=free(0.22, 0.70, 0.24), r=GO["r"]),
             8: dict(h=(0, 0.310, -0.01), lay=0.72, roll=0.0, bow=0.52, b=(0.05, 0, 0), p=(0.10, 0.26, -0.16, 1.1), n=(0.12, 0.27, 0.13, 0.2), eye=(0, 0.95, 3), l=((0.30, 0.60, 0.08), (0.2, -0.3, 0.9), (-0.8, -0.4, 0.2), PUSH), r=GO["r"])}
    a, b = ({**mix(front[f], side[f], k)} for f in (4, 8))
    a["L"] = (3, 7, 0.36 * k + 0.19 * (1 - k), 0.14 * k + 0.40 * (1 - k))
    b["N"] = (9, 12, -0.10 - 0.04 * k, 0.06 * k + 0.12 * (1 - k), 0.9)
    keys = [(0, from_ or lying(way)), (4, a), (8, b),
                     (12, dict(h=(0, 0.385, 0.03), lay=0.22, roll=0.06 * k, bow=0.50, b=(0.36, 0, -0.10), p=foot(0.12, 0.335, 0.22, 0.72, 0.05), n=foot(0.12, 0.285, -0.30, 0.72, 1.1), eye=(0, 0.95, 4), **GO)),
                     (16, dict(h=(0, 0.430, 0.03), lay=0.06, roll=0.0, bow=0.42, b=(0.32, 0, 0.10), p=foot(0.13, 0.375, -0.10, 0.48, 0.30), n=foot(0.14, 0.24, 0.08, 0.48, 0.9), eye=(0, 0.95, 6), l=((0.21, 0.66, 0.02), (0, 0.4, 0.9), (-0.9, -0.2, 0), (0.8, 0.0, -0.7)), r=GO["r"]))]
    return body(17, bare(keys) if empty else keys).out()


def bare(keys):
    """He has no ball: his right arm swings as he runs."""
    arms = {3: (0.28, 0.66, 0.12), 4: (0.24, 0.66, 0.22), 6: (0.30, 0.68, 0.14), 8: (0.27, 0.62, 0.02), 9: (0.30, 0.68, 0.14), 12: (0.24, 0.62, -0.04), 16: (0.21, 0.70, 0.17)}
    return [(f, {**k, "r": (arms[f], (0.1, 0.1, 0.95), (-0.85, -0.4, 0.1), PUSH)} if f in arms else k) for f, k in keys]


@move
def dvSide():
    # all the way out to the side: over, long and thin, everything reaching; side and forearm take the grass
    return dive(80)


@move
def dvAhead():
    # flat out after one that is too long. (From right behind only what is wide is seen: he goes at it past his left ear, that shoulder up, his legs wide.)
    return dive(0, air=tweak(AIR_FRONT,
        dict(roll=-0.14, b=(-0.20, -0.06, -0.10), p=(0.13, 0.36, 0.05, 1.1), n=(0.13, 0.44, -0.10, 1.2), l=hand(0.20, 1.12, 0.22), r=hand(0.17, 0.92, 0.30)),
        dict(roll=-0.28, b=(-0.34, -0.12, -0.20), p=(0.17, 0.42, -0.06, 1.25), n=(0.17, 0.40, -0.19, 1.35), l=hand(0.24, 1.20, 0.13), r=hand(0.05, 1.05, 0.26)),
        dict(roll=-0.34, b=(-0.40, -0.14, -0.24), p=(0.20, 0.42, -0.10, 1.35), n=(0.20, 0.35, -0.26, 1.45), eye=(0.35, 1.8, 1.5), l=hand(0.25, 1.23, 0.10), r=hand(-0.10, 1.17, 0.15)),
        dict(roll=-0.24, b=(-0.34, -0.10, -0.16), p=(0.19, 0.42, -0.14, 1.4), n=(0.19, 0.32, -0.27, 1.5), eye=(0.25, 1.7, 1.6), l=hand(0.21, 1.12, 0.14), r=hand(-0.05, 1.06, 0.18)),
        dict(roll=-0.08, b=(-0.30, -0.04, -0.06), p=(0.14, 0.43, -0.14, 1.4), n=(0.15, 0.40, -0.19, 1.45), l=hand(0.15, 1.02, 0.18), r=hand(0.03, 1.00, 0.19))))


@move
def dvDiag():
    # ahead and to the side: over the shoulder
    return dive(42)


@move
def dvScoop():
    # under a low one: he stays down there, skims the grass, and the backs of his hands get under it
    up = dict(f=(-0.25, 0.85, 0.45), p=(-0.15, 0.25, -0.95), e=(1, -0.1, 0.3))
    # (His right shoulder leads and goes in first, so the ball is seen beside him from behind.)
    air = [
        (4.5, dict(h=(0, 0.255, 0.06), lay=1.16, roll=0.16, bow=0.10, b=(-0.10, 0.06, 0.12), p=(0.15, 0.33, 0.05, 1.1), n=(0.13, 0.44, -0.10, 1.2), eye=(-0.3, 1.5, 1.0), l=hand(0.05, 1.00, 0.32, **up), r=hand(0.19, 1.02, 0.29, **up))),
        (8, dict(h=(0, 0.195, 0.05), lay=1.42, roll=0.32, bow=0.0, b=(-0.24, 0.13, 0.22), p=(0.19, 0.40, -0.08, 1.3), n=(0.19, 0.40, -0.18, 1.4), eye=(-0.4, 1.5, 0.9), l=hand(-0.17, 1.05, 0.23, **up), r=hand(0.31, 1.08, 0.17, **up))),
        (11, dict(h=(0, 0.168, 0.03), lay=1.53, roll=0.22, bow=0.02, b=(-0.30, 0.10, 0.14), p=(0.17, 0.41, -0.14, 1.4), n=(0.18, 0.35, -0.25, 1.45), eye=(-0.2, 1.4, 1.1), l=hand(-0.06, 1.04, 0.21, **up), r=hand(0.18, 1.05, 0.19, **up)))]
    return dive(0, at=lambda f: {2: 2.3, 4.5: 5.0}.get(f, f) if f < 13 else {18: 13, 20: 15.5, 22.5: 19, 28: 28}[f], air=air)


def tweak(air, *more):
    return [(f, {**a, **m}) for (f, a), m in zip(air, more)]


@move
def dvOver():
    # over his shoulder: laid out under it with his head thrown back, palms to the sky, one shoulder lower than the other
    sky = dict(f=(-0.2, 0.75, 0.6), p=(-0.2, -0.75, 0.6), e=(0.9, 0.0, 0.45))
    return dive(0, air=tweak(AIR_FRONT,
        dict(roll=0.22, b=(-0.22, 0.05, 0.10), eye=(0.7, 2.6, 1.0), l=hand(0.07, 1.02, 0.34, **sky), r=hand(0.05, 0.94, 0.36, **sky)),
        dict(roll=0.42, b=(-0.38, 0.10, 0.18), eye=(0.7, 2.6, 0.8), n=(0.10, 0.37, -0.24, 1.4), l=hand(0.04, 1.14, 0.29, **sky), r=hand(0.02, 1.10, 0.31, **sky)),
        dict(roll=0.50, b=(-0.44, 0.12, 0.20), eye=(0.6, 2.4, 0.9), n=(0.11, 0.32, -0.29, 1.5), l=hand(0.03, 1.19, 0.25, **sky), r=hand(0.02, 1.18, 0.26, **sky)),
        dict(roll=0.38, b=(-0.38, 0.08, 0.12), eye=(0.3, 1.9, 1.3), n=(0.12, 0.30, -0.29, 1.5), l=hand(0.05, 1.08, 0.24, **sky), r=hand(0.05, 1.05, 0.25, **sky)),
        dict(roll=0.16)))


@move
def dvOne():
    # one hand, as far as it goes; the other arm flies out behind him
    back = lambda x, y, z: ((x, y, z), (0.5, -0.75, -0.3), (-0.2, 0.3, -0.9), (0.6, 0.2, -0.75))
    return dive(80, air=tweak(AIR_SIDE,
        dict(r=((0.34, 0.80, 0.14), (0.7, 0.1, 0.6), (-0.3, -0.8, 0.4), (0.6, -0.2, -0.75))),
        dict(l=hand(0.02, 1.30, 0.12), r=back(0.40, 0.64, -0.02), b=(-0.30, -0.20, -0.06)),
        dict(l=hand(0.0, 1.33, 0.09), r=back(0.40, 0.57, -0.08), b=(-0.34, -0.20, -0.12), p=(0.05, 0.455, -0.02, 1.3), n=(0.17, 0.32, -0.28, 1.5)),
        dict(l=hand(0.04, 1.20, 0.17), r=back(0.38, 0.62, 0.0), b=(-0.24, -0.06, -0.04)),
        dict(r=((0.30, 0.78, 0.16), (-0.2, 0.7, 0.65), (-0.5, -0.1, -0.8), (0.9, -0.2, -0.3)))))


@move
def dvBack():
    # behind him: whips round against his own run and goes out backward for it, over his hip on to his side
    return dive(125, at=lambda f: {2: 2.0, 4.5: 5.6, 7: 8.4}.get(f, f), air=tweak(AIR_SIDE,
        dict(b=(-0.10, -0.08, 0.24), roll=0.10), dict(b=(-0.28, -0.12, 0.42), roll=0.16, n=(0.16, 0.35, 0.10, 1.0)), dict(b=(-0.30, -0.08, 0.40), roll=0.22, n=(0.17, 0.31, 0.14, 0.9)),
        dict(b=(-0.20, 0.02, 0.28), n=(0.17, 0.32, 0.10, 1.0)), dict(b=(-0.06, 0.14, 0.14), n=(0.16, 0.38, 0.0, 1.2))))


@move
def dvTop():
    # out of a jump he is in already: no grass to push off, he folds at the hip, throws his legs up behind him and tips over them
    start = [
        (0, dict(h=(0, 0.480, 0), lay=0.02, way=0.0, roll=0, bow=0.06, b=(-0.06, 0, 0), p=(0.09, 0.40, 0.04, 0.8), n=(0.10, 0.36, -0.14, 1.0), eye=(0, 1.6, 2.0),
                 l=((0.19, 0.80, 0.27), (0.0, 0.8, 0.6), (-0.45, -0.15, 0.88), (1, 0.0, -0.1)), r=((0.19, 0.78, 0.26), (0.0, 0.8, 0.6), (-0.45, -0.15, 0.88), (1, 0.0, -0.1)))),
        (2, dict(h=(0, 0.430, 0.01), lay=0.34, bow=0.22, b=(0.06, 0, 0), p=(0.10, 0.36, -0.06, 1.0), n=(0.11, 0.29, -0.21, 1.2), eye=(0, 1.4, 2.0)))]
    return dive(0, off=start, air=tweak(AIR_FRONT,
        dict(h=(0, 0.350, 0.03), lay=0.94, bow=0.24, b=(-0.04, 0, 0), p=(0.10, 0.30, -0.18, 1.2), n=(0.12, 0.27, -0.25, 1.3)),
        dict(h=(0, 0.300, 0.04), lay=1.32, bow=0.14, b=(-0.20, 0, 0), p=(0.11, 0.30, -0.25, 1.4), n=(0.12, 0.24, -0.33, 1.5)),
        dict(h=(0, 0.262, 0.04), lay=1.52, bow=0.06, b=(-0.30, 0, 0), p=(0.11, 0.35, -0.26, 1.5), n=(0.12, 0.28, -0.33, 1.5)),
        dict(lay=1.62), dict(lay=1.60)))


# A hand's breadth short of it: nothing in his hands, face down, both arms still out there.
FLAT = lambda x, yy, z: ((x, yy, z), (-0.05, 0.93, 0.35), (-0.1, -0.35, 0.93), (1, 0.1, -0.1))
SHORT = {**mix(LAND_FRONT[-1][1], LAND_SIDE[-1][1], 0.15), "way": np.radians(30), "h": (0, 0.118, 0), "lay": 1.55, "roll": 0.06, "b": (-0.06, 0.0, 0.0), "eye": (0.05, 0.62, 1.3), "l": FLAT(0.17, 1.10, 0.10), "r": FLAT(0.20, 1.02, 0.10)}


@move
def dvMiss():
    # everything he has and one arm more: the upper shoulder goes after it, that hand shuts on nothing, and he goes down on his face with his arms out
    shut = dict(f=(-0.5, 0.75, 0.4), p=(-0.75, 0.0, 0.6), e=(1, 0.0, -0.1))
    air = between(AIR_FRONT, AIR_SIDE, 0.375)
    fly = tweak(air,
        dict(l=hand(0.16, 1.02, 0.26)), dict(b=(-0.32, 0.10, 0.20), l=hand(0.17, 1.04, 0.24), r=hand(0.06, 1.24, 0.22), n=(0.14, 0.43, -0.10, 1.4)),
        dict(b=(-0.40, 0.18, 0.32), l=hand(0.19, 1.02, 0.22), r=hand(0.02, 1.33, 0.11), p=(0.08, 0.40, -0.20, 1.4), n=(0.16, 0.455, -0.03, 1.5), eye=(0.1, 1.9, 1.0)),
        dict(b=(-0.26, 0.10, 0.18), l=hand(0.19, 1.03, 0.20), r=hand(0.05, 1.20, 0.18, **shut), p=(0.09, 0.36, -0.26, 1.5), n=(0.17, 0.44, -0.06, 1.5), eye=(0.1, 1.5, 1.0)),
        dict(b=(-0.16, 0.03, 0.06), eye=(0.1, 1.1, 1.2), l=hand(0.18, 1.06, 0.16), r=hand(0.14, 1.10, 0.15, **shut)))
    down = [(18, dict(h=(0, 0.145, 0), lay=1.58, roll=0.10, bow=0.03, b=(-0.14, 0.0, 0.02), p=(0.09, 0.42, -0.16, 1.4), n=(0.13, 0.42, -0.14, 1.4), eye=(0.1, 0.8, 1.2), l=FLAT(0.17, 1.09, 0.14), r=FLAT(0.18, 1.06, 0.14))),
            (20.5, dict(h=(0, 0.110, 0), b=(-0.02, 0, 0), p=(0.09, 0.37, -0.23, 1.4), n=(0.13, 0.35, -0.25, 1.4), eye=(0.05, 0.5, 1.2), l=FLAT(0.17, 1.10, 0.10), r=FLAT(0.19, 1.05, 0.10))),
            (23, dict(h=(0, 0.126, 0), b=(-0.10, 0, 0), p=(0.10, 0.43, -0.08, 1.4), n=(0.13, 0.41, -0.12, 1.4))), (28, SHORT)]
    first = dive(30, only=True)[:2]
    return body(29, first + fly + down).out()


@move
def dgMiss():
    # his fist comes down on the grass, and he looks up after it
    fist = lambda x, yy, z: ((x, yy, z), (-0.2, 0.85, 0.45), (-0.85, -0.1, 0.4), (1, 0.0, -0.5))
    o = lambda **k: {**SHORT, **k}
    return body(60, [(0, SHORT), (9, o(b=(-0.22, 0.04, 0.10), r=fist(0.26, 1.00, -0.06), eye=(0.05, 0.6, 1.2))), (14, o(b=(-0.06, 0.0, 0.0), r=fist(0.21, 1.02, 0.12))), (18, o(b=(-0.10, 0.0, 0.0), r=fist(0.21, 1.02, 0.09))),
                     (34, o(b=(-0.36, 0.02, -0.04), eye=(-0.1, 1.4, 2.0), n=(0.13, 0.36, -0.22, 1.4))), (47, o(b=(-0.16, 0.0, -0.02), eye=(0.0, 0.8, 1.5)))], loop=True).out(loop=True)


@move
def duMiss():
    return rises(30, SHORT, True)


@move
def dqMiss():
    return pops(30, SHORT, True)


# Feet first: on his seat and one thigh, leaning back over it, the ball comes into his lap.
LAP = dict(f=(-0.55, 0.45, 0.70), p=(-0.1, 0.55, -0.80), e=(0.95, -0.3, 0.1))
SEAT = dict(h=(0, 0.125, 0), lay=-0.70, way=0.0, roll=0.0, bow=0.0, splay=1.0, b=(0.36, 0.06, 0.05), p=foot(0.10, 0.070, 0.485, -0.70, -0.95), n=foot(0.02, 0.075, 0.22, -0.70, 1.2), eye=(0, 0.85, 3), l=hand(0.04, 0.72, 0.225, **LAP), r=hand(0.055, 0.68, 0.215, **LAP))


@move
def dvFeet():
    # under it feet first: a low leap with his legs out ahead of him, it comes into his lap, and he sits it out along the grass, one leg folded under
    return body(29, [
        (0, dict(h=(0, 0.455, 0), lay=0.02, way=0.0, roll=0, bow=0.16, splay=0.0, b=(0.12, 0, 0), p=(0.09, 0.36, 0.12, 0.3), n=(0.10, 0.40, -0.06, 0.4), N=(0, 2.0, -0.10, -0.06, 0.7), eye=(0, 0.9, 2.0),
                 l=((0.21, 0.72, 0.21), (-0.05, 0.6, 0.8), (-0.8, -0.2, 0.3), (0.9, -0.15, -0.4)), r=((0.21, 0.70, 0.14), (0.05, 0.5, 0.85), (-0.8, -0.2, 0.3), (0.9, 0.0, -0.4)))),
        (2.5, dict(h=(0, 0.390, -0.02), lay=-0.20, bow=0.0, b=(0.24, 0, 0), p=foot(0.09, 0.27, 0.26, -0.20, 0.0), n=foot(0.12, 0.33, -0.06, -0.20, 0.7), eye=(0, 0.9, 1.6), l=hand(0.14, 0.82, 0.33, **LAP), r=hand(0.15, 0.80, 0.31, **LAP))),
        (5, dict(h=(0, 0.310, -0.03), lay=-0.50, splay=0.3, b=(0.34, 0, 0), p=foot(0.10, 0.17, 0.44, -0.50, -0.5), n=foot(0.10, 0.23, 0.14, -0.50, 0.7), l=hand(0.08, 0.84, 0.38, **LAP), r=hand(0.085, 0.82, 0.37, **LAP))),
        (9, dict(h=(0, 0.250, -0.02), lay=-0.78, splay=0.8, b=(0.42, 0, 0.02), p=foot(0.10, 0.13, 0.485, -0.78, -0.8), n=foot(0.05, 0.17, 0.21, -0.78, 0.9), l=hand(0.05, 0.82, 0.37, **LAP), r=hand(0.055, 0.81, 0.36, **LAP))),
        (14, dict(h=(0, 0.195, -0.01), lay=-0.78, splay=1.0, b=(0.42, 0.02, 0.03), p=foot(0.10, 0.11, 0.485, -0.78, -0.9), n=foot(0.02, 0.13, 0.22, -0.78, 1.1), l=hand(0.04, 0.77, 0.27, **LAP), r=hand(0.05, 0.73, 0.26, **LAP))),
        (18, dict(h=(0, 0.135, 0), lay=-0.74, b=(0.40, 0.03, 0.03), p=foot(0.10, 0.075, 0.485, -0.74, -0.95), n=foot(0.02, 0.075, 0.22, -0.74, 1.2), eye=(0, 0.85, 2.2))),
        (20.5, dict(h=(0, 0.110, 0), lay=-0.84, b=(0.52, 0.04, 0.04), p=foot(0.10, 0.055, 0.485, -0.84, -0.95), n=foot(0.02, 0.055, 0.22, -0.84, 1.2))),
        (23.5, dict(h=(0, 0.130, 0), lay=-0.70, b=(0.36, 0.06, 0.05), p=foot(0.10, 0.075, 0.485, -0.7, -0.95), n=foot(0.02, 0.070, 0.22, -0.7, 1.2))),
        (28, SEAT)]).out()


@move
def dgFeet():
    # sits there leaning back with it, and looks about
    o = lambda h, b, eye: {**SEAT, "h": (0, SEAT["h"][1] + h, 0), "b": tuple(np.add(SEAT["b"], b)), "eye": eye}
    return body(60, [(0, SEAT), (15, o(0.002, (0.05, 0.03, 0.10), (1.0, 0.9, 2.8))), (32, o(0.0, (-0.05, 0.0, -0.08), (-0.9, 0.95, 2.8))), (47, o(0.002, (0.03, 0.04, 0.02), (-0.2, 0.9, 3)))], loop=True).out(loop=True)


@move
def duFeet():
    # his own slide stands him up: over the foot that is under him, and gone
    return body(17, [
        (0, SEAT), (4, dict(h=(0.01, 0.205, 0.05), lay=-0.24, splay=0.55, b=(0.34, 0.04, 0.0), p=foot(0.12, 0.150, 0.36, -0.24, -0.3), n=foot(0.09, 0.155, 0.06, -0.24, 1.0), eye=(0, 0.9, 3), l=((0.40, 0.66, 0.0), (0.4, -0.3, 0.85), (-0.3, -0.9, 0.1), (0.8, 0.5, -0.5)), r=((0.12, 0.86, 0.27), (-0.6, 0.6, 0.5), (-0.3, 0.3, -0.9), (1, -0.1, -0.2)))),
        (8, dict(h=(0.01, 0.305, 0.06), lay=0.12, splay=0.0, bow=0.20, b=(0.46, 0.0, 0.0), p=foot(0.12, 0.255, 0.13, 0.32, 0.0), n=foot(0.16, 0.235, -0.14, 0.32, 0.9))),
        (12, dict(h=(0, 0.385, 0.03), lay=0.22, bow=0.42, b=(0.40, 0, -0.08), p=foot(0.12, 0.32, -0.18, 0.64, 0.6), n=foot(0.15, 0.24, 0.08, 0.64, 0.7), **GO)),
        (16, dict(h=(0, 0.430, 0.03), lay=0.06, bow=0.42, b=(0.32, 0, 0.08), p=foot(0.12, 0.27, -0.30, 0.48, 1.2), n=foot(0.14, 0.375, 0.14, 0.48, 0.0), eye=(0, 0.95, 6), l=((0.21, 0.66, 0.02), (0, 0.4, 0.9), (-0.9, -0.2, 0), (0.8, 0.0, -0.7)), r=GO["r"]))]).out()


def pops(way, from_=None, empty=False):
    """JUMP while he lies there: one push and he is up on both feet, low, and may go anywhere from it."""
    k, y = min(1.0, way / 80), np.radians(way)
    sits = from_ is SEAT
    m = [(0, from_ or lying(way)),
         (4, dict(h=(0, 0.240, -0.02), lay=-0.02 if sits else 0.98, roll=0.25 * k, bow=0.24, b=(0.16, 0, 0), eye=(0, 0.9, 3), l=((0.30, 0.60, 0.16), (0.2, -0.4, 0.9), (-0.4, -0.8, 0.2), PUSH), r=GO["r"],
                  **(dict(splay=0.4, p=foot(0.13, 0.185, 0.28, 0.08, 0.1), n=foot(0.12, 0.185, 0.05, 0.08, 0.9)) if sits else dict(p=(0.11, 0.22, 0.0, 1.0), n=(0.13, 0.22, 0.04, 0.9))))),
         (8, dict(**(dict(splay=0.0) if sits else {}), h=(0, 0.355, 0.0), lay=0.10 if sits else 0.20, roll=0.03 * k, bow=0.36 if sits else 0.44, b=(0.20 if sits else 0.30, 0, 0), p=foot(0.13, 0.310, 0.06, 0.64, 0.1), n=foot(0.15, 0.310, -0.08, 0.64, 0.3), l=((0.30, 0.68, 0.14), (0.2, 0.2, 0.95), (-0.7, -0.6, 0.2), PUSH))),
         (12, dict(h=(0, 0.415, 0.0), lay=0.04, roll=0.0, bow=0.34 if sits else 0.38, b=(0.14 if sits else 0.24, 0, 0), p=foot(0.13, 0.37, 0.06, 0.42, 0.05), n=foot(0.15, 0.37, -0.09, 0.42, 0.3), eye=(0, 0.95, 5)))]
    return body(13, bare(m) if empty else m).out()


@move
def dgBack():
    return stays(125)


@move
def duBack():
    return rises(125)


@move
def dqAhead():
    return pops(0)


@move
def dqSide():
    return pops(80)


@move
def dqDiag():
    return pops(42)


@move
def dqBack():
    return pops(125)


@move
def dqFeet():
    return pops(0, SEAT)


@move
def dgSide():
    return stays(80)


@move
def duSide():
    return rises(80)


@move
def dgAhead():
    return stays(0)


@move
def duAhead():
    return rises(0)


@move
def dgDiag():
    return stays(42)


@move
def duDiag():
    return rises(42)


INFO = dict(
    dvSide=("ctDive", "Dive to the side, both hands"), dgSide=("idKnees", "Lies on his side with it"), duSide=("miss1", "Up off his side and running"),
    dvAhead=("ctDive", "Dive straight ahead"), dgAhead=("idKnees", "Lies on his chest with it"), duAhead=("miss1", "Up off his chest and running"),
    dvDiag=("ctDive", "Dive ahead and to the side"), dgDiag=("idKnees", "Lies half on his side"), duDiag=("miss1", "Up off his shoulder and running"),
    dvScoop=("ctDive", "Dive under a low one"), dvOver=("ctDive", "Dive over his shoulder, laid out"), dvOne=("ctDive", "Dive to the side, one hand"),
    dvBack=("ctDive", "Dive back for one behind him"), dvTop=("ctDive", "Dive out of a jump"), dvMiss=("ctDive", "Dive, a hand's breadth short"), dvFeet=("ctDive", "Slides under it feet first"),
    dgMiss=("idKnees", "Lies there, his fist on the grass"), duMiss=("miss1", "Up with empty hands"), dqMiss=("miss1", "Pops up with empty hands"),
    dgBack=("idKnees", "Lies on his side, turned round"), duBack=("miss1", "Up, round and running"), dgFeet=("idKnees", "Sits on the grass with it"), duFeet=("miss1", "Up out of his slide"),
    dqAhead=("miss1", "Pops up off his chest"), dqSide=("miss1", "Pops up off his side"), dqDiag=("miss1", "Pops up off his shoulder"), dqBack=("miss1", "Pops up and round"), dqFeet=("miss1", "Pops up off his seat"),
)
