"""The arcade moves (docs/arcade-style.md): authored from nothing, big enough to read at 110 pixels. Loops for getting about (all of
one stride long, right foot landing at 0 and left at a half, so they mix), the ways he stands, and leans for stops and cuts that the
app lays over them. Built by arcade_build.py into a file of its own; nothing here touches today's moves.
Places are in heights, 30 frames a second. Arms are placed against his chest, so a big lean takes them along."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from hoops import R as BALL0, add, curve, frame, quat, wave
from rim import Reach, X, Y, Z, flip, step, turns

BALL = BALL0 * 1.12  # drawn a little bigger, and held further off the palm: the hands are too


def ring(keys, n):
    """Keys (0…1 of the loop, value…) as a curve that comes round again."""
    k = sorted((float(a) % 1.0, np.atleast_1d(np.asarray(v, float))) for a, v in keys)
    if len(k) == 1:
        return np.repeat(k[0][1][None], n, 0)
    big = [(a + r, v) for r in (-2, -1, 0, 1, 2) for a, v in k]
    m = 8
    t = np.array([a for a, _ in big])
    v = np.array([b for _, b in big])
    d = np.gradient(v, t, axis=0) * 0.0
    # Catmull-Rom on uneven times: it runs through every key and doesn't stop at them
    for i in range(1, len(t) - 1):
        d[i] = ((v[i + 1] - v[i]) / (t[i + 1] - t[i]) * (t[i] - t[i - 1]) + (v[i] - v[i - 1]) / (t[i] - t[i - 1]) * (t[i + 1] - t[i])) / (t[i + 1] - t[i - 1])
    x = np.arange(n) / n
    i = np.clip(np.searchsorted(t, x, "right") - 1, 0, len(t) - 2)
    h = (t[i + 1] - t[i])[:, None]
    u = ((x - t[i]) / (t[i + 1] - t[i]))[:, None]
    return v[i] * (2 * u**3 - 3 * u**2 + 1) + d[i] * h * (u**3 - 2 * u**2 + u) + v[i + 1] * (3 * u**2 - 2 * u**3) + d[i + 1] * h * (u**3 - u**2)


def spin(keys, n):
    """The same for turns: (0…1, fingers, palm)."""
    q = quat(np.stack([frame(norm(np.array(f, float))[None], np.array(p, float)[None])[0] for _, f, p in keys]))
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0:
            q[i] *= -1
    return norm(ring([(k[0], v) for k, v in zip(keys, q)], n))


class Arc(Reach):
    def chestwise(self):
        """How his chest stands now against how it does when he is straight: turn and place."""
        G, P = fk(self.q, self.h)
        return G[:, ID["chest"]], P[:, ID["chest"]]

    def arms(self, right, left="same", loop=False, half=0.0):
        """right / left: (when, place, fingers, palm, elbow towards), all against his chest. "same" mirrors, `half` a stride later."""
        g, c = self.chestwise()
        for s, keys in (("n", right), ("p", right if isinstance(left, str) else left)):
            f = flip if s == "p" else (lambda v: v)
            o = half if s == "p" and isinstance(left, str) else 0
            ks = [((k[0] + o) if loop else k[0], *[f(v) for v in k[1:]]) for k in keys]
            if loop:
                ks = [(k[0] % 1.0, *k[1:]) for k in ks]
                ks.sort(key=lambda k: k[0])
                at, t, po = ring([(k[0], k[1]) for k in ks], self.n), spin([(k[0], k[2], k[3]) for k in ks], self.n), ring([(k[0], k[4]) for k in ks], self.n)
            else:
                at, t, po = curve([(k[0], k[1]) for k in ks], self.n), turns([(k[0], k[2], k[3]) for k in ks], self.n), curve([(k[0], k[4]) for k in ks], self.n)
            self.arm(s, c + rot(g, at - JP[ID["chest"]]), mul(g, t), rot(g, po))
        return self

    # His head: its middle (standing) and how far it reaches across, up and forward.
    HEAD, WIDE = np.array([0, 0.955, 0.008]), np.array([0.088, 0.112, 0.10])

    def into(self, p, r):
        """How deep something `r` thick at p is in his head, and the way out of it."""
        G, P = fk(self.q, self.h)
        h = ID["head"]
        l = rot(inv(G[:, h]), p - P[:, h]) + JP[h] - self.HEAD
        d = np.maximum(np.linalg.norm(l / self.WIDE, axis=1), 1e-3)
        out = norm(l / self.WIDE**2 + np.array([0, 0, 1e-4]))
        return (1 - d) * 0.095 + r, rot(G[:, h], out)

    def carry(self, s, keys, until, free, ease, body, own=False):
        # The ball goes round his face, hands and all, and is let go exactly where it was.
        if not getattr(self, "clear", False):
            self.clear = True
            u = min(getattr(self, "until", self.n - 1), self.n - 1)
            hold = np.clip((u - np.arange(self.n)) / 3, 0, 1)
            was = self.ball.copy()
            for _ in range(4):
                deep, way = self.into(self.ball, 0.098)
                way = norm(way * [1, 0.6, 1] + [0, 0, 0.25])
                k = smooth(np.maximum(deep, 0), 1.2) * hold
                self.ball = self.ball + way * k[:, None] * 1.15
            # (Never further than his arms go.)
            d = self.ball - was
            l = np.linalg.norm(d, axis=1, keepdims=True)
            self.ball = was + d * np.minimum(1, 0.13 / np.maximum(l, 1e-6))
        return super().carry(s, keys, until, free, ease, body, own)

    def arm(self, s, at, turn, pole):
        """Elbows out of the way of his face, and a free hand round it."""
        x = 1 if s == "p" else -1
        at, pole = np.array(at, float), norm(np.array(np.broadcast_to(pole, at.shape), float))
        held = getattr(self, "clear", False)
        super().arm(s, at, turn, pole)
        for _ in range(5):
            _, P = fk(self.q, self.h)
            a, b = P[:, ID["fore" + s]], P[:, ID["hand" + s]]
            deep = np.max([self.into(a + (b - a) * u, 0.034)[0] for u in (0.35, 0.6, 0.85)], 0)
            hand, way = self.into(b, 0.036)
            if max(deep.max(), hand.max()) <= 0.002:
                break
            k = np.clip(smooth(np.maximum(deep, 0), 1.2) / 0.03, 0, 1)[:, None]
            pole = norm(pole + np.array([x * 1.0, -0.1, 0.1]) * k * 0.7)
            free = 1 - self.grip[:, 0 if s == "p" else 1] if held else np.ones(self.n)
            at = at + norm(way + [x * 0.3, 0, 0.1]) * (smooth(np.maximum(hand, 0), 1.0) * free)[:, None]
            super().arm(s, at, turn, pole)
        return self

    def body(self, hips, spine, chest, loop=True):
        """hips: (when, x, y, z, bows, turns left, tips right). spine, chest: (when, bows, turns left, tips right)."""
        c = ring if loop else curve
        k = c([(a[0], a[1:]) for a in hips], self.n)
        self.h = k[:, :3].copy()
        L = lambda b, ax, v: self.q.__setitem__((slice(None), ID[b]), mul(self.q[:, ID[b]], axis(ax, v)))
        L("hips", Y, k[:, 4]), L("hips", X, k[:, 3]), L("hips", Z, k[:, 5])
        for b, keys in (("spine", spine), ("chest", chest)):
            v = c([(a[0], a[1:]) for a in keys], self.n)
            L(b, Y, v[:, 1]), L(b, X, v[:, 0]), L(b, Z, v[:, 2])
        self.up = np.zeros(self.n, bool)
        return self

    def feet(self, keys, loop=True, half=0.5, turn=None, knees=0.25, near=0.27):
        """keys: (when, x out to his right, y of the ankle, z, toes down) for his right foot; the left is `half` a stride later, or its own.
        `near`: an ankle comes no closer to its hip than this, or the knee has to whip round as it goes by."""
        ks = keys if isinstance(keys, dict) else {"n": keys, "p": [((k[0] + half) if loop else k[0], *k[1:]) for k in keys]}
        t = np.zeros(self.n) if turn is None else turn
        for s in "pn":
            x = 1 if s == "p" else -1
            v = (ring if loop else curve)([(k[0], k[1:]) for k in sorted(((a[0] % 1.0 if loop else a[0]), *a[1:]) for a in ks[s])], self.n)
            at = np.stack([x * v[:, 0], v[:, 1], v[:, 2]], 1)
            pit = v[:, 3]
            # a foot on its toes has its ankle up
            at[:, 1] = np.maximum(at[:, 1], 0.0418 + 0.085 * np.sin(np.clip(pit, 0, 1.2)))
            if near:
                hip = fk(self.q, self.h)[1][:, ID["thigh" + s]]
                d = at - hip
                l = np.linalg.norm(d, axis=1, keepdims=True)
                at = hip + d / np.maximum(l, 1e-6) * (near + 0.03 * np.log1p(np.exp((l - near) / 0.03)))
                at[:, 1] = np.maximum(at[:, 1], 0.0418)
            self.place(s, at, pit, t, knees)
        return self

    def place(self, s, at, pit, turn, knees):
        x = 1 if s == "p" else -1
        n = self.n
        fwd = JP[ID["toe" + s]] - JP[ID["foot" + s]]
        yaw0 = np.arctan2(fwd[0], fwd[2])
        want = mul(axis(Y, turn + x * 0.22), mul(axis(X, pit), axis(Y, np.full(n, -yaw0))))
        f = ID["foot" + s]
        q = limb(self.q, self.h, (ID["thigh" + s], ID["shin" + s], f), at, rot(axis(Y, turn), np.tile([x * knees, 0.0, 1.0], (n, 1))))
        g, _ = fk(q, self.h)
        q[:, f] = mul(inv(g[:, ID["shin" + s]]), want)
        q[:, ID["toe" + s]] = axis(np.cross(norm(np.array([fwd[0], 0, fwd[2]])), Y), np.clip(pit - 0.35, 0, 0.6))
        self.q = q

    def pivot(self, s, at, pit, turn):
        """The ankle of a foot that comes up on its toes: the toes stay where the flat foot has them. at: where it would be flat."""
        x = 1 if s == "p" else -1
        v = JP[ID["toe" + s]] - JP[ID["foot" + s]]
        yaw = axis(Y, np.asarray(turn) + x * 0.22 - np.arctan2(v[0], v[2]))
        on = rot(axis(Y, np.asarray(turn) + x * 0.22), rot(axis(X, pit), np.tile([0, v[1], np.hypot(v[0], v[2])], (self.n, 1))))
        k = np.clip(1 - (at[:, 1] - 0.0418) / 0.03, 0, 1)[:, None]
        return at + (rot(yaw, np.tile(v, (self.n, 1))) - on) * k

    def footing(self, most=0.12):
        """Which feet are down: toes on the floor and not going anywhere."""
        _, P = fk(self.q, self.h)
        self.c[:] = 0
        for k, s in enumerate("pn"):
            t = P[:, ID["toe" + s]]
            v = np.linalg.norm(np.gradient(t[:, [0, 2]], axis=0), axis=1) * 30
            self.c |= ((t[:, 1] < t[:, 1].min() + 0.012) & (v < most)).astype(self.c.dtype) << k
        return self

    def look(self, at, w=0.95):
        self.head([(0, at)], w)
        return self

    def out(self, loop, v=(0.0, 0.0), marks=None, ball=None, grip=None, floor=True):
        # planted: low, and not swinging through
        G, P = fk(self.q, self.h)
        F = feet(G, P)
        for k, s in enumerate("pn"):
            low = np.minimum(F[s]["heel"], F[s]["toe"] - 0.0135)
            self.c = np.where(low < 0.012, self.c | (1 << k), self.c & ~(1 << k)) if floor else self.c
        o = dict(q=same_side(norm(self.q)), h=self.h, c=self.c, v=v, loop=loop)
        if marks:
            o["marks"] = marks
        if ball is not None:
            o.update(ball=ball, grip=grip)
        return o


# ── arms ────────────────────────────────────────────────────────────────────
# (place, fingers, palm, elbow towards) of a right hand, against his chest
def pump(fwd, back, w=1.0):
    """Swinging with the stride: right hand in front as the left foot lands."""
    return [
        (0.5, fwd, (0.25, 0.88, 0.4), (0.9, -0.2, 0.1), (-0.75, -0.75, -0.2)),
        (0.75, ((fwd[0] + back[0]) / 2 - 0.02, (fwd[1] + back[1]) / 2 - 0.05, (fwd[2] + back[2]) / 2), (0.1, 0.1, 0.98), (0.95, 0.0, 0.0), (-0.65, -0.3, -0.9)),
        (0.0, back, (0.1, -0.5, 0.85), (0.95, 0.1, 0.1), (-0.55, 0.35, -0.95)),
        (0.25, ((fwd[0] + back[0]) / 2 - 0.02, (fwd[1] + back[1]) / 2 - 0.05, (fwd[2] + back[2]) / 2), (0.1, 0.1, 0.98), (0.95, 0.0, 0.0), (-0.65, -0.3, -0.9)),
    ]


def stride(T, v, duty, front, rear, kick, knee, hip, bob, lean, twist, fwd, back, wide=0.098, land=-0.12, push=0.95, roll=0.05, near=0.27, open=0.0, right=None, left=None, eye=(0, 1.0, 6)):
    """One stride of running. T seconds, v heights a second. open: his shoulders turned to his left. right / left: what that arm does instead. front / rear: how far ahead a foot lands and leaves behind.
    kick: how high the heel comes up behind; knee: how high the foot is under the lifted knee."""
    n = int(round(T * 30))
    m = Arc(n)
    d = duty
    s = 1 - d
    y = 0.0418
    # a foot on the floor goes back exactly as fast as he goes forward
    k = v * T * d / (front + rear)
    front, rear = front * k, rear * k
    ft = [(0.0, wide, y, front, land), (d * 0.3, wide, y, front - (front + rear) * 0.3, 0.0), (d * 0.7, wide, y, front - (front + rear) * 0.7, 0.12), (d, wide, y + 0.05, -rear, push),
          (d + s * 0.22, wide + 0.01, y + kick, -rear * 0.62, 1.25), (d + s * 0.55, wide, y + knee, -front * 0.2, 0.55), (d + s * 0.8, wide, y + knee * 0.55, front * 1.02, 0.0)]
    dn = d * 0.45
    up = d + s * 0.10
    m.body([(dn, 0.012, hip - bob, 0, lean * 0.55, 0, 0), (dn + 0.5, -0.012, hip - bob, 0, lean * 0.55, 0, 0), (up, 0, hip + bob, 0, lean * 0.55, 0, 0), (up + 0.5, 0, hip + bob, 0, lean * 0.55, 0, 0)], [(0, lean * 0.3, 0.4 * open, 0)], [(0, lean * 0.15, 0.6 * open, 0)])
    t = np.arange(n) / n * 2 * np.pi
    # hips go with the leg that reaches, shoulders the other way and further
    m.q[:, 0] = mul(mul(axis(Y, 0.55 * twist * np.cos(t)), m.q[:, 0]), axis(Z, roll * np.sin(t)))
    m.q[:, ID["spine"]] = mul(axis(Y, -0.95 * twist * np.cos(t - 0.12)), m.q[:, ID["spine"]])
    m.q[:, ID["chest"]] = mul(axis(Y, -0.75 * twist * np.cos(t - 0.2)), m.q[:, ID["chest"]])
    m.feet(ft, near=near)
    swing = pump(fwd, back)
    m.arms(right or swing, left or ([((k[0] + 0.5) % 1.0, *k[1:]) for k in swing] if right else "same"), True, 0.5)
    m.look(eye)
    return m.out(True, (0.0, v))


def loops():
    o = {}
    o["a_walk"] = stride(0.92, 0.80, 0.53, 0.23, 0.25, 0.10, 0.08, 0.505, 0.014, 0.20, 0.26, (-0.15, 0.62, 0.22), (-0.21, 0.55, -0.12), roll=0.07)
    o["a_jog"] = stride(0.70, 1.45, 0.48, 0.20, 0.27, 0.17, 0.13, 0.485, 0.024, 0.36, 0.36, (-0.15, 0.80, 0.21), (-0.26, 0.60, -0.15))
    o["a_run"] = stride(0.60, 2.3, 0.42, 0.21, 0.33, 0.27, 0.20, 0.475, 0.030, 0.54, 0.46, (-0.12, 0.90, 0.21), (-0.28, 0.62, -0.22))
    o["a_sprint"] = stride(0.54, 3.2, 0.36, 0.25, 0.40, 0.36, 0.28, 0.465, 0.034, 0.74, 0.52, (-0.11, 0.92, 0.21), (-0.28, 0.58, -0.20))
    # backing up: on his toes, seat down, hands out in front
    n = 20
    m = Arc(n)
    m.body([(0.2, 0, 0.425, -0.05, 0.28, 0, 0), (0.45, 0, 0.455, -0.05, 0.28, 0, 0), (0.7, 0, 0.425, -0.05, 0.28, 0, 0), (0.95, 0, 0.455, -0.05, 0.28, 0, 0)], [(0, 0.10, 0.1, 0), (0.5, 0.10, -0.1, 0)], [(0, 0.05, 0.1, 0), (0.5, 0.05, -0.1, 0)])
    m.feet([(0.0, 0.12, 0.045, -0.24, 0.35), (0.25, 0.12, 0.0418, -0.02, 0.15), (0.48, 0.12, 0.0418, 0.19, -0.1), (0.52, 0.12, 0.052, 0.215, -0.1), (0.7, 0.13, 0.14, 0.0, 0.35), (0.86, 0.12, 0.125, -0.255, 0.4), (0.95, 0.12, 0.075, -0.265, 0.4)])
    m.arms([(0.0, (-0.26, 0.72, 0.18), (-0.2, 0.5, 0.85), (0.3, -0.5, 0.8), (-0.6, -0.75, -0.3)), (0.5, (-0.22, 0.64, 0.24), (-0.1, 0.3, 0.95), (0.3, -0.6, 0.75), (-0.6, -0.75, -0.3))], "same", True, 0.5)
    m.look((0, 1.0, 6))
    o["a_back"] = m.out(True, (0.0, -1.25))
    # sideways to his left, upright
    o["a_side"] = side(12, 1.3, 0.45, 0.24, 0.16, [(0.0, (-0.26, 0.64, 0.17), (-0.1, 0.2, 0.95), (0.6, 0.2, 0.5), (-0.6, -0.7, -0.4)), (0.5, (-0.23, 0.70, 0.2), (0.0, 0.4, 0.9), (0.6, 0.2, 0.5), (-0.6, -0.7, -0.4))], "same")
    # defense: the same, down in it, arms out like a net
    o["g_side"] = side(12, 1.5, 0.37, 0.42, 0.225, GUARD_R, GUARD_L)
    return o


GUARD_R = [(0.0, (-0.37, 0.74, 0.16), (-0.6, 0.55, 0.5), (0.25, -0.4, 0.85), (-0.35, -0.85, -0.4)), (0.5, (-0.35, 0.80, 0.18), (-0.5, 0.65, 0.5), (0.25, -0.5, 0.8), (-0.35, -0.85, -0.4))]
GUARD_L = [(0.0, (-0.36, 0.56, 0.22), (-0.6, -0.1, 0.75), (0.35, 0.7, 0.6), (-0.4, -0.75, -0.5)), (0.5, (-0.38, 0.52, 0.20), (-0.65, -0.2, 0.7), (0.35, 0.7, 0.6), (-0.4, -0.75, -0.5))]


def side(n, v, hip, lean, wide, right, left):
    """A slide to his left: push off the right, reach with the left, never crossing."""
    m = Arc(n)
    m.body([(0.0, 0.02, hip + 0.012, -0.06, lean, 0, -0.05), (0.3, 0.0, hip - 0.012, -0.06, lean, 0, 0.05), (0.6, -0.02, hip + 0.016, -0.06, lean, 0, 0.03), (0.85, 0.0, hip + 0.006, -0.06, lean, 0, -0.02)], [(0, lean * 0.35, 0, 0.02), (0.5, lean * 0.35, 0, -0.04)], [(0, 0.03, 0, 0)])
    w = wide
    y = 0.0418
    # One foot down for each half, like the strides ahead, so the two mix without a foot being asked for two things at once: the right
    # pushes out behind him, the left lands wide and he is drawn over it.
    R = 0.5 * v * n / 30 / 2
    m.feet({"n": [(0.0, w - R, y, -0.02, 0.0), (0.25, w, y, -0.02, 0.0), (0.5, w + R, y, -0.02, 0.5), (0.66, w + R * 0.5, y + 0.075, -0.02, 0.5), (0.84, w - R * 1.0, y + 0.07, -0.02, 0.1), (0.94, w - R * 1.12, y + 0.03, -0.02, 0.05)],
            "p": [(0.5, w + R, y, 0.02, -0.05), (0.75, w, y, 0.02, 0.0), (0.0, w - R, y, 0.02, 0.3), (0.16, w - R * 0.6, y + 0.075, 0.03, 0.4), (0.34, w + R * 1.0, y + 0.07, 0.02, 0.0), (0.44, w + R * 1.12, y + 0.03, 0.02, 0.0)]})
    m.arms(right, left, True)
    m.look((0.5, 0.8, 5))
    return m.out(True, (v, 0.0))


# ── standing ────────────────────────────────────────────────────────────────
def stand(n, hip, z, wide, stag, lean, right, left="same", sp=0.12, beat=2, bob=0.012, sw=0.018, look=(0, 1.0, 5), chop=0.0, knees=0.45):
    """On the spot, never still: he bounces in his knees and rides from foot to foot."""
    m = Arc(n)
    t = np.arange(n) / n * 2 * np.pi
    b = -np.abs(np.sin(t * beat / 2)) ** 0.8 if beat % 2 else np.cos(t * beat)
    s = np.sin(t)
    h = np.stack([s * sw, hip + b * bob, z + 0 * t, lean - b * 0.02, 0 * t, s * sw * 2.2], 1)
    m.h = h[:, :3]
    m.q[:, 0] = mul(axis(X, h[:, 3]), axis(Z, h[:, 5]))
    m.q[:, ID["spine"]] = mul(axis(X, sp - b * 0.02), axis(Z, -s * sw * 3))
    m.q[:, ID["chest"]] = mul(axis(Y, np.sin(t + 0.8) * 0.05), axis(X, 0.03 + b * 0.02))
    m.up = np.zeros(n, bool)
    for side_, x, k in (("n", -1, 0), ("p", 1, np.pi)):
        c = np.maximum(0, np.sin(t * max(1, beat) + k)) * chop
        at = np.stack([np.full(n, x * wide), 0.0418 + c * 0.05, np.full(n, x * stag)], 1)
        at[:, 1] += 0.04 * c
        m.place(side_, at, c * 0.4, np.zeros(n), knees)
    m.arms(right, left, True)
    m.head([(i, (look[0] + 2.2 * v, look[1], look[2])) for i, v in wave(n, (0.35, 1, 2.0), (0.15, 2, 0.3))])
    m.c[:] = 3
    return m.out(True, floor=False)


def stands():
    o = {}
    bob = lambda a, d=(0.0, 0.02, 0.01): [(0.0, *a), (0.5, tuple(np.array(a[0]) + d), *a[1:])]
    # ready for the ball: low, wide, hands out in front of him as a target
    ready = ((-0.27, 0.65, 0.27), (0.05, 0.55, 0.85), (0.55, -0.1, 0.8), (-0.75, -0.65, -0.2))
    o["idle"] = stand(48, 0.43, -0.06, 0.195, 0.06, 0.32, bob(ready), chop=0.25)
    ready2 = ((-0.27, 0.60, 0.20), (-0.15, 0.1, 0.98), (0.7, 0.3, 0.6), (-0.6, -0.65, -0.45))
    o["i_ready"] = stand(40, 0.445, -0.055, 0.185, -0.06, 0.28, bob(ready2), chop=0.2)
    # defense: down in it, one hand up in his face, one in the lane, feet chopping
    o["guard"] = stand(32, 0.362, -0.095, 0.245, 0.05, 0.46, GUARD_R, GUARD_L, sp=0.10, beat=4, bob=0.010, look=(0, 0.75, 4), chop=0.55, knees=0.75)
    # the play is over: tall and proud, hands on hips, or folded over his knees
    o["i_tall"] = stand(64, 0.542, 0.0, 0.135, 0.02, 0.0, bob(((-0.215, 0.50, 0.05), (0.05, -0.9, 0.4), (0.95, 0.1, -0.1), (-0.8, 0.1, -0.6)), (0, 0.008, 0)), sp=-0.03, beat=2, bob=0.004, sw=0.022, knees=0.2)
    o["i_hips"] = stand(64, 0.54, 0.0, 0.15, 0.02, 0.02, bob(((-0.175, 0.575, 0.045), (0.6, -0.5, 0.6), (0.7, 0.3, -0.6), (-1.0, 0.0, -0.35)), (0, 0.004, 0)), sp=-0.05, beat=2, bob=0.004, sw=0.02, knees=0.25)
    m = o["i_bent"] = stand(44, 0.48, -0.09, 0.16, 0.0, 0.55, bob(((-0.18, 0.60, 0.33), (0.2, -0.75, 0.6), (0.2, -0.6, -0.8), (-0.9, -0.1, -0.3)), (0, 0.0, 0)), sp=0.42, beat=2, bob=0.012, sw=0.006, look=(0, 0.7, 4), knees=0.35)
    # hands high in a shooter's face; a body on somebody
    o["h_up"] = stand(28, 0.41, -0.065, 0.215, 0.03, 0.12, bob(((-0.24, 1.10, 0.14), (-0.1, 0.97, 0.2), (0, -0.2, 0.97), (-0.85, -0.45, 0)), (0.03, 0.02, 0.02)), sp=0.04, beat=2, bob=0.014, look=(0, 1.2, 4), chop=0.4, knees=0.6)
    o["h_box"] = stand(28, 0.365, -0.115, 0.245, 0.02, 0.42, bob(((-0.36, 0.72, 0.02), (-0.7, 0.45, 0.5), (0.1, 0.4, -0.9), (-0.3, -0.85, -0.45))), sp=0.02, beat=2, bob=0.014, look=(0, 1.6, 2.5), chop=0.3, knees=0.8)
    return o


# ── what the app lays over a run: a stop, a cut, a start ────────────────────
def leans():
    """One pose each, held (two frames the same)."""
    o = {}

    def pose(hips, spine, chest, right, left, feet_, look=(0, 1.0, 5), down=3):
        m = Arc(2)
        m.body([(0, *hips)], [(0, *spine)], [(0, *chest)])
        m.feet({"n": [(0, *feet_[0])], "p": [(0, *feet_[1])]})
        m.arms([(0, *right)], [(0, *left)], True)
        m.look(look)
        m.c[:] = down
        return m.out(True, floor=False)

    # digging in: seat way back and down, heels ahead of him, arms thrown out
    o["a_stop"] = pose((0, 0.405, -0.16, -0.02, 0.12, 0), (0.30, -0.05, 0), (0.12, -0.05, 0), ((-0.36, 0.66, 0.16), (-0.6, 0.1, 0.75), (0.1, -0.9, 0.3), (-0.45, -0.6, -0.6)), ((-0.34, 0.78, 0.2), (-0.5, 0.5, 0.7), (0.1, -0.75, 0.6), (-0.5, -0.75, -0.4)), ((0.15, 0.0418, 0.21, -0.12), (0.17, 0.0418, 0.02, 0.0)))
    # cutting to his left: right leg planted far out, everything else already going
    o["a_cut"] = pose((0.05, 0.415, -0.03, 0.22, 0.25, -0.40), (0.16, 0.18, 0.12), (0.06, 0.2, 0.14), ((-0.33, 0.62, -0.10), (-0.4, -0.5, 0.6), (0.7, -0.3, 0.2), (-0.5, 0.1, -0.9)), ((-0.24, 0.80, 0.28), (0.1, 0.75, 0.65), (0.85, 0, 0.3), (-0.7, -0.7, -0.2)), ((0.40, 0.0418, -0.02, 0.15), (0.03, 0.075, -0.05, 0.45)), (2.0, 0.95, 4))
    # exploding out: one long drive leg, chest over the front knee
    o["a_go"] = pose((0, 0.425, 0.03, 0.42, 0.18, 0), (0.24, -0.25, 0), (0.12, -0.22, 0), ((-0.10, 0.88, 0.30), (0.25, 0.88, 0.4), (0.9, -0.2, 0.1), (-0.75, -0.75, -0.2)), ((-0.29, 0.66, -0.28), (0.1, -0.5, 0.85), (0.95, 0.1, 0.1), (-0.55, 0.35, -0.95)), ((0.09, 0.08, -0.38, 0.95), (0.09, 0.0418, 0.15, 0.0)), down=1)
    return o


# ── with the ball ───────────────────────────────────────────────────────────
def dribble(base, n, bounce, out_, low, off, look=(0, 1.05, 6), hipy=None, tilt=0.06):
    """Lays a dribbling right arm, a guarding left one and the ball over a loop. bounce: (when he pushes it down, floor, back in
    hand) of the loop. out_: where his hand has it at the top, against the floor (not his chest). low: how low his hand rides it."""
    m = Arc(n)
    m.q, m.h, m.c = base["q"].copy(), base["h"].copy(), base["c"].copy()
    m.up = np.zeros(n, bool)
    a, f, b = bounce
    top = np.array(out_, float)
    r = BALL
    # the ball: carried up and over by the hand, thrown at the floor, back up into it
    d = np.array([-0.02, 0, 0.05])
    keys = [(a, top + [0, -low, 0]), (f, np.array([top[0] - 0.02, r, top[2] + 0.05])), (b, top + [0, -low, 0.02]), (((b + a + 1) / 2) % 1 if b > a else (a + b) / 2, top)]
    t = np.arange(n) / n
    ball = np.zeros((n, 3))
    span = (f - a) % 1
    span2 = (b - f) % 1
    hold = (a - b) % 1
    for i, x in enumerate(t):
        u = (x - a) % 1
        A, F, Bk = keys[0][1], keys[1][1], keys[2][1]
        if u < span:
            k = u / span
            ball[i] = A + (F - A) * k
            ball[i, 1] = A[1] + (F[1] - A[1]) * k * (0.55 + 0.45 * k)
        elif u < span + span2:
            k = (u - span) / span2
            ball[i] = F + (Bk - F) * k
            ball[i, 1] = F[1] + (Bk[1] - F[1]) * k * (1.45 - 0.45 * k)
        else:
            k = (u - span - span2) / hold
            ball[i] = Bk + (A - Bk) * k
            ball[i, 1] += (top[1] - A[1]) * np.sin(np.pi * k)
    grip = np.zeros((n, 2))
    u = (t - a) % 1
    on = u >= span + span2 - 0.5 / n
    grip[:, 1] = on
    # the hand stays over it: rides it down a little way, waits, meets it
    hand_y = np.where(on, ball[:, 1], np.maximum(ball[:, 1], top[1] - low * 1.0))
    hand_y = np.where(on, ball[:, 1], np.maximum(hand_y, top[1] - low - 0.035))
    at = np.stack([ball[:, 0] * 0.5 + top[0] * 0.5, hand_y + r + 0.012, ball[:, 2] * 0.5 + top[2] * 0.5 - 0.045], 1)
    k = 3
    at = np.stack([np.convolve(np.r_[at[-k:, j], at[:, j], at[:k, j]], [0.25, 0.5, 0.25], "same")[k:-k] for j in range(3)], 1)
    fall = np.clip((ball[:, 1] - r) / (top[1] - r), 0, 1)
    fin = norm(np.stack([0 * t + 0.05, -0.55 + 0.75 * fall * on, 0 * t + 0.9], 1))
    pal = norm(np.stack([0 * t + 0.12, 0 * t - 1.0, 0.1 - 0.4 * fall], 1))
    turn = quat(frame(fin, pal))
    turn = same_side(turn[:, None])[:, 0]
    m.q[:, ID["chest"]] = mul(m.q[:, ID["chest"]], axis(Z, np.full(n, tilt)))
    m.arm("n", at, turn, np.tile([-0.75, 0.1, -0.7], (n, 1)).astype(float))
    g, c = m.chestwise()
    ks = [(q[0], *[flip(v) for v in q[1:]]) for q in off]
    m.arm("p", c + rot(g, ring([(q[0], q[1]) for q in ks], n) - JP[ID["chest"]]), mul(g, spin([(q[0], q[2], q[3]) for q in ks], n)), rot(g, ring([(q[0], q[4]) for q in ks], n)))
    m.look(look)
    return dict(q=same_side(norm(m.q)), h=m.h, c=base["c"], v=base["v"], loop=True, ball=ball, grip=grip)


SHIELD = [(0.0, (-0.25, 0.74, 0.27), (0.35, 0.55, 0.75), (0.45, -0.2, 0.85), (-0.85, -0.5, 0.05)), (0.5, (-0.27, 0.71, 0.25), (0.35, 0.5, 0.75), (0.45, -0.2, 0.85), (-0.85, -0.5, 0.05))]


def balls(L):
    o = {}
    # on the spot: a wide low rock, pounding it out by his foot
    base = stand(18, 0.385, -0.08, 0.235, 0.10, 0.38, GUARD_R, GUARD_L, sp=0.14, beat=1, bob=0.020, sw=0.02, look=(0, 1.0, 5), knees=0.6)
    o["hset"] = dribble(base, 18, (0.12, 0.42, 0.72), (-0.36, 0.43, 0.16), 0.09, SHIELD, tilt=0.10)
    n = lambda k: len(L[k]["q"])
    # (With the ball he walks and jogs down in a crouch, not up on his toes.)
    L = {**L, "a_walk": stride(0.92, 0.80, 0.53, 0.23, 0.25, 0.08, 0.06, 0.455, 0.012, 0.34, 0.20, GUARD_R[0][1], GUARD_R[0][1], wide=0.12), "a_jog": stride(0.70, 1.45, 0.48, 0.23, 0.29, 0.17, 0.13, 0.45, 0.02, 0.44, 0.28, GUARD_R[0][1], GUARD_R[0][1], wide=0.105)}
    o["b_walk"] = dribble(L["a_walk"], n("a_walk"), (0.05, 0.30, 0.55), (-0.31, 0.46, 0.19), 0.09, SHIELD, tilt=0.08)
    o["b_jog"] = dribble(L["a_jog"], n("a_jog"), (0.02, 0.34, 0.66), (-0.30, 0.48, 0.27), 0.09, SHIELD, tilt=0.08)
    run = [(0.0, (-0.13, 0.78, 0.29), (0.25, 0.8, 0.5), (0.9, -0.2, 0.2), (-0.75, -0.7, -0.2)), (0.5, (-0.27, 0.64, -0.10), (0.1, -0.2, 0.95), (0.95, 0.1, 0.1), (-0.6, 0.1, -0.95))]
    o["b_run"] = dribble(L["a_run"], n("a_run"), (0.0, 0.36, 0.72), (-0.27, 0.53, 0.38), 0.09, run)
    o["b_sprint"] = dribble(L["a_sprint"], n("a_sprint"), (0.0, 0.38, 0.76), (-0.25, 0.55, 0.46), 0.10, run)
    o["b_back"] = dribble(L["a_back"], n("a_back"), (0.05, 0.34, 0.62), (-0.33, 0.45, 0.06), 0.09, SHIELD, tilt=0.12)
    # sideways with it, to his left and to his right (the ball is in his right)
    o["b_side"] = dribble(L["a_side"], n("a_side"), (0.05, 0.34, 0.62), (-0.33, 0.46, 0.12), 0.09, SHIELD, tilt=0.08)
    # and the other way, toward the ball
    m = L["a_side"]
    sw = [ID[n[:-1] + ("n" if n[-1] == "p" else "p")] if i > 4 else i for i, n in enumerate(NM)]
    h = len(m["q"]) // 2
    q = np.roll(m["q"], -h, 0)[:, sw] * [1, -1, -1, 1]
    away = dict(m, q=q, h=np.roll(m["h"], -h, 0) * [-1, 1, 1], c=np.roll((m["c"] >> 1 & 1) | (m["c"] & 1) << 1, -h), v=(-m["v"][0], 0.0))
    o["b_away"] = dribble(away, 2 * h, (0.05, 0.34, 0.62), (-0.34, 0.46, 0.12), 0.09, SHIELD, tilt=0.10)
    return o


def make():
    L = loops()
    return {**L, **stands(), **leans(), **balls(L)}


if __name__ == "__main__":
    import json

    new = make()
    w = os.path.join(REPO, "../source/work")
    f = os.path.join(w, "clips.json")
    o = {}
    for k, c in new.items():
        o[k] = dict(n=len(c["q"]), loop=c["loop"], q=np.round(c["q"], 4).ravel().tolist(), h=np.round(c["h"], 4).ravel().tolist())
        if "ball" in c:
            o[k]["ball"] = np.round(c["ball"], 4).ravel().tolist()
        G, P = fk(c["q"], c["h"])
        d = 2 * np.degrees(np.arccos(np.clip(np.abs((np.roll(G, -1, 0) * G).sum(-1)), 0, 1)))
        a, b = np.unravel_index(d.argmax(), d.shape)
        F = feet(G, P)
        print(f"{k:9s} n {len(c['q']):3d} fastest {NM[b]:7s} {d.max():4.0f} at {a} lowest foot {min(min(F[s]['heel'].min(), F[s]['toe'].min() - 0.0135) for s in 'pn'):+.3f} hips {c['h'][:, 1].min():.3f}")
    json.dump(o, open(f, "w"))
