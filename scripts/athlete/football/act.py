"""Arcade acting: big poses, snapped into, overshot and settled (docs/arcade-style.md). A move is a few whole-body poses on a
clock. Between them he goes fast in and slow out, and every part is on a spring, chest after hips, arms after chest, head
last, so nothing starts or stops all at once. Feet are never on springs: a planted foot is planted.

A pose is a dict; what a pose doesn't say stays as it was.
  h = hips (left, up, ahead)        t = his whole trunk (bow, tip to his right, turn to his left)
  b = chest against hips, the same  p / n = left and right ankle (left, up, ahead, toes down, turned out)
  l / r = left and right hand on a man standing straight (out, up, ahead)   lf rf / lp rp / le re = fingers, palm, elbow
  L / R = a hand in his own space instead (for the grass, a knee)            eye = what he looks at      e = how he gets there
Right-side things are given as if they were on the left (out is always out)."""
from phys import *
from hoops import wave

DEF = dict(h=(0, 0.50, 0), t=(0.12, 0, 0), b=(0.12, 0, 0), p=(0.13, ANK, 0.0, 0, 0.2), n=(0.13, ANK, 0.0, 0, 0.2),
           l=(0.22, 0.62, 0.14), r=(0.22, 0.62, 0.14), lf=(0, 0.1, 1), rf=(0, 0.1, 1), lp=(-0.9, -0.3, 0), rp=(-0.9, -0.3, 0), le=(0.7, -0.3, -0.6), re=(0.7, -0.3, -0.6), eye=(0, 0.85, 5))
# how stiff each part is (turns a second) and how much it is damped (under 1 = it overshoots)
SPRING = dict(h=(4.6, 0.62), t=(4.4, 0.60), b=(3.6, 0.52), l=(4.0, 0.50), r=(4.0, 0.50), lf=(3.6, 0.6), rf=(3.6, 0.6), lp=(4, 0.8), rp=(4, 0.8), le=(3.6, 0.8), re=(3.6, 0.8), eye=(3.6, 0.7))
EASE = dict(snap=lambda u: 1 - (1 - u) ** 3, io=lambda u: u * u * (3 - 2 * u), inn=lambda u: u**2.4, lin=lambda u: u, hit=lambda u: 1 - (1 - u) ** 5)


def spring(x, f, z, loop=False, r=8):
    """Follows x like a weight on a spring."""
    w = 2 * np.pi * f
    n, dt = len(x), 1 / 30 / r
    y, v = x[0].astype(float).copy(), np.zeros(x.shape[1])
    out = np.zeros_like(x, float)
    for turn_ in range(3 if loop else 1):
        for i in range(n):
            a, b = x[i - 1] if i or loop else x[0], x[i]
            for s in range(r):
                g = a + (b - a) * (s + 1) / r
                v += (w * w * (g - y) - 2 * z * w * v) * dt
                y = y + v * dt
            out[i] = y
    return out


def act(n, keys, vel=None, loop=False, soft=1.0, yaw=0.0, knees=0.16, tight=1.0, hold=None, start=(0, 0), plan=None, every=9.0, lift=None, wide=0.09, feet=()):
    """keys = [(frame, pose)…]. vel = (forward, left) keys if he is on the move: feet are then places in the world as he stands
    at that key, and stay there; or give a footfall plan as kit.py has it (and `feet`, set_foot by hand on top). soft < 1 = calmer springs. tight > 1 = stiffer."""
    m = Man(n, *(vel or (0.0, 0.0)), yaw, start)
    ch = {k: [] for k in DEF}
    cur = dict(DEF)
    for f, p in keys:
        assert set(p) <= set(DEF) | {"L", "R", "e", "free"}, set(p) - set(DEF)
        cur = {**cur, **p}
        for k in DEF:
            ch[k].append((f, np.array(cur[k], float), cur.get("e", "snap")))
    T = {}
    for k, ks in ch.items():
        x = np.zeros((n, len(ks[0][1])))
        for i in range(n):
            j = max(0, sum(1 for a in ks if a[0] <= i) - 1)
            a = ks[j]
            if j + 1 == len(ks):
                x[i] = a[1]
                continue
            c = ks[j + 1]
            x[i] = a[1] + (c[1] - a[1]) * EASE[c[2]]((i - a[0]) / (c[0] - a[0]))
        T[k] = x
    for k, (f, z) in SPRING.items():
        T[k] = spring(T[k], f * tight, 1 - (1 - z) * soft, loop)
    # feet: from place to place, off the grass on the way
    m.c[:] = 0
    if plan is not None:
        m.steps(plan, every=every, lift=lift, wide=wide)
    for k, s in enumerate("pn" if plan is None else ""):
        ks = ch[s]
        x, a = SGN[s], np.zeros((n, 3))
        pit, yw = np.zeros(n), np.zeros(n)
        w = lambda q: place(m, q[0], np.array([x * q[1][0], q[1][1], q[1][2]])) if vel else np.array([x * q[1][0], q[1][1], q[1][2]])
        W = [w(q) for q in ks]
        for i in range(n):
            j = max(0, sum(1 for q in ks if q[0] <= i) - 1)
            if j + 1 == len(ks):
                a[i], pit[i], yw[i] = W[j], ks[j][1][3], x * ks[j][1][4]
                on = ks[j][1][1] < ANK + 0.02
            else:
                c = ks[j + 1]
                u = (i - ks[j][0]) / (c[0] - ks[j][0])
                far = np.linalg.norm((W[j + 1] - W[j])[[0, 2]])
                g = EASE["io"](u) if far > 0.01 else EASE[c[2]](u)
                a[i] = W[j] + (W[j + 1] - W[j]) * g
                if far > 0.02:
                    a[i, 1] += min(0.17, 0.05 + 0.35 * far) * np.sin(np.pi * u)
                pit[i] = ks[j][1][3] + (c[1][3] - ks[j][1][3]) * g + (0.5 * np.sin(np.pi * u) if far > 0.02 else 0)
                yw[i] = x * (ks[j][1][4] + (c[1][4] - ks[j][1][4]) * g)
                on = far <= 0.02 and max(ks[j][1][1], c[1][1]) < ANK + 0.05
            if on:
                m.c[i] |= 1 << k
        # (A heel that comes up turns about the toes: they stay where they are.)
        up_ = np.maximum(pit, 0)
        a = a + rot(axis(Y, yw if not vel else m.yaw + yw), TOE - rot(axis(X, up_), np.tile(TOE, (n, 1)))) * np.where(a[:, 1:2] < ANK + 0.09, 1, np.clip((0.2 - a[:, 1:2]) / 0.11, 0, 1))
        m.ank[s] = a if vel else rot(axis(Y, m.yaw), a) + np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1)
        m.pit[s], m.fyaw[s] = pit, m.yaw + yw
    m.h = T["h"].copy()
    m.q[:, 0] = mul(axis(Y, T["t"][:, 2]), mul(axis(Z, T["t"][:, 1]), axis(X, T["t"][:, 0])))
    for b, w in (("spine", 0.5), ("chest", 0.5)):
        m.q[:, I(b)] = mul(axis(Y, T["b"][:, 2] * w), mul(axis(Z, T["b"][:, 1] * w), axis(X, T["b"][:, 0] * w)))
    for f_ in feet:
        m.set_foot(*f_)
    m.legs(knees, 0.992)
    for s, a, f, q, o in (("p", "l", "lf", "lp", "le"), ("n", "r", "rf", "rp", "re")):
        x = np.array([SGN[s], 1, 1])
        m.arm(s, T[a] * x, norm(T[f] * x), norm(T[q] * x), T[o] * x)
    for f_, p in keys:
        for K_, s in (("L", "p"), ("R", "n")):
            if K_ in p:  # (place, fingers, palm, elbow, from, to) in his own space
                at_, fi, pa, el, a, b = p[K_]
                x = np.array([SGN[s], 1, 1])
                w = [(a - min(6, a), 0), (a, 1), (b, 1), (b + 6, 0)] if a > 0 else ([(0, 1), (b, 1), (b + 4, 0)] if b < n else [(0, 1)])
                m.hand(s, [(0, tuple(np.array(at_) * x))], [(0, tuple(np.array(fi, float) * x))], [(0, tuple(np.array(pa, float) * x))], [(0, tuple(np.array(el, float) * x))], w)
    m.head([(i, tuple(T["eye"][i])) for i in range(n)], 0.9)
    return m


def place(m, t, v):
    """A place in his own space at frame t, in the world."""
    P, y = at(m.P, t), at(m.yaw, t)
    c, s = np.cos(y), np.sin(y)
    return np.array([P[0] + c * v[0] + s * v[2], v[1], P[1] - s * v[0] + c * v[2]])


def loops(n, f, **k):
    """A pose for every frame of something that goes round. f(a) gives it for a = 0 … 2π."""
    m = act(n, [(i, f(2 * np.pi * i / n)) for i in range(n)], loop=True, **{"soft": 0.5, "tight": 1.6, **k})
    return m


def ground(z, x=0.0, y=0.066):
    return ((x, y, z), (0, -0.95, 0.25), (-0.9, 0, -0.4), (0.7, 0.3, -0.4))


def knee(m, s, up=0.35):
    """A hand planted on its own knee."""
    x = SGN[s]
    G, W = fk(m.q, m.h)
    a, b = W[:, I("thigh" + s)], W[:, I("shin" + s)]
    d = norm(b - a)
    fr = norm(np.cross(d, np.tile([1.0, 0, 0], (m.n, 1))))
    fr = np.where(fr[:, 1:2] < 0, -fr, fr)
    p = a + (b - a) * (1 - up) + fr * 0.075 - d * 0.05 + np.array([x * 0.012, 0, 0])
    return m.hand(s, p, norm(d + np.array([-x * 0.5, 0, 0.1])), -fr, [(0, (x * 1.0, 0.25, -0.1))])
