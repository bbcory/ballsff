"""Basketball's own moves: recorded legs and bodies, with arms, hands and the ball made together on one clock.
Places are in heights: +x his left, +y up, +z the way he faces. Frames are 30 a second. Everyone here is right-handed.
A move's `marks` are the frames the game steers by: start, feet leaving the floor, ball leaving the hand, landing, end."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from clean import fix

R = 0.0605  # the ball


def curve(keys, n):
    """Smooth through keys (frame, value…) without overshooting."""
    t = np.array([k[0] for k in keys], float)
    v = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in keys])
    x = np.arange(n, dtype=float)
    if len(t) == 1:
        return np.repeat(v, n, 0)
    h, d = np.diff(t)[:, None], np.diff(v, axis=0) / np.diff(t)[:, None]
    m = np.zeros_like(v)
    if len(t) > 2:
        a, b = d[:-1], d[1:]
        ok = a * b > 0
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        m[1:-1] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    i = np.clip(np.searchsorted(t, x, "right") - 1, 0, len(t) - 2)
    u = np.clip((x - t[i]) / (t[i + 1] - t[i]), 0, 1)[:, None]
    H = h[i]
    return v[i] * (2 * u**3 - 3 * u**2 + 1) + m[i] * H * (u**3 - 2 * u**2 + u) + v[i + 1] * (3 * u**2 - 2 * u**3) + m[i + 1] * H * (u**3 - u**2)


ALONG = {s: norm(JP[ID["fing" + s]] - JP[ID["hand" + s]]) for s in "pn"}
PALM = {s: norm(np.cross([0, 0, -1.0 if ALONG[s][0] > 0 else 1.0], ALONG[s])) for s in "pn"}


def frame(f, p):
    p = norm(p - f * (p * f).sum(-1, keepdims=True))
    return np.stack([f, p, np.cross(f, p)], -1)


def quat(m):
    """Matrices to turns."""
    k = np.stack([m[:, 0, 0] - m[:, 1, 1] - m[:, 2, 2], m[:, 1, 1] - m[:, 0, 0] - m[:, 2, 2], m[:, 2, 2] - m[:, 0, 0] - m[:, 1, 1], m[:, 0, 0] + m[:, 1, 1] + m[:, 2, 2]], 1)
    q = np.zeros((len(m), 4))
    for i, a in enumerate(m):
        S = np.array([[a[0, 0] - a[1, 1] - a[2, 2], 0, 0, 0], [a[0, 1] + a[1, 0], a[1, 1] - a[0, 0] - a[2, 2], 0, 0], [a[0, 2] + a[2, 0], a[1, 2] + a[2, 1], a[2, 2] - a[0, 0] - a[1, 1], 0], [a[2, 1] - a[1, 2], a[0, 2] - a[2, 0], a[1, 0] - a[0, 1], a[0, 0] + a[1, 1] + a[2, 2]]]) / 3
        w, v = np.linalg.eigh(S)
        q[i] = v[:, -1]
    return q


class Move:
    def __init__(self, n):
        self.n = n
        self.q = np.zeros((n, NB, 4))
        self.q[..., 3] = 1
        self.h = np.tile(JP[0], (n, 1))
        self.ball = np.full((n, 3), -1.0)
        self.grip = np.zeros((n, 2))
        self.c = np.zeros(n, int)
        self.marks = []

    def base(self, clip, keys, loop=False):
        """Body from a recording: keys say which of its frames shows at which of ours."""
        f = curve(keys, self.n)[:, 0]
        m = len(clip["q"])
        if loop:
            i = np.floor(f).astype(int)
            j = (i + 1) % m
            u = f - i
            i = i % m
        else:
            f = np.clip(f, 0, m - 1)
            i = np.floor(f).astype(int)
            j = np.minimum(i + 1, m - 1)
            u = f - i
        self.q = np.stack([slerp(clip["q"][i, b], clip["q"][j, b], u) for b in range(NB)], 1)
        self.h = clip["h"][i] * (1 - u[:, None]) + clip["h"][j] * u[:, None]
        self.c = clip["c"][np.where(u < 0.5, i, j)] & 3
        return self

    def toward(self, other, keys):
        w = curve(keys, self.n)[:, 0]
        self.q = np.stack([slerp(self.q[:, b], other.q[:, b], w) for b in range(NB)], 1)
        self.h = self.h * (1 - w[:, None]) + other.h * w[:, None]
        return self

    def lean(self, bone, ax, keys, w=1.0):
        """Turns a joint a little more, about his own axes: x = bows, y = turns to his left, z = tips to his right."""
        self.q[:, ID[bone]] = mul(self.q[:, ID[bone]], axis(ax, curve(keys, self.n)[:, 0] * w))
        return self

    def calm(self, bone, k):
        """Takes some of a recording's own turn out of a joint."""
        self.q[:, ID[bone]] = slerp(self.q[:, ID[bone]], np.array([0, 0, 0, 1.0]), np.full(self.n, k))
        return self

    def hips(self, keys, w=None):
        v = curve(keys, self.n)
        k = 1 if w is None else curve(w, self.n)
        self.h = self.h * (1 - k) + v * k
        return self

    def foot(self, s, at, pitch, w, out=0.12, pole=(0, 0, 1)):
        """Ankle here, toes down by `pitch`."""
        k = curve(w, self.n)[:, 0]
        x = 1 if s == "p" else -1
        G, _ = fk(self.q, self.h)
        fwd = JP[ID["toe" + s]] - JP[ID["foot" + s]]
        yaw0 = np.arctan2(fwd[0], fwd[2])
        want = mul(axis([0, 1, 0], np.full(self.n, x * out)), mul(axis([1, 0, 0], curve(pitch, self.n)[:, 0]), axis([0, 1, 0], np.full(self.n, -yaw0))))
        f = ID["foot" + s]
        to = curve(at, self.n)
        full = limb(self.q, self.h, (ID["thigh" + s], ID["shin" + s], f), to, np.tile(np.array(pole, float) + [x * 0.12, 0, 0], (self.n, 1)))
        g, _ = fk(full, self.h)
        full[:, f] = mul(inv(g[:, ID["shin" + s]]), want)
        full[:, ID["toe" + s]] = [0, 0, 0, 1]
        for b in ("thigh", "shin", "foot", "toe"):
            i = ID[b + s]
            self.q[:, i] = slerp(self.q[:, i], full[:, i], k)
        return self

    def hand(self, s, at, fingers, palm, pole, w=((0, 1),), rise=1.0):
        """Wrist here, fingers pointing along, palm facing, elbow towards `pole`; his shoulder goes with a raised arm."""
        n, x = self.n, 1 if s == "p" else -1
        k = curve(w, n)[:, 0]
        at = at if isinstance(at, np.ndarray) else curve(at, n)
        f = norm(fingers if isinstance(fingers, np.ndarray) else curve(fingers, n))
        p = norm(palm if isinstance(palm, np.ndarray) else curve(palm, n))
        full = self.q.copy()
        cl, a, fo, tw, ha = (ID[b + s] for b in ("clav", "arm", "fore", "twist", "hand"))
        G, X = fk(full, self.h)
        d = rot(inv(G[:, ID["chest"]]), norm(at - X[:, a]))
        up = np.clip((d[:, 1] + 0.25) * 0.42, 0, 0.5) * rise
        full[:, cl] = mul(axis([0, 0, 1], x * up), axis([0, 1, 0], -x * np.clip(d[:, 2], -0.4, 0.8) * 0.22))
        full[:, tw] = [0, 0, 0, 1]
        full = limb(full, self.h, (a, fo, ha), at, curve(pole, n), keep=False)
        G, X = fk(full, self.h)
        rest = quat(np.repeat(frame(ALONG[s][None], PALM[s][None]), n, 0))
        want = mul(quat(frame(f, p)), inv(rest))
        # the forearm turns with the palm, half of it below the elbow and half above the wrist
        ax = norm(JP[ha] - JP[fo])
        loc = mul(inv(G[:, fo]), want)
        t = 2 * np.arctan2((loc[:, :3] * ax).sum(1), loc[:, 3])
        t = np.unwrap((t + np.pi) % (2 * np.pi) - np.pi)
        t = t - 2 * np.pi * np.round(np.median(t) / (2 * np.pi))
        t = np.clip(t, -2.4, 2.4)
        full[:, fo] = mul(full[:, fo], axis(ax, t * 0.45))
        full[:, tw] = axis(ax, t * 0.45)
        G, _ = fk(full, self.h)
        q = mul(inv(G[:, fo]), want)
        # a wrist only goes so far
        q = np.where(q[:, 3:] < 0, -q, q)
        ang = 2 * np.arccos(np.clip(q[:, 3], -1, 1))
        base = axis(ax, t * 0.55)
        rest_ = mul(inv(base), q)
        rest_ = np.where(rest_[:, 3:] < 0, -rest_, rest_)
        a2 = 2 * np.arccos(np.clip(rest_[:, 3], -1, 1))
        full[:, ha] = mul(base, slerp(np.array([0, 0, 0, 1.0]), rest_, np.minimum(1, 1.35 / np.maximum(a2, 1e-6))))
        for b in ("clav", "arm", "fore", "twist", "hand"):
            i = ID[b + s]
            self.q[:, i] = slerp(self.q[:, i], full[:, i], k)
        return self

    def hold(self, s, touch, fingers, until, free, ffree, pfree, pole, ease=5):
        """A hand on the ball until a frame, then on its own. `touch` = from the ball's middle to where his palm is."""
        t = norm(curve(touch, self.n))
        f = curve(fingers, self.n)
        f = norm(f - t * (f * t).sum(1, keepdims=True))
        on = self.ball + t * R - f * 0.05 + t * 0.012
        u = np.clip((np.arange(self.n) - until) / ease, 0, 1)[:, None]
        u = u * u * (3 - 2 * u)
        at = on * (1 - u) + curve(free, self.n) * u
        F = norm(f * (1 - u) + norm(curve(ffree, self.n)) * u)
        P = norm(-t * (1 - u) + norm(curve(pfree, self.n)) * u)
        self.grip[:, 0 if s == "p" else 1] = np.clip(1 - (np.arange(self.n) - until + 1) / 2, 0, 1)
        return self.hand(s, at, F, P, pole)

    def head(self, look, w=0.9):
        """Eyes on a point."""
        G, X = fk(self.q, self.h)
        hd, nk = ID["head"], ID["neck"]
        d = norm(curve(look, self.n) - (X[:, hd] + rot(G[:, hd], np.array([0, 0.04, 0.05]))))
        yaw, pit = np.arctan2(d[:, 0], d[:, 2]), -np.arcsin(np.clip(d[:, 1], -1, 1))
        want = mul(axis([0, 1, 0], yaw), axis([1, 0, 0], pit * 0.85))
        ch = G[:, ID["chest"]]
        half = slerp(ch, want, np.full(self.n, 0.45))
        self.q[:, nk] = slerp(self.q[:, nk], mul(inv(ch), half), np.full(self.n, w))
        G, _ = fk(self.q, self.h)
        self.q[:, hd] = slerp(self.q[:, hd], mul(inv(G[:, nk]), want), np.full(self.n, w))
        return self

    def ballpath(self, keys, until):
        self.ball = curve(keys, self.n)
        self.until = until
        return self

    def done(self, loop=False, vel=(0, 0), marks=None):
        b = self.ball.copy()
        if hasattr(self, "until"):
            b[self.until + 1 :] = -1
        out = dict(q=same_side(norm(self.q)), h=self.h, c=self.c, v=vel, loop=loop)
        if b.max() > 0:
            out.update(ball=b, grip=self.grip)
        if marks:
            out["marks"] = marks
        return out


def still_feet(m, wide, stagger=0.0, out=0.16, lift=((0, 0),), hip=None):
    """Both feet flat on the floor and staying there."""
    for s, x, up in (("p", 1, 0), ("n", -1, 1)):
        l = curve(lift[up] if isinstance(lift, dict) else lift, m.n)[:, 0]
        at = np.stack([np.full(m.n, x * wide), 0.0418 + l * 0.03, np.full(m.n, x * stagger)], 1)
        m.foot(s, [(i, at[i]) for i in range(m.n)], [(i, l[i] * 0.45) for i in range(m.n)], [(0, 1)], out)
    m.c[:] = 3
    return m


def wave(n, *parts):
    """Keys for something that comes round again: (how much, times a loop, where it starts)."""
    t = np.arange(n) / n * 2 * np.pi
    return [(i, sum(a * np.sin(k * t[i] + p) for a, k, p in parts)) for i in range(n)]


def add(keys, base):
    return [(i, np.array(base, float) + v) for i, v in keys]


def make(C):
    """C = the cleaned recordings. Returns the new moves by name."""
    out = {}
    X, Y, Z = [1, 0, 0], [0, 1, 0], [0, 0, 1]

    # ── standing, waiting for something to happen: weight going from foot to foot, breathing, eyes about
    n = 108
    m = Move(n)
    sway = np.array([v for _, v in wave(n, (0.013, 1, 0), (0.003, 3, 1.0))])
    dip = np.array([v for _, v in wave(n, (0.0035, 2, 0.4), (0.002, 3, 2))])
    m.h = np.stack([sway, 0.531 + dip, -0.024 + 0 * sway], 1)
    m.lean("hips", Z, wave(n, (0.03, 1, 0))).lean("hips", X, [(0, 0.10)]).lean("hips", Y, wave(n, (0.03, 1, 1.2)))
    m.lean("spine", X, add(wave(n, (0.012, 2, 0)), 0.10)).lean("spine", Z, wave(n, (-0.035, 1, 0.1)))
    m.lean("chest", X, add(wave(n, (0.018, 2, 0.5)), 0.05)).lean("chest", Y, wave(n, (-0.04, 1, 0.9)))
    still_feet(m, 0.098, 0.018)
    for s, x in (("p", 1), ("n", -1)):
        a = np.array([v for _, v in wave(n, (0.008, 1, 0.5 + x), (0.004, 2, x))])
        at = np.stack([x * 0.156 + sway, 0.522 + a, 0.075 + a * 0.8], 1)
        m.hand(s, at, [(0, (-x * 0.1, -0.8, 0.6))], [(0, (-x * 0.95, -0.1, 0.05))], [(0, (x * 0.38, -0.25, -0.9))])
    m.head([(i, (3.2 * v, 0.95, 6)) for i, v in wave(n, (0.35, 1, 2.0), (0.18, 2, 0.3))])
    out["stand"] = m.done(True)

    # ── on defense, not going anywhere yet: low and wide, hands showing, never flat-footed
    n = 72
    m = Move(n)
    sway = np.array([v for _, v in wave(n, (0.012, 1, 0), (0.004, 4, 0))])
    dip = np.array([v for _, v in wave(n, (0.007, 4, 0.3), (0.004, 1, 0))])
    m.h = np.stack([sway, 0.437 + dip, -0.062 + 0 * sway], 1)
    m.lean("hips", X, [(0, 0.36)]).lean("hips", Z, wave(n, (0.02, 1, 0)))
    m.lean("spine", X, add(wave(n, (0.015, 4, 0)), 0.14)).lean("chest", X, [(0, 0.04)]).lean("chest", Y, wave(n, (0.03, 1, 1)))
    l = np.array([v for _, v in wave(n, (1, 4, 0))])
    beat = {0: [(i, max(0, l[i]) * 0.45) for i in range(n)], 1: [(i, max(0, -l[i]) * 0.45) for i in range(n)]}
    still_feet(m, 0.162, 0.02, 0.26, beat)
    for s, x, y, w in (("p", 1, 0.735, 0.235), ("n", -1, 0.545, 0.285)):
        a = np.array([v for _, v in wave(n, (0.012, 2, x), (0.006, 4, 1))])
        at = np.stack([x * w + sway + a * 0.5, y + a, 0.175 + a * 0.6], 1)
        f = (x * 0.25, 0.8, 0.55) if s == "p" else (x * 0.55, -0.35, 0.76)
        p = (-x * 0.1, -0.55, 0.83) if s == "p" else (-x * 0.2, 0.62, 0.75)
        m.hand(s, at, [(0, f)], [(0, p)], [(0, (x * 0.8, -0.6, -0.35))])
    m.head([(0, (0, 0.75, 5))])
    out["dset"] = m.done(True)

    # ── jump shot: the recorded legs and hips, one ball from his hip to his fingertips
    def shot(src, keys, n, L, Rl, N, low, high, ft=False):
        m = Move(n).base(C[src], keys)
        dip = 0.462 if not ft else 0.487
        air = 0 if ft else 1
        m.h[:] = curve([(0, (0, 0.512, -0.02)), (L * 0.5, (0, dip, -0.055)), (L, (0, 0.553, 0.0)), (S0 := Rl - 5, (0, 0.561, 0.005)), (Rl, (0, 0.562, 0.0)), (N - 1, (0, 0.555, 0.0)), (N + 3, (0, 0.49 if not ft else 0.545, -0.035 * air)), (n - 1, (0, 0.533, -0.018))], n)
        for b, k in (("hips", 0.75), ("spine", 0.6), ("chest", 0.6)):
            m.calm(b, k)
        m.lean("hips", X, [(0, 0.1), (L * 0.5, 0.26), (L, 0.02), (N, 0.0), (N + 3, 0.2 * air), (n - 1, 0.08)])
        fl = 0.042
        for sd, x, z in (("n", -1, 0.022), ("p", 1, -0.022)):
            m.foot(sd, [(0, (x * 0.082, fl, z)), (L * 0.6, (x * 0.082, fl, z)), (L, (x * 0.082, fl + 0.03, z - 0.012)), (L + 5, (x * 0.072, fl + 0.018 * air + 0.012, z - 0.035 * air)), (Rl + 3, (x * 0.072, fl + 0.022 * air + 0.012, z - 0.045 * air)), (N - 2, (x * 0.088, fl + 0.012, z)), (N + 1, (x * 0.092, fl, z + 0.01 * air)), (n - 1, (x * 0.092, fl, z + 0.01 * air))],
                   [(0, 0), (L * 0.6, 0.05), (L, 0.62), (L + 5, 0.78 if air else 0.45), (Rl + 3, 0.7 if air else 0.4), (N - 2, 0.35), (N + 1, 0), (n - 1, 0)], [(0, 1)], 0.1)
        m.c[:] = 3
        if air:
            m.c[L:N] = 0
        m.lean("spine", X, [(0, 0.05), (L * 0.5, 0.12), (L + 3, 0.0), (Rl, -0.04), (N, 0.05), (n - 1, 0.06)])
        m.lean("chest", Y, [(0, 0.0), (L, 0.10), (Rl, 0.16), (n - 1, 0.05)])
        S = Rl - 5
        m.ballpath([(0, (-0.035, low + 0.035, 0.175)), (L * 0.45, (-0.05, low, 0.178)), (L, (-0.062, low + 0.24, 0.185)), (S, (-0.058, 1.02, 0.125)), (Rl - 2, (-0.056, 1.075, 0.135)), (Rl, (-0.054, high, 0.18)), (n - 1, (-0.054, high, 0.18))], Rl)
        m.hold("n", [(0, (-0.62, -0.15, -0.77)), (L * 0.6, (-0.5, -0.45, -0.74)), (S, (-0.05, -0.86, -0.5)), (Rl, (0, -0.42, -0.9))], [(0, (0.1, -0.1, 1)), (L * 0.6, (0.1, 0.5, 0.8)), (L + 1, (0.05, 0.9, 0.1)), (S, (0, 0.5, -0.86)), (Rl, (0, 0.9, -0.42))], Rl,
               [(0, (-0.056, 1.12, 0.15)), (Rl + 9, (-0.058, 1.105, 0.165)), (N + 3, (-0.075, 1.0, 0.19)), (n - 1, (-0.158, 0.545, 0.10))], [(0, (0, -0.62, 0.78)), (Rl + 9, (0, -0.72, 0.7)), (n - 1, (0.1, -0.72, 0.68))], [(0, (0, -0.78, -0.62)), (Rl + 9, (0, -0.7, -0.72)), (n - 1, (0.95, -0.12, 0.0))],
               [(0, (-0.42, -0.3, -0.85)), (L, (-0.45, -0.75, 0.3)), (S, (-0.22, -0.5, 0.85)), (Rl, (-0.25, -0.4, 0.85)), (n - 1, (-0.42, -0.3, -0.85))], 3)
        m.hold("p", [(0, (0.85, -0.2, -0.3)), (L, (0.93, -0.25, -0.1)), (S, (0.97, -0.1, 0.05)), (Rl, (1, 0, 0))], [(0, (-0.1, -0.1, 1)), (L, (0, 0.6, 0.75)), (S, (0, 0.95, 0.2)), (Rl, (0, 0.97, 0.2))], Rl - 2,
               [(0, (0.115, 1.03, 0.15)), (Rl + 6, (0.125, 0.985, 0.17)), (N + 1, (0.15, 0.80, 0.18)), (n - 1, (0.158, 0.545, 0.10))], [(0, (0, 0.95, 0.3)), (N, (-0.1, 0.4, 0.9)), (n - 1, (-0.1, -0.72, 0.68))], [(0, (-1, 0, 0)), (n - 1, (-0.95, -0.12, 0.0))],
               [(0, (0.42, -0.3, -0.85)), (L, (0.85, -0.6, 0.1)), (S, (0.9, -0.45, 0.35)), (n - 1, (0.42, -0.3, -0.85))], 6)
        m.head([(0, (0, 1.55, 3.2))])
        return m.done(marks=[0, L, Rl, N, n - 1])

    out["jumper"] = shot("jumper", [(0, 3), (4, 7.5), (8, 12), (20, 19.5), (31, 28), (43, 37)], 44, 8, 20, 31, 0.455, 1.165)
    out["ft"] = shot("ft", [(0, 2), (8, 10), (20, 25), (32, 34), (47, 46)], 48, 9, 21, 33, 0.47, 1.155, True)

    # ── going to the rim: last steps of a real run, off his left foot, right knee driving
    def finish(kind):
        n, L, Rl, N = 42, 10, 18, 30
        m = Move(n)
        if kind == "two":
            m.base(C["layup"], [(0, 7), (L, 15.5), (Rl, 21), (N, 34), (n - 1, 41)])
            m.h[:, [0, 2]] *= 0
            m.h[:, 1] = np.minimum(m.h[:, 1], 0.562)
            # he goes up square to the rim, not side-on as the recorded man did
            f = rot(m.q[:, 0], [0, 0, 1.0])
            m.q[:, 0] = mul(axis([0, 1, 0], -np.unwrap(np.arctan2(f[:, 0], f[:, 2])) * 0.8), m.q[:, 0])
            m.calm("spine", 0.5).calm("chest", 0.5)
        else:
            m.base(C["run"], [(0, 22 - 4), (n - 1, 22 - 4 + n - 1)], True)
            m.h[:, [0, 2]] *= 0
        air = [(0, 0), (L - 1, 0), (L + 4, 1), (n - 1, 1)]
        dunk = kind != "layup"
        m.hips([(0, (0, 0.52, 0)), (L, (0, 0.545, 0)), (L + 4, (0, 0.56, 0)), (N - 1, (0, 0.55, 0)), (N + 3, (0, 0.475, -0.03)), (n - 1, (0, 0.53, -0.01))], [(0, 0), (L - 2, 0.3), (L + 3, 1), (n - 1, 1)])
        for b in ("hips", "spine", "chest"):
            k = curve(air, n)[:, 0]
            m.q[:, ID[b]] = slerp(m.q[:, ID[b]], np.array([0, 0, 0, 1.0]), k * 0.92)
        C1 = L + 4
        if kind == "layup":
            m.lean("spine", X, [(0, 0.05), (L, 0.05), (Rl, -0.08), (N, 0.02), (N + 3, 0.2), (n - 1, 0.1)]).lean("chest", Z, [(0, 0), (L, 0), (Rl, -0.10), (N, 0)]).lean("spine", Z, [(0, 0), (L, 0), (Rl, -0.10), (N, 0)]).lean("chest", Y, [(0, 0), (L, 0), (Rl, 0.28), (N, 0)])
        elif kind == "one":
            m.lean("spine", X, [(0, 0.05), (L, 0.0), (C1, -0.24), (Rl, 0.12), (Rl + 3, 0.22), (N, 0.05), (N + 3, 0.22), (n - 1, 0.1)]).lean("chest", X, [(0, 0), (C1, -0.12), (Rl, 0.12), (N, 0)]).lean("chest", Y, [(0, 0), (L, -0.1), (C1, -0.42), (Rl, 0.3), (N, 0)])
        else:
            m.lean("spine", X, [(0, 0.1), (L, 0.0), (C1, -0.26), (Rl, 0.16), (Rl + 3, 0.3), (N, 0.06), (N + 3, 0.24), (n - 1, 0.1)]).lean("chest", X, [(0, 0), (C1, -0.14), (Rl, 0.12), (N, 0)])
        # legs in the air and coming down
        if kind == "two":
            r = [(0, (-0.06, 0.05, -0.02)), (L, (-0.075, 0.05, -0.05)), (C1, (-0.075, 0.17, -0.17)), (Rl, (-0.07, 0.12, 0.02)), (N - 2, (-0.085, 0.03, 0.03)), (N, (-0.095, 0.042, 0.02)), (n - 1, (-0.095, 0.042, 0.02))]
            l = [(f, (-a[0], a[1] + (0.02 if f == C1 else 0), a[2] - 0.02)) for f, a in r]
            pr = [(0, 0.3), (L, 0.8), (C1, 1.15), (Rl, 0.7), (N - 2, 0.45), (N + 1, 0), (n - 1, 0)]
            pl = pr
        else:
            up = 0.29 if kind == "layup" else 0.26
            r = [(0, (-0.06, 0.2, 0.0)), (L, (-0.062, 0.2, 0.12)), (L + 3, (-0.062, up, 0.175)), (Rl, (-0.065, up - 0.02, 0.15)), (Rl + 5, (-0.075, 0.14, 0.05)), (N - 2, (-0.085, 0.035, 0.05)), (N, (-0.095, 0.042, 0.045)), (n - 1, (-0.095, 0.042, 0.045))]
            tr = 0.0 if kind == "layup" else 0.09
            l = [(0, (0.06, 0.05, 0.0)), (L, (0.055, 0.055, -0.14)), (L + 4, (0.058, 0.055 + tr, -0.13 - tr * 0.7)), (Rl, (0.062, 0.05 + tr * 0.7, -0.08 - tr * 0.3)), (Rl + 6, (0.075, 0.04, -0.03)), (N - 2, (0.085, 0.03, -0.02)), (N, (0.095, 0.042, -0.02)), (n - 1, (0.095, 0.042, -0.02))]
            pr = [(0, 0.2), (L, 0.15), (Rl, 0.35), (N - 2, 0.45), (N + 1, 0), (n - 1, 0)]
            pl = [(0, 0.2), (L, 0.75), (L + 4, 1.05), (Rl, 0.9), (N - 2, 0.45), (N + 1, 0), (n - 1, 0)]
        lw = [(0, 0), (L - 2, 0), (L + 3, 1), (n - 1, 1)] if kind != "two" else [(0, 0), (L - 1, 0), (C1, 1), (n - 1, 1)]
        m.foot("n", r, pr, lw).foot("p", l, pl, lw)
        m.c[L:N] = 0
        m.c[N:] = 3
        down = (-0.158, 0.545, 0.10)
        if kind == "layup":
            m.ballpath([(0, (-0.075, 0.55, 0.19)), (4, (-0.05, 0.60, 0.185)), (L, (-0.08, 0.78, 0.18)), (L + 4, (-0.105, 1.0, 0.15)), (Rl, (-0.105, 1.165, 0.19)), (n - 1, (-0.105, 1.165, 0.19))], Rl)
            m.hold("n", [(0, (-0.7, -0.2, -0.68)), (L, (-0.4, -0.72, -0.55)), (L + 4, (-0.05, -0.9, -0.43)), (Rl, (0, -0.72, -0.69))], [(0, (0.1, 0.1, 1)), (L, (0.1, 0.55, 0.6)), (L + 4, (0, 0.43, -0.9)), (Rl, (0, 0.69, -0.72))], Rl, [(0, (-0.105, 1.125, 0.17)), (Rl + 5, (-0.11, 1.10, 0.18)), (N - 2, (-0.155, 0.74, 0.17)), (N + 5, down)], [(0, (0, 0.55, 0.83)), (Rl + 5, (0, -0.1, 1)), (N - 1, (0.1, -0.72, 0.68))], [(0, (0, -0.83, 0.55)), (Rl + 5, (0, -1, -0.1)), (N - 1, (0.95, -0.12, 0.0))], [(0, (-0.8, -0.4, -0.5)), (L, (-0.6, -0.8, 0.2)), (Rl, (-0.35, -0.4, 0.8)), (n - 1, (-0.42, -0.3, -0.85))], 3)
            m.hold("p", [(0, (0.8, 0.1, 0.4)), (L, (0.9, 0.2, 0.2))], [(0, (-0.2, 0.2, 0.9)), (L, (-0.1, 0.8, 0.4))], L + 1, [(0, (0.12, 0.84, 0.21)), (Rl, (0.135, 0.86, 0.2)), (N - 2, (0.18, 0.68, 0.15)), (N + 5, (0.158, 0.545, 0.10))], [(0, (-0.35, 0.75, 0.5)), (N - 3, (0.05, -0.4, 0.9)), (N + 4, (-0.1, -0.72, 0.68))], [(0, (-0.5, -0.3, 0.8)), (N - 3, (-0.95, -0.12, 0.0))], [(0, (0.8, -0.5, -0.2)), (n - 1, (0.42, -0.3, -0.85))], 5)
        elif kind == "one":
            m.ballpath([(0, (-0.08, 0.54, 0.19)), (4, (-0.07, 0.60, 0.18)), (L, (-0.13, 0.80, 0.14)), (C1, (-0.175, 1.045, -0.035)), (Rl - 2, (-0.13, 1.14, 0.06)), (Rl, (-0.09, 1.12, 0.215)), (n - 1, (-0.09, 1.12, 0.215))], Rl)
            m.hold("n", [(0, (-0.7, -0.2, -0.68)), (L, (-0.6, -0.6, -0.5)), (C1, (-0.1, -0.55, -0.83)), (Rl - 2, (0, 0.05, -1)), (Rl, (0, 0.62, -0.78))], [(0, (0.1, 0.1, 1)), (L, (0.1, 0.6, 0.5)), (C1, (0, 0.83, -0.55)), (Rl - 2, (0, 1, 0.05)), (Rl, (0, 0.78, 0.62))], Rl, [(0, (-0.09, 1.10, 0.2)), (Rl + 3, (-0.075, 1.0, 0.27)), (Rl + 7, (-0.10, 0.88, 0.25)), (N - 2, (-0.17, 0.70, 0.16)), (N + 5, down)], [(0, (0, -0.35, 0.93)), (Rl + 5, (0, -0.75, 0.66)), (N - 1, (0.1, -0.72, 0.68))], [(0, (0, -0.93, -0.35)), (Rl + 5, (0, -0.66, -0.75)), (N - 1, (0.95, -0.12, 0.0))], [(0, (-0.8, -0.4, -0.5)), (L, (-0.9, -0.4, -0.2)), (C1, (-0.85, 0.1, 0.5)), (Rl, (-0.7, 0.2, 0.3)), (n - 1, (-0.42, -0.3, -0.85))], 2)
            m.hold("p", [(0, (0.8, 0.1, 0.4)), (L, (0.9, 0.2, 0.2))], [(0, (-0.2, 0.2, 0.9)), (L, (-0.1, 0.8, 0.4))], L - 1, [(0, (0.2, 0.88, 0.2)), (C1, (0.23, 0.95, 0.2)), (Rl, (0.27, 0.78, 0.08)), (N - 2, (0.2, 0.68, 0.12)), (N + 5, (0.158, 0.545, 0.10))], [(0, (0.2, 0.6, 0.75)), (Rl, (0.55, 0.1, 0.8)), (N - 1, (-0.1, -0.72, 0.68))], [(0, (-0.3, -0.7, 0.6)), (Rl, (-0.1, -1, 0.1)), (N - 1, (-0.95, -0.12, 0.0))], [(0, (0.8, -0.5, -0.3)), (n - 1, (0.42, -0.3, -0.85))], 5)
        else:
            m.ballpath([(0, (0, 0.52, 0.2)), (4, (0, 0.50, 0.19)), (L, (0, 0.80, 0.18)), (C1, (0, 1.10, -0.02)), (Rl - 2, (0, 1.165, 0.07)), (Rl, (0, 1.12, 0.215)), (n - 1, (0, 1.12, 0.215))], Rl)
            for s, x in (("n", -1), ("p", 1)):
                m.hold(s, [(0, (x * 0.93, -0.2, -0.3)), (L, (x * 0.88, -0.35, -0.32)), (C1, (x * 0.86, -0.3, -0.42)), (Rl - 2, (x * 0.8, 0.1, -0.6)), (Rl, (x * 0.72, 0.5, -0.48))], [(0, (0, 0.1, 1)), (L, (0, 0.75, 0.6)), (C1, (0, 0.9, -0.4)), (Rl, (0, 0.6, 0.8))], Rl, [(0, (x * 0.07, 1.10, 0.2)), (Rl + 3, (x * 0.075, 1.0, 0.27)), (Rl + 7, (x * 0.12, 0.88, 0.24)), (N - 2, (x * 0.18, 0.69, 0.16)), (N + 5, (x * 0.158, 0.545, 0.10))], [(0, (0, -0.35, 0.93)), (Rl + 5, (0, -0.75, 0.66)), (N - 1, (-x * 0.1, -0.72, 0.68))], [(0, (-x * 0.3, -0.9, -0.35)), (Rl + 5, (0, -0.66, -0.75)), (N - 1, (-x * 0.95, -0.12, 0.0))], [(0, (x * 0.8, -0.5, -0.4)), (L, (x * 0.9, -0.5, 0.1)), (C1, (x * 0.75, 0.0, 0.65)), (Rl, (x * 0.8, 0.0, 0.3)), (n - 1, (x * 0.42, -0.3, -0.85))], 2)
        m.head([(0, (0, 1.6, 2.2)), (Rl, (0, 1.35, 0.9)), (N, (0, 1.3, 2)), (n - 1, (0, 1.0, 3))])
        return m.done(marks=[0, L, Rl, N, n - 1])

    out["layup"], out["dunk1"], out["dunk2"] = finish("layup"), finish("one"), finish("two")

    # ── chest pass: into it off one foot, thumbs through
    n = 24
    m = Move(n)
    m.h = curve([(0, (0, 0.50, -0.03)), (6, (0, 0.488, -0.045)), (12, (0, 0.505, 0.055)), (17, (0, 0.51, 0.05)), (23, (0, 0.52, 0.0))], n)
    m.lean("hips", X, [(0, 0.12), (12, 0.14), (23, 0.1)]).lean("spine", X, [(0, 0.12), (6, 0.04), (12, 0.2), (23, 0.1)]).lean("chest", X, [(0, 0.05), (6, -0.04), (12, 0.08), (23, 0.05)])
    m.foot("n", [(0, (-0.10, 0.042, -0.03)), (23, (-0.10, 0.042, -0.03))], [(0, 0), (8, 0.05), (13, 0.45), (18, 0.4), (23, 0)], [(0, 1)])
    m.foot("p", [(0, (0.10, 0.042, 0.02)), (5, (0.10, 0.07, 0.05)), (10, (0.095, 0.042, 0.19)), (17, (0.095, 0.042, 0.19)), (20, (0.10, 0.075, 0.11)), (23, (0.10, 0.042, 0.02))], [(0, 0), (5, 0.25), (10, 0), (18, 0.1), (20, 0.3), (23, 0)], [(0, 1)])
    m.c[:] = 1
    m.ballpath([(0, (0, 0.655, 0.18)), (6, (0, 0.70, 0.165)), (12, (0, 0.745, 0.41)), (23, (0, 0.745, 0.41))], 12)
    for s, x in (("n", -1), ("p", 1)):
        m.hold(s, [(0, (x * 0.88, 0, -0.45)), (6, (x * 0.8, -0.05, -0.6)), (12, (x * 0.66, 0.1, -0.75))], [(0, (0, 0.3, 0.95)), (6, (0, 0.6, 0.8)), (12, (x * 0.2, 0.2, 0.95))], 12, [(0, (x * 0.05, 0.74, 0.35)), (16, (x * 0.075, 0.73, 0.345)), (23, (x * 0.158, 0.56, 0.12))], [(0, (x * 0.35, -0.1, 0.93)), (23, (-x * 0.1, -0.72, 0.68))], [(0, (x * 0.6, -0.75, -0.1)), (16, (x * 0.6, -0.75, -0.1)), (23, (-x * 0.95, -0.12, 0.0))], [(0, (x * 0.9, -0.45, -0.3)), (12, (x * 0.9, -0.3, -0.2)), (23, (x * 0.42, -0.3, -0.85))], 2)
    m.head([(0, (0, 0.95, 4))])
    out["pass"] = m.done(marks=[0, 6, 12, 17, 23])

    # ── catch: two hands out to it, give with it, in to his chest
    n = 22
    m = Move(n)
    m.h = curve([(0, (0, 0.525, -0.02)), (8, (0, 0.512, 0.0)), (14, (0, 0.488, -0.045)), (21, (0, 0.50, -0.03))], n)
    m.lean("hips", X, [(0, 0.1), (21, 0.12)]).lean("spine", X, [(0, 0.1), (8, 0.13), (14, 0.08), (21, 0.12)]).lean("chest", X, [(0, 0.05)])
    still_feet(m, 0.10, 0.02)
    m.ball = curve([(0, (0, 0.74, 0.37)), (8, (0, 0.74, 0.37)), (14, (-0.01, 0.67, 0.2)), (21, (0, 0.655, 0.18))], n)
    for s, x in (("n", -1), ("p", 1)):
        m.hold(s, [(0, (x * 0.8, -0.1, -0.6)), (8, (x * 0.72, -0.05, -0.7)), (21, (x * 0.88, 0, -0.45))], [(0, (0, 0.85, 0.5)), (8, (0, 0.75, 0.6)), (21, (0, 0.3, 0.95))], 99, [(0, (0, 0, 0))], [(0, (0, 0, 1))], [(0, (0, -1, 0))], [(0, (x * 0.9, -0.5, -0.3))])
    m.grip[:, :] = curve([(0, 0), (6, 0), (9, 1), (21, 1)], n)
    m.head([(0, (0, 0.8, 1.2))])
    out["catch"] = m.done(marks=[0, 8, 8, 14, 21])
    return out


def cleaned():
    clips, L = shipped()
    C = {}
    for k, c in clips.items():
        n = len(c["q"])
        slow = k not in ("dive", "fallB")
        v = np.tile(np.array(c["v"]), (n, 1)) if c["loop"] else np.zeros((n, 2))
        q, h = fix(c["q"], c["h"], c["c"], v, np.zeros(n), c["loop"], lock=True) if slow else (c["q"], c["h"])
        C[k] = dict(c, q=q, h=h)
    return C, L


if __name__ == "__main__":
    import json
    C, _ = cleaned()
    new = make(C)
    w = os.path.join(REPO, "../source/work")
    os.makedirs(w, exist_ok=True)
    o = {}
    for k, c in {**C, **new}.items():
        o[k] = dict(n=len(c["q"]), loop=c["loop"], q=np.round(c["q"], 4).ravel().tolist(), h=np.round(c["h"], 4).ravel().tolist())
        if "ball" in c:
            o[k]["ball"] = np.round(c["ball"], 4).ravel().tolist()
    json.dump(o, open(os.path.join(w, "clips.json"), "w"))
    print("made", {k: len(c["q"]) for k, c in new.items()})
