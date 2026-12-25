"""The arcade way at the rim and everywhere else: dunks, layups, contests, blocks, rebounds, steals, getting beaten, the spin and
celebrating. What the ball and the hands do at the rim is keyed in rim.py; here he gets an arcade body for it: long hard strides
in, a deep load, big shapes in the air, a landing that sinks and settles. Nothing of a recording is left in it."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import acts, rim
from arcade import BALL
from arcade_lands import LAND_OF
from arcade_moves import FL, OUT, READY, act, free, held, out
from bodymath import *
from hoops import curve
from rim import AFTER, BOTH, OUTR, X, Y, Z, flip


# ── what the empty arm does: always bent, always for something. (How high is for a man standing up straight: `finish` lets it
# come down with him, or in a crouch it would be up by his ears.)
def _free(place, fingers, palm):
    def go(x, u, R, N, E):
        a, b, c = rim._end(x, N, E)
        f = lambda v: (x * v[0], v[1], v[2])
        return [(0, f(place[0])), (R, f(place[1])), (N - 1, (x * 0.22, 0.66, 0.15)), *a], [(0, f(fingers)), (R, f(fingers)), *b], [(0, f(palm)), (R, f(palm)), *c]

    return go


FREE = {
    # a forearm up between the ball and his man
    "shield": _free(((0.18, 0.78, 0.24), (0.18, 0.80, 0.25)), (-0.25, 0.85, 0.45), (0.1, -0.35, 0.95)),
    # low and in front of his hip, palm down, for balance
    "out": _free(((0.25, 0.66, 0.19), (0.27, 0.70, 0.14)), (0.15, 0.25, 0.95), (-0.25, -0.95, 0.2)),
    # open wide, the hand up: look at this
    "wing": _free(((0.27, 0.74, 0.17), (0.32, 0.86, 0.06)), (0.30, 0.88, 0.30), (0.1, -0.25, 0.95)),
    "down": rim.FREE["down"],
}

SLAM = [False]
# (Being made for the core: the packs' own have been gone over one by one.)
CORE = [False]
big = lambda v, k, most=0.62: float(np.clip(v * k, -most, most))
LEGS = {k: ((a[0] * 1.45, a[1] * 1.22 + 0.02, a[2] * 1.45), pa, (b[0] * 1.45, b[1] * 1.22 + 0.02, b[2] * 1.45), pb, o) for k, (a, pa, b, pb, o) in rim.LEGS.items()}


def foot_down(way, first, x, w, z, N, E):
    """A foot as he lands: under him, or where the way he comes down (arcade_lands.py) has it. `first`: the one that is down first."""
    keys = way("near" if first else "far")
    if not keys:
        return [(N - 2, (x * (w - 0.01), 0.07, z), 0.45), (N, (x * w, FL, z), 0), (E, (x * w, FL, z), 0)]
    a = [(t, (x * o, y, f), p) for t, o, y, f, p in keys]
    if a[0][0] >= N:
        a = [(N - 2, (a[0][1][0], max(0.07, a[0][1][1]), a[0][1][2]), max(0.45, a[0][2])), *a]
    return a if a[-1][0] >= E else [*a, (E, *a[-1][1:])]


def strides(m, L, jump, air, land, turn, n, N, w, way):
    """Feet: running in on whichever foot he jumps off, then the shapes in the air (frame, right, toes, left, toes), then down."""
    for s, x in (("n", -1), ("p", 1)):
        keys = []
        t = L if s == jump else L - 6
        last = t
        while t > -8:
            # down in front, through under him, pushed off behind
            keys += [(t - 5.5, (x * 0.09, FL, 0.25), -0.1), (t - 2.7, (x * 0.09, FL, 0.03), 0.0), (t, (x * 0.09, FL + 0.05, -0.20), 0.95), (t + 2.2, (x * 0.10, FL + 0.23, -0.24), 1.2), (t + 4.6, (x * 0.09, FL + 0.17, 0.14), 0.4)]
            t -= 12
        keys = sorted([k for k in keys if k[0] <= last], key=lambda k: k[0])
        i = 1 if s == "n" else 3
        keys += [(a[0], a[i], a[i + 1]) for a in air if a[0] > last + 1]
        z = land[0] if s == "n" else land[1]
        keys += foot_down(way, s == "n", x, w, z, N, n - 1)
        plant(m, s, x, keys, turn, n, L, N)


def plant(m, s, x, keys, turn, n, L, N):
    at = curve([(k[0], k[1]) for k in keys], n)
    pit = curve([(k[0], k[2]) for k in keys], n)[:, 0]
    fly = np.zeros(n)
    fly[L + 1 : N] = 1
    at[:, 1] = np.maximum(at[:, 1], (FL + 0.085 * np.sin(np.clip(pit, 0, 1.2))) * (1 - fly))
    m.place(s, rot(axis(Y, turn), at) + m.h * [1, 0, 1], pit, turn, 0.45)


def finish(C, base, L, Rl, N, E, ball, right, left, legs, hips=(), spine=(), chest=(), at=(), lead="n", ends="snap", rests=None, off="out", look=(0, 1.35, 0.9), land="soft", low=0.475, two=False, own=False, hold=2, still=False, hop=0, down="soft"):
    """Takes what rim.finish takes. `hop`: (off both feet) comes in through the air and lands on that frame. `down`: how he comes down (arcade_lands.py)."""
    n = E + 1
    if SLAM[0]:
        # Cocked early, held there, then all of it at once: what came evenly before the rim comes in the last few frames.
        u = lambda g: (g - L) / (Rl - L)
        late = lambda g: g if not L < g < Rl else L + (Rl - L) * (u(g) * 0.86 if u(g) < 0.56 else 0.48 + 0.52 * ((u(g) - 0.56) / 0.44) ** 0.62)
        ball = [(late(g), (p[0], p[1], p[2] * (1.4 if p[2] < 0 else 1))) for g, p in ball]
        spine, chest = [[(late(k[0]), *k[1:]) for k in ks] for ks in (spine, chest)]
        right, left = [(([(late(k[0]), *k[1:]) for k in v[0]], v[1]) if v else v) for v in (right, left)]
    yaw = [(k[0], k[2]) for k in hips] or [(0, 0)]
    turn = curve(yaw, n)[:, 0]
    bow = curve([(k[0], big(k[1], 1.4)) for k in hips] or [(0, 0)], n)[:, 0]
    tip = curve([(k[0], big(k[3], 1.7)) for k in hips] or [(0, 0)], n)[:, 0]
    path = curve(at, n) if at else np.zeros((n, 3))
    # (Still turning as he lands, he has enough to do.)
    from arcade_lands import LANDS, at as on

    land_ = LANDS[down if down and abs(turn[N:]).max() < 0.05 else "soft"]
    way = lambda k: on(land_.get(k, []), N, E)
    if way("tip"):
        tip = tip + curve([(0, 0), (N - 1, 0), *way("tip")], n)[:, 0]
    if two or still:
        ks = [(0, 0.45, 0.28), (L - 7, 0.44, 0.30), (L - 3, 0.335 if 8 < L <= 10 else 0.42, 0.52 if 8 < L <= 10 else 0.3), (L, 0.545, 0.05)]
    if hop:
        ks = [(0, 0.52, 0.20), (hop * 0.5, 0.70, 0.02), (hop, 0.49, 0.20), (hop + 2.5, 0.37, 0.46), (L, 0.545, 0.05)]
    elif not (two or still):
        ks = [(0, 0.475, 0.30), (L - 7, 0.46, 0.32), (L - 3, 0.375, 0.42), (L, 0.55, 0.0)]
    ks += [(L + 4, 0.562, 0.0), (N - 1, 0.55, 0.06), *[(t_, hy, lean) for t_, hy, _, lean in way("body")]]
    body = curve([(k[0], k[1:]) for k in ks], n)
    back = curve([(0, -0.03), (L, 0), (N, 0), *[(t_, z_) for t_, _, z_, _ in way("body")]], n)[:, 0]
    f = range(n)
    grow = lambda keys: [(k[0], big(k[1], 1.55), big(k[2], 1.3), big(k[3], 1.6)) for k in keys if k[0] < N - 1] or [(0, 0.05, 0, 0)]
    soft = lambda j: [(N, 0.05, 0, 0), *[(k[0], k[j], 0, 0) for k in way("bend")]]
    m = act(n, [(i, path[i, 0], body[i, 0], path[i, 2] + back[i], body[i, 1] + bow[i], turn[i], tip[i]) for i in f], [*grow(spine), *soft(1)], [*grow(chest), *soft(2)], up=(L, N))
    air = []
    for g, name in legs:
        a, pa, b, pb, _ = LEGS[name]
        if lead == "p":
            a, pa, b, pb = flip(b), pb, flip(a), pa
        air.append((g, a, pa, b, pb))
    z = {"soft": (0.05, -0.05), "stag": (0.13, -0.11), "wide": (0.0, 0.0)}[land]
    w = 0.215 if land == "wide" else 0.18
    if two or still:
        for s, x, i, zz in (("n", -1, 1, z[0]), ("p", 1, 3, z[1])):
            plant(m, s, x, [*([(0, (x * 0.12, FL + 0.08, -0.12 + 0.04 * x), 0.9), (hop * 0.5, (x * 0.19, FL + 0.24, -0.10), 0.8), (hop - 1.5, (x * 0.25, FL + 0.08, 0.04), 0.1), (hop, (x * 0.25, FL, 0.02 * x), 0), (hop + 3, (x * 0.25, FL, 0.02 * x), 0)] if hop else [(0, (x * 0.17, FL, 0.03 * x), 0), (L * 0.6, (x * 0.17, FL, 0.03 * x), 0.1)]), (L, (x * 0.15, FL + 0.07, -0.01), 0.95), *[(a[0], a[i], a[i + 1]) for a in air], *foot_down(way, s == "n", x, w, zz, N, E)], turn, n, L, N)
    else:
        strides(m, L, "p" if lead == "n" else "n", air, z, turn, n, N, w, way)
        G, P = fk(m.q, m.h)
        F = feet(G, P)
        m.c[:L] = 0
        for k, s in enumerate("pn"):
            m.c[:L] |= (np.minimum(F[s]["heel"], F[s]["toe"] - 0.0135)[:L] < 0.012).astype(m.c.dtype) << k
    m.c[N:] = 3
    if abs(turn[N:]).max() > 0.05:
        done = [g for g in range(N, n) if abs(turn[g:] - turn[-1]).max() < 0.03]
        m.c[N : done[0] if done else n] = 0
    # The wind-up: the ball swung down past his knee as he sinks, and up with him. (The ones with steps have their own.)
    if L <= 10 and L > 8:
        # (Down in front of him if both hands go up with it; by his knee if one does, and the other lets go of it first.)
        side = 0.0 if left and right and min(left[1], right[1]) > L else -0.17
        if side and left:
            left = (left[0], 0)
        first = ball[0][1]
        rest_ = [(g, p_) for g, p_ in ball if g >= L]
        go_ = np.array(rest_[0][1], float)
        low_ = np.array([side * 1.25, 0.45, 0.16]) if side else np.array([0, 0.47, 0.33])
        way_ = low_ + (go_ - low_) * 0.36
        ball = [(0, first), (L - 8, (first[0] + side * 0.5, min(first[1], 0.52), 0.20)), (L - 5, tuple(low_)), (L - 3, (way_[0], way_[1] - 0.04, max(way_[2], 0.22))), *rest_]
        if not side:
            left, right = [([(0, BOTH, rim.HIPR), (L - 4, BOTH, OUTR), *[k for k in v[0] if k[0] >= L - 1]], v[1]) for v in (left, right)]
        spine = [(0, 0.12, 0, 0), (L - 4, 0.24, side * 1.2, -side * 0.6), *[k for k in spine if k[0] >= L]]
        m.q[:, ID["spine"]] = mul(axis(Y, curve([(0, 0), (L - 4, side * 1.6), (L, 0), (n - 1, 0)], n)[:, 0]), m.q[:, ID["spine"]])
    # the ball swung wider on its way, and let go exactly where it was
    far = lambda g: 1 + 0.12 * np.clip(min(g, Rl - g) / 4, 0, 1)
    # (Bent over it to load, he has it under his chin and not in it.)
    if two or still:
        ball = [(g, (p[0], p[1] - 0.17 if g < L * 0.75 and 0.64 < p[1] < 0.78 else p[1], p[2])) for g, p in ball]
    # (Past his face it is held well out in front of it.)
    out_ = lambda g, p: max(p[2] * far(g), 0.27) if 0.8 < p[1] < 1.12 and p[2] > 0.1 and abs(p[0]) < 0.14 and g < Rl - 3 and abs(turn).max() < 1 else p[2] * far(g)
    m.ballpath([*[(g, (p[0] * far(g), p[1], out_(g, p))) for g, p in ball], (E, ball[-1][1])], Rl)
    if own:
        m.ball = rot(axis(Y, turn), m.ball)
    for s, spec in (("n", right), ("p", left)):
        if not spec:
            continue
        keys, until = spec
        x, fl = (-1, lambda v: v) if s == "n" else (1, flip)
        end = rot(inv(axis(Y, turn[Rl : Rl + 1])), m.ball[Rl][None])[0]
        after = AFTER[ends](end, x, Rl, N, E) if until >= Rl else FREE[off](x, until, Rl, N, E)
        arm = way("right" if s == "n" else "left")
        if arm:
            keep = [[k for k in l if k[0] < N] for l in after]
            last = [] if arm[-1][0] >= E else [(E, READY[0], READY[1], READY[2])]
            after = tuple([*l, *[(k[0], fl(k[j])) for k in [*arm, *last]]] for j, l in enumerate(keep, 1))
        if until < Rl:
            pl = curve(after[0], n)
            pl[:, 1] += np.clip(m.h[:, 1] - 0.55, -0.2, 0.04) * np.clip((N - np.arange(n)) / 4, 0, 1)
            after = ([(i, tuple(pl[i])) for i in range(n)], *after[1:])
        m.carry(s, [(k[0], fl(k[1][0]), fl(k[1][1]), fl(k[2])) for k in keys], until, after, hold if until >= Rl else 4, axis(Y, turn), own)
    if CORE[0]:
        # The ball to the hands that have it, and what is still between them, each hand to the ball.
        sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hoops2"))
        import kit

        kit.settle(m)
    away = np.abs((turn + np.pi) % (2 * np.pi) - np.pi)
    m.head([(0, (0, 1.6, 2.2)), (Rl, look), (N, (0, 1.3, 2)), (E, (0, 1.0, 4))], smooth(0.92 * np.clip((1.9 - away) / 0.8, 0, 1), 1))
    m.steady()
    # (Off both feet, he has stopped to jump: for arcade_dunks.held.)
    return dict(m.done(marks=[0, L, Rl, N, E]), two=bool(two or still))


JUMP = {
    "hang": ((0.13, 0.12, -0.13, 1.1), (0.13, 0.09, -0.08, 1.0)),
    "kick": ((0.12, 0.27, -0.27, 1.2), (0.13, 0.11, 0.02, 0.8)),
    "run": ((0.11, 0.33, 0.24, 0.4), (0.11, 0.18, -0.30, 1.2)),
    "wide": ((0.24, 0.17, -0.03, 0.8), (0.24, 0.17, -0.03, 0.8)),
}


def leap(C, right, left, spine=(), chest=(), legs="hang", hips=None, look=None, T=9, N=17, E=24, L=2):
    n = E + 1
    hp = hips or [(0, 0.2, 0, 0), (L, 0.02, 0, 0), (N, 0.02, 0, 0)]
    yaw, tip = curve([(k[0], k[2] * 1.3) for k in hp], n)[:, 0], curve([(k[0], k[3] * 2) for k in hp], n)[:, 0]
    body = curve([(0, (0.40, -0.07, 0.36)), (L, (0.535, -0.01, 0.05)), (T, (0.562, 0, -0.02)), (N - 1, (0.55, 0, 0.04)), (N + 3, (0.385, -0.085, 0.4)), (E, (0.44, -0.06, 0.28))], n)
    grow = lambda ks, a: [*[(k[0], big(k[1], 1.7), big(k[2], 1.4), big(k[3], 1.8)) for k in (ks or [(0, 0.05, 0, 0)])], (N, 0.05, 0, 0), (N + 3, a, 0, 0), (E, a * 0.6, 0, 0)]
    a, b = JUMP[legs]
    foot = lambda k, z: [(0, 0.18, FL, z, 0), (L, 0.16, FL + 0.07, z, 0.9), (L + 4, *k), (N - 4, *k[:3], k[3] * 0.8), (N - 1, 0.18, 0.06, z, 0.35), (N, 0.2, FL, z, 0), (E, 0.2, FL, z, 0)]
    m = act(n, [(i, 0, body[i, 0], body[i, 1], body[i, 2], yaw[i], tip[i]) for i in range(n)], grow(spine, 0.24), grow(chest, 0.05), right=foot(a, 0.04), left=foot(b, -0.04), up=(L, N))
    m.down = np.where(m.up, 0, body[:, 0] - 0.52)
    hands(m, right, left)
    return out(m, [0, L, T, N, E], look or [(0, (0, 1.4, 1.6)), (N, (0, 1.4, 2)), (E, (0, 1.0, 3))])


def body(C, n, h=0.531, z=-0.024, hips=(), spine=(), chest=(), wide=0.098, stag=0.018, feet=True, out=0.16):
    """Takes what acts.body takes, and makes more of it."""
    k = hips or [(0, h, z, 0.1, 0, 0)]
    low = lambda v: max(0.533 - (0.533 - v) * 1.7 - 0.025, min(v, 0.36))
    k = [(a[0], 0, low(a[1]), a[2] * 1.5 - 0.02, big(a[3], 1.3), a[4] * 1.4, big(a[5], 1.5)) for a in k]
    grow = lambda ks: [(a[0], big(a[1], 1.6), big(a[2], 1.4), big(a[3], 1.7)) for a in ks]
    m = act(n, k, grow(spine or [(0, 0.08, 0, 0)]), grow(chest or [(0, 0.04, 0, 0)]), wide=max(0.17, wide * 1.4), stag=max(0.04, stag))
    m.down = m.h[:, 1] - curve([(a[0], a[1]) for a in (hips or [(0, h)])], n)[:, 0]
    return m


def hands(m, right, left="same"):
    """The same places, thrown a little wider, going down with him."""
    for s, keys in (("n", right), ("p", right if isinstance(left, str) else left)):
        f = flip if s == "p" else (lambda v: v)
        wide = lambda p: (p[0] * (1.28 if p[0] < -0.14 else 1.0), p[1], p[2] * 1.12)
        at = curve([(k, f(wide(v[0]))) for k, v in keys], m.n)
        at[:, 1] = np.maximum(at[:, 1] + m.down, 0.06)
        m.arm(s, at, rim.turns([(k, f(v[1]), f(v[2])) for k, v in keys], m.n), curve([(k, f(v[3])) for k, v in keys], m.n))
    return m


def spin(C):
    """Seat into his man, ball tight, whipped all the way round and out low. (The app turns nothing: it is all here.)"""
    n = len(C["spin"]["q"])
    f = rot(C["spin"]["q"][:, 0], [0, 0, 1.0])
    y = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    way = np.sign(y[-1] - y[0]) * 2 * np.pi
    e = n - 1
    t = lambda u: way * u
    m = act(n, [(0, 0, 0.42, -0.06, 0.30, 0, 0), (e * 0.2, 0, 0.375, -0.05, 0.34, t(0.08), 0), (e * 0.55, 0, 0.385, -0.03, 0.30, t(0.6), 0), (e * 0.8, 0, 0.40, 0, 0.36, t(0.97), 0), (e, 0, 0.42, -0.02, 0.36, t(1), 0)], [(0, 0.14, 0, 0), (e * 0.5, 0.22, 0.2 * np.sign(way), 0), (e, 0.16, 0, 0)],
        right=[(0, 0.2, FL, -0.06, 0), (e * 0.16, 0.2, FL + 0.02, -0.06, 0.6), (e * 0.45, 0.15, 0.15, 0.02, 0.6), (e * 0.78, 0.18, FL, 0.12, 0), (e, 0.18, FL, 0.0, 0)], left=[(0, 0.2, FL, 0.08, 0), (e * 0.16, 0.12, FL + 0.01, 0.03, 0.3), (e * 0.55, 0.05, FL + 0.02, 0.0, 0.5), (e * 0.8, 0.14, 0.11, -0.10, 0.8), (e, 0.2, 0.07, -0.16, 0.7)])
    hold = ((-0.24, 0.58, 0.16), (0.2, -0.3, 0.9), (0.6, -0.75, 0.0), (-0.8, -0.1, -0.6))
    tuck = ((-0.12, 0.70, 0.22), (0.7, 0.3, 0.6), (0.4, 0.0, -0.9), (-0.8, -0.6, 0.0))
    free(m, "n", [(0, hold), (e, hold)])
    free(m, "p", [(0, READY), (e * 0.4, tuck), (e * 0.75, OUT), (e, READY)])
    m.steady()
    # (Round on the one foot under him: a foot is only down while it stands still.)
    m.footing(0.16)
    return m.done()


def cheers():
    """The ones he does most, made for this size."""
    o = {}
    st = (0, 0, 0.46, -0.04, 0.2, 0, 0)
    lk = (0, (0, 1.0, 4))
    fist = lambda x, y, z, f, p, e=(-0.85, -0.45, 0): ((x, y, z), f, p, e)
    crouch = fist(-0.10, 0.62, 0.28, (0.6, -0.3, 0.7), (0.3, -0.5, -0.8), (-0.9, -0.3, -0.2))

    def e(name, n, hips, spine, chest, right, left="same", look=(lk,), feet=(None, None), **k):
        m = act(n, hips, spine, chest, right=feet[0], left=feet[1], **k)
        free(m, "n", right)
        free(m, "p", right if isinstance(left, str) else left)
        m.head(list(look), 0.95)
        m.steady()
        o[name] = m.done()

    # folds up small, then rips both arms open
    fx = fist(-0.31, 0.97, 0.03, (0.35, 0.9, -0.1), (0.8, -0.3, 0.3))
    fy = fist(-0.27, 1.00, 0.02, (0.45, 0.85, -0.2), (0.8, -0.4, 0.3))
    e("e_flex", 46, [st, (8, 0, 0.36, -0.10, 0.5, 0, 0), (14, 0, 0.45, -0.02, -0.04, 0, 0), (17, 0, 0.42, -0.03, 0.0, 0, 0), (34, 0, 0.43, -0.03, 0.0, 0, 0), (45, *st[1:])], [(0, 0.12, 0, 0), (8, 0.45, 0, 0), (14, -0.24, 0, 0), (34, -0.18, 0, 0), (45, 0.12, 0, 0)], [(0, 0.04, 0, 0), (8, 0.15, 0, 0), (14, -0.16, 0, 0), (34, -0.12, 0, 0), (45, 0.04, 0, 0)],
        [(0, READY), (8, crouch), (14, fx), (19, fy), (24, fx), (29, fy), (35, fx), (45, READY)], look=[lk, (8, (0, 0.5, 2)), (15, (0, 1.3, 3)), (34, (0, 1.3, 3)), (45, lk[1])], wide=0.23)
    ro = ((-0.36, 0.60, -0.02), (-0.5, -0.65, 0.5), (0.3, 0.2, 0.93), (-0.75, 0.0, -0.6))
    e("e_roar", 44, [st, (8, 0, 0.36, -0.10, 0.52, 0, 0), (13, 0, 0.46, 0.0, -0.08, 0, 0), (17, 0, 0.42, -0.01, -0.04, 0, 0), (33, 0, 0.43, -0.01, -0.02, 0, 0), (43, *st[1:])], [(0, 0.12, 0, 0), (8, 0.45, 0, 0), (13, -0.34, 0, 0), (33, -0.26, 0, 0), (43, 0.12, 0, 0)], [(0, 0.04, 0, 0), (13, -0.2, 0, 0), (33, -0.16, 0, 0), (43, 0.04, 0, 0)],
        [(0, READY), (8, crouch), (14, ro), (18, ((-0.38, 0.66, -0.05), *ro[1:])), (23, ro), (28, ((-0.38, 0.65, -0.05), *ro[1:])), (33, ro), (43, READY)], look=[lk, (8, (0, 0.5, 2)), (14, (0, 2.2, 3)), (33, (0, 1.8, 3)), (43, lk[1])], wide=0.24)
    pu, pd = fist(-0.24, 1.08, 0.16, (0.1, 0.95, 0.2), (0.95, 0.1, 0)), fist(-0.25, 0.60, 0.10, (0.1, 0.35, 0.93), (0.95, 0, 0), (-0.6, -0.2, -0.8))
    e("e_pump", 40, [st, (7, 0, 0.52, -0.02, 0.0, 0.15, 0), (11, 0, 0.38, -0.07, 0.34, -0.2, 0), (17, 0, 0.50, -0.02, 0.05, 0.15, 0), (21, 0, 0.375, -0.07, 0.36, -0.2, 0), (28, 0, 0.39, -0.07, 0.32, -0.15, 0), (39, *st[1:])], [(0, 0.12, 0, 0), (7, -0.12, 0.15, 0), (11, 0.32, -0.2, 0), (17, -0.08, 0.15, 0), (21, 0.34, -0.2, 0), (28, 0.28, -0.15, 0), (39, 0.12, 0, 0)], [(0, 0.04, 0, 0)],
        [(0, READY), (7, pu), (11, pd), (17, pu), (21, pd), (28, pd), (39, READY)], [(0, READY), (11, pd), (28, pd), (39, READY)], wide=0.21, stag=0.09)
    up = fist(-0.20, 1.12, 0.06, (0.05, 0.98, 0.1), (0.9, 0, 0.4), (-0.85, -0.3, 0))
    # a hop with it, fist to the roof
    hop = lambda z: [(0, 0.18, FL, z, 0), (9, 0.16, FL + 0.07, z, 0.9), (13, 0.14, 0.27, z - 0.16, 1.1), (18, 0.18, 0.09, z, 0.4), (20, 0.2, FL, z, 0), (39, 0.18, FL, z, 0)]
    e("e_fist", 40, [st, (6, 0, 0.37, -0.08, 0.42, 0, 0), (10, 0, 0.55, 0, 0.0, 0, 0), (14, 0, 0.62, 0, -0.06, 0, 0.1), (19, 0, 0.53, 0, 0.05, 0, 0.05), (23, 0, 0.42, -0.06, 0.25, 0, 0), (39, *st[1:])], [(0, 0.12, 0, 0), (6, 0.3, 0, 0), (13, -0.16, 0, 0.1), (24, 0.05, 0, 0.05), (39, 0.12, 0, 0)], [(0, 0.04, 0, 0)],
        [(0, READY), (6, crouch), (12, up), (28, up), (39, READY)], [(0, READY), (6, OUT), (13, ((-0.35, 0.75, -0.08), *OUT[1:])), (28, OUT), (39, READY)], feet=(hop(0.04), hop(-0.04)))
    cp, co = ((-0.05, 0.79, 0.15), (0.9, 0.35, 0.1), (0.1, -0.1, -0.98), (-0.9, -0.35, 0.1)), ((-0.26, 0.90, 0.24), (0.55, 0.7, 0.3), (0.5, -0.2, -0.85), (-0.9, -0.3, 0.1))
    e("e_chest", 42, [st, (7, 0, 0.44, -0.02, 0.05, -0.2, 0), (11, 0, 0.42, -0.04, 0.0, 0.12, 0), (15, 0, 0.44, -0.02, 0.05, -0.2, 0), (19, 0, 0.42, -0.04, 0.0, 0.12, 0), (28, 0, 0.44, -0.03, 0.0, 0.05, 0), (41, *st[1:])], [(0, 0.12, 0, 0), (8, 0.02, -0.15, 0), (11, -0.14, 0.1, 0), (28, -0.14, 0.05, 0), (41, 0.12, 0, 0)], [(0, 0.04, 0, 0)],
        [(0, READY), (7, co), (11, cp), (15, co), (19, cp), (28, cp), (41, READY)], [(0, READY), (11, OUT), (28, OUT), (41, READY)], look=[lk, (11, (0, 1.3, 4)), (28, (0, 1.3, 4)), (41, lk[1])], wide=0.21)
    th = ((-0.26, 1.10, 0.05), (-0.05, 1, 0.05), (0, 0, 1), (-0.85, -0.3, 0))
    e("e_three", 54, [st, (8, 0, 0.42, -0.06, 0.3, 0, 0), (15, 0, 0.51, 0, 0.0, 0, 0.12), (40, 0, 0.51, 0, 0.0, 0, 0.12), (53, *st[1:])], [(0, 0.12, 0, 0), (15, -0.12, 0, 0.12), (40, -0.1, 0, 0.12), (53, 0.12, 0, 0)], [(0, 0.04, 0, 0)],
        [(0, READY), (9, ((-0.27, 0.8, 0.27), (0, 0.8, 0.6), (0.3, -0.4, 0.85), (-0.8, -0.5, 0))), (15, th), (22, ((-0.28, 1.06, 0.07), *th[1:])), (29, th), (41, th), (53, READY)], [(0, READY), (15, OUT), (40, OUT), (53, READY)], look=[lk, (16, (0, 1.4, 4)), (40, (0, 1.4, 4)), (53, lk[1])], wide=0.2)
    return o


def spec(C, base, **k):
    """Said first, drawn once its name is known: what he lands like goes by which it is."""
    return k


def mended_dunks():
    """rim.py's, on the same marks, where the arcade man's thick arms and body need them drawn otherwise."""
    from rim import BOTHUP, COCK, FARR, HIPR, SIDE, SLAM as DOWN, UPR

    o = {}
    # (Round the outside with his elbow away from his ribs.)
    o["d_round"] = spec(None, None, L=10, Rl=19, N=30, E=41, two=True, ball=[(0, (-0.04, 0.55, 0.2)), (5, (-0.12, 0.5, 0.17)), (10, (-0.32, 0.64, 0.10)), (13, (-0.42, 0.86, 0.02)), (15, (-0.37, 1.04, -0.02)), (17, (-0.2, 1.18, 0.06)), (19, (-0.05, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (10, ((0.1, -0.7, -0.7), (-0.4, -0.8, 0.3)), (-0.95, 0.1, -0.2)), (13, ((0.1, -1, 0), (-0.98, 0.0, 0.1)), (-0.5, -0.3, -0.8)), (15, ((-0.45, -0.85, -0.1), (-0.8, 0.6, 0.0)), (-0.4, -0.5, -0.7)), (17, ((-0.75, 0.1, -0.6), (-0.1, 0.98, 0.2)), (-0.6, -0.2, -0.7)), (19, ((-0.4, 0.62, -0.66), (0.35, 0.75, 0.6)), (-0.8, 0, -0.5))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 0),
        legs=[(14, "frog"), (18, "frog"), (24, "long")], off="shield", spine=[(0, 0.2, 0, 0), (10, 0.05, -0.1, 0.1), (14, -0.08, -0.1, 0.2), (19, 0.12, 0.1, -0.05), (22, 0.24, 0.1, 0)], chest=[(0, 0.05, 0, 0), (10, 0, -0.3, 0.05), (14, -0.08, -0.45, 0.1), (19, 0.1, 0.35, 0)], land="wide", low=0.45)
    # (Up from where hands can be: he is still down in his jump.)
    o["d_oop"] = spec(None, None, L=8, Rl=17, N=28, E=39, two=True, ball=[(0, (-0.02, 0.82, 0.18)), (5, (-0.02, 0.86, 0.17)), (8, (-0.02, 1.04, 0.16)), (10, (-0.05, 1.15, 0.12)), (13, (-0.15, 1.12, -0.05)), (15, (-0.12, 1.16, 0.04)), (17, (-0.05, 1.12, 0.215))],
        right=([(0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, 0, 0.2)), (13, COCK, UPR), (17, DOWN, FARR)], 17), left=([(0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, 0, 0.2))], 9),
        legs=[(11, "glide"), (15, "bent"), (18, "trail"), (23, "swing")], spine=[(0, 0, 0, 0), (8, -0.1, 0, 0), (13, -0.28, 0, 0), (17, 0.18, 0, 0), (20, 0.28, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.14, -0.35, 0), (17, 0.14, 0.28, 0)], off="wing", land="soft")
    return o


def mended_layups():
    from rim import BOTHUP, HIPR, LOAD, PUSH, SIDE, TRAY, WAITER

    o = {}
    o["l_quick"] = spec(None, None, L=10, Rl=17, N=27, E=37, lead="p", ends="up", ball=[(0, (-0.1, 0.56, 0.18)), (5, (-0.13, 0.66, 0.17)), (10, (-0.18, 0.88, 0.17)), (13, (-0.18, 1.02, 0.2)), (17, (-0.12, 1.12, 0.27))],
        right=([(0, SIDE, HIPR), (10, ((-0.5, -0.85, -0.2), (0, 0.4, 0.9)), (-0.6, -0.8, 0)), (13, ((-0.3, -0.8, -0.5), (0, 0.8, 0.5)), (-0.5, -0.8, 0.3)), (17, ((-0.1, -0.5, -0.86), (0, 0.9, 0.3)), (-0.5, -0.7, 0.4))], 17), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 0), off="out",
        legs=[(13, "glide"), (17, "knee"), (22, "long")], hips=[(0, 0, 0, 0), (10, 0.05, 0.25, 0), (17, 0.02, 0.5, -0.05), (27, 0, 0, 0), (37, 0, 0, 0)], spine=[(0, 0.08, 0, 0), (10, 0.06, 0, 0), (17, 0.0, 0.1, -0.1)], chest=[(0, 0, 0, 0), (17, 0, 0.2, -0.08)], land="stag")
    # (Both hands keep up with it: it goes no faster than they can while he is down in his jump.)
    up = [(0, BOTH, (-0.9, -0.4, -0.2)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (12, BOTHUP, (-0.9, -0.5, 0.1))]
    o["l_under"] = spec(None, None, L=10, Rl=20, N=31, E=42, lead="n", hold=3, ends="roll", ball=[(0, (0, 0.56, 0.2)), (10, (-0.05, 0.90, 0.24)), (12, (-0.06, 1.00, 0.22)), (15, (0.04, 0.74, 0.29)), (17, (0.12, 0.78, 0.32)), (20, (0.12, 1.0, 0.33))],
        right=([*up, (15, BOTH, (-0.8, -0.5, 0.0)), (17, ((-0.25, -0.95, -0.1), (0.35, 0.1, 0.93)), (-0.6, -0.7, 0.3)), (20, ((0, -0.95, -0.3), (0.1, 0.35, 0.93)), (-0.4, -0.9, 0.2))], 20), left=([*up, (14, BOTH, (-0.8, -0.5, -0.3))], 14), off="out",
        legs=[(13, "knee"), (17, "tuck"), (21, "glide"), (26, "long")], spine=[(0, 0.1, 0, 0), (12, -0.12, 0, 0), (16, 0.2, 0.05, -0.05), (20, -0.02, 0, -0.08)], chest=[(0, 0, 0, 0), (12, -0.06, 0, 0), (16, 0.1, 0.1, 0), (20, 0, 0.2, 0)], land="stag")
    o["l_power"] = spec(None, None, L=10, Rl=18, N=28, E=39, two=True, hold=3, ends="up", ball=[(0, (0, 0.60, 0.2)), (10, (-0.03, 0.88, 0.22)), (14, (-0.09, 1.05, 0.16)), (18, (-0.1, 1.165, 0.19))],
        right=([(0, BOTH, (-0.9, -0.4, -0.2)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, WAITER, (-0.5, -0.5, 0.7)), (18, PUSH, (-0.4, -0.4, 0.8))], 18), left=([(0, BOTH, (-0.9, -0.4, -0.2)), (10, BOTHUP, (-0.9, -0.5, 0.1))], 11), off="shield",
        legs=[(14, "bent"), (18, "long"), (23, "long")], spine=[(0, 0.2, 0, 0), (12, -0.04, 0, 0.06), (18, -0.06, 0, 0.04)], chest=[(0, 0.05, 0, 0), (18, -0.02, 0.22, 0)], land="wide", low=0.45)
    o["l_switch"] = spec(None, None, L=10, Rl=20, N=31, E=42, lead="n", hold=3, ends="roll", ball=[(0, (-0.02, 0.56, 0.2)), (10, (-0.12, 0.88, 0.23)), (12, (-0.10, 0.94, 0.26)), (15, (0.06, 0.82, 0.28)), (17, (0.15, 0.80, 0.27)), (20, (0.12, 1.04, 0.3))],
        right=([*up, (14, BOTH, OUTR)], 14), left=([*up, (15, BOTH, OUTR), (17, TRAY, (-0.6, -0.8, 0)), (20, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.4, -0.9, 0.1))], 20), off="out",
        legs=[(13, "high"), (17, "glide"), (21, "knee"), (26, "long")], hips=[(0, 0, 0, 0), (12, 0, -0.15, 0.05), (18, 0, 0.12, -0.08), (31, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, 0, -0.08, 0.05), (18, 0.02, 0.1, -0.08)], chest=[(0, 0, 0, 0), (12, 0, -0.12, 0), (20, -0.02, -0.25, 0)], land="stag")
    return o


def make(C):
    keep = rim.finish, rim.rest, acts.body, acts.leap, acts.hands, acts.READY, acts.REST
    rim.finish, acts.body, acts.leap, acts.hands, acts.READY = spec, body, leap, hands, ((-0.21, 0.66, 0.2), *READY[1:])
    # (At the end of a move his hands come up to ready, not down by his sides.)
    rim.rest = lambda x: (flip(READY[0]) if x > 0 else READY[0], flip(READY[1]) if x > 0 else READY[1], flip(READY[2]) if x > 0 else READY[2])
    acts.REST = ((-0.21, 0.62, 0.17), *READY[1:])
    try:
        SLAM[0] = CORE[0] = True
        o = {k: finish(C, None, down=LAND_OF.get(k), **v) for k, v in {**rim.dunks(C), **mended_dunks()}.items()}
        SLAM[0] = False
        o = {**o, **{k: finish(C, None, down=LAND_OF.get(k), **v) for k, v in {**rim.layups(C), **mended_layups()}.items()}, **acts.air(C), **acts.floor_d(C), **acts.cheers(C)}
    finally:
        SLAM[0] = CORE[0] = False
        rim.finish, rim.rest, acts.body, acts.leap, acts.hands, acts.READY, acts.REST = keep
    was = {k: o[k].get("marks") for k in o}
    o.update(cheers())
    for k in ("h_up", "h_box"):
        o.pop(k)
    for k, v in was.items():
        if v and k in o and "marks" not in o[k]:
            o[k]["marks"] = v
    return {**o, "spin": spin(C)}
