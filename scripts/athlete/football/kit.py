"""What football's moves are made with. A move is drawn in the world: where he goes, which foot is on the grass when and
where, how he leans, where his hands are. Everything else (knees, hip height, shoulders turning against the hips) follows
from that. Lengths in heights, 30 frames a second, +x his left, +z the way he faces at the start."""
import json, os, sys

HERE_F = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE_F, "../anim"))
import numpy as np
from bodymath import *
from hoops import ALONG, PALM, Move, curve

I = lambda b: ID[b]
X, Y, Z = [1, 0, 0], [0, 1, 0], [0, 0, 1]
TOE = np.array([0.0, JP[ID["toep"]][1] - JP[ID["footp"]][1], np.hypot(*(JP[ID["toep"]] - JP[ID["footp"]])[[0, 2]])])
ANK = JP[ID["footp"]][1]
LEG = np.linalg.norm(JP[ID["shinp"]] - JP[ID["thighp"]]) + np.linalg.norm(JP[ID["footp"]] - JP[ID["shinp"]])
SGN = {"p": 1, "n": -1}
ease = lambda u: np.clip(u, 0, 1) ** 2 * (3 - 2 * np.clip(u, 0, 1))


def k1(keys, n):
    """Keys, a number or an array: one value a frame."""
    if isinstance(keys, np.ndarray):
        return keys
    if np.isscalar(keys):
        return np.full(n, float(keys))
    return curve(keys, n)[:, 0]


def at(arr, t):
    """An array between its frames, carried on past its ends."""
    arr = np.asarray(arr, float)
    n = len(arr)
    if t <= 0:
        return arr[0] + (arr[1] - arr[0]) * t
    if t >= n - 1:
        return arr[-1] + (arr[-1] - arr[-2]) * (t - n + 1)
    i = int(t)
    return arr[i] * (1 - t + i) + arr[i + 1] * (t - i)


class Man(Move):
    """One man for n frames. `vel` = speed forward and to his left (heights a second, keys), `yaw` = which way he faces."""

    def __init__(self, n, fwd=2.0, left=0.0, yaw=0.0, start=(0, 0)):
        super().__init__(n)
        self.v = np.stack([k1(left, n), k1(fwd, n)], 1)
        self.yaw = k1(yaw, n)
        d = (self.v[:-1] + self.v[1:]) / 60
        self.P = np.concatenate([[start], np.cumsum(d, 0) + np.array(start)])
        self.sp = np.hypot(self.v[:, 0], self.v[:, 1])
        self.ank = {}
        self.fyaw = {}
        self.pit = {}

    def loc(self, w):
        """World place (x y z a frame) to his own."""
        d = np.asarray(w, float) - np.stack([self.P[:, 0], 0 * self.yaw, self.P[:, 1]], 1)
        return rot(axis(Y, -self.yaw), d)

    # ── feet ────────────────────────────────────────────────────────────────
    def steps(self, plan, stance=6.0, every=10.0, wide=0.045, lift=None, push=0.8, land=0.1):
        """plan = [(side, on, off, dx, dz, turn)…]: the foot is down from `on` to `off`, dx to that side and dz ahead of where he
        is in the middle of it (or a world place if `turn` is a tuple (yaw, x, z)). Before and after the plan he just runs."""
        n = self.n
        plan = sorted(plan, key=lambda s: s[1])
        by = {"p": [], "n": []}
        def add(side, on, off, dx=0.0, dz=0.0, turn=0.0):
            m = (on + off) / 2
            y = at(self.yaw, m)
            if isinstance(turn, tuple):
                y, px, pz = turn
            else:
                c, s = np.cos(y), np.sin(y)
                ox, oz = SGN[side] * (wide + dx), 0.012 + dz
                P = at(self.P, m)
                px, pz = P[0] + c * ox + s * oz, P[1] - s * ox + c * oz
                y = y + turn
            by[side].append((on, off, px, pz, y))
        for s in plan:
            add(*s)
        other = {"p": "n", "n": "p"}
        # running in, and running on
        if plan:
            s, t = other[plan[0][0]], plan[0][1] - every
            while t > -every * 3:
                add(s, t, t + stance)
                s, t = other[s], t - every
            s, t = other[plan[-1][0]], plan[-1][1] + every
        else:
            s, t = "p", -2 * every
        while t < n + every * 3:
            add(s, t, t + stance)
            s, t = other[s], t + every
        f = np.arange(n, dtype=float)
        self.c[:] = 0
        for k, sd in enumerate("pn"):
            st = sorted(by[sd])
            ank, pit, yw = np.zeros((n, 3)), np.zeros(n), np.zeros(n)
            def ankle(c, p):
                """Rolling over the toes: the toes stay, the heel comes up."""
                q = mul(axis(Y, np.array(c[4])), axis(X, np.array(p)))
                base = np.array([c[2], 0, c[3]]) + rot(axis(Y, np.array(c[4])), [0, 0, 0.45 * TOE[2]])
                return base + [0, ANK + TOE[1], 0] - rot(q, TOE)
            for a, b in zip(st[:-1], st[1:]):
                # on the grass
                m = (f >= a[0]) & (f <= a[1])
                sp = np.interp((a[0] + a[1]) / 2, f, self.sp)
                pu = push * np.clip(0.35 + sp * 0.32, 0.3, 1.0)
                roll = lambda t: pu * ease((t - a[0] - (a[1] - a[0]) * 0.42) / max(0.1, (a[1] - a[0]) * 0.58)) - 0.0
                for i in np.flatnonzero(m):
                    pit[i] = roll(f[i])
                    ank[i], yw[i] = ankle(a, pit[i]), a[4]
                    if f[i] < a[1] - 0.4 or a[1] - a[0] < 2:
                        self.c[i] |= 1 << k
                # through the air to the next
                m = (f > a[1]) & (f < b[0])
                p0, p1 = roll(a[1]), land
                A, B = ankle(a, p0), ankle(b, p1)
                D = np.hypot(B[0] - A[0], B[2] - A[2])
                T = max(1.0, b[0] - a[1])
                L = lift if lift is not None else np.clip(0.035 + 0.17 * D, 0.03, 0.235)
                L = min(L, 0.018 * T + 0.02)
                heel = np.clip(0.3 + 1.0 * D, 0.3, 1.25)
                for i in np.flatnonzero(m):
                    u = (f[i] - a[1]) / T
                    s = u + 0.45 * (ease(u) - u)
                    ank[i] = A + (B - A) * s
                    ank[i, 1] += L * np.sin(np.pi * u ** 0.82) ** 1.15
                    pit[i] = p0 * (1 - ease(u / 0.35)) + heel * np.sin(np.pi * np.clip(u / 0.78, 0, 1)) ** 1.2 * (1 if D > 0.2 else 0.5) + p1 * ease((u - 0.6) / 0.4)
                    yw[i] = a[4] + (b[4] - a[4]) * ease(u)
            self.ank[sd], self.pit[sd], self.fyaw[sd] = ank, pit, yw
        return self

    def set_foot(self, sd, keys, pitch=0.0, yaw=0.0, w=((0, 1),)):
        """A foot somewhere of its own (his space, ankle), for the frames w says: knees in the air, legs trailing."""
        n = self.n
        k = k1(w, n)[:, None]
        l = self.loc(self.ank[sd]) if sd in self.ank else np.zeros((n, 3))
        to = l * (1 - k) + curve(keys, n) * k
        self.ank[sd] = rot(axis(Y, self.yaw), to) + np.stack([self.P[:, 0], 0 * self.yaw, self.P[:, 1]], 1)
        self.pit[sd] = self.pit.get(sd, np.zeros(n)) * (1 - k[:, 0]) + k1(pitch, n) * k[:, 0]
        self.fyaw[sd] = self.fyaw.get(sd, self.yaw) * (1 - k[:, 0]) + (self.yaw + k1(yaw, n)) * k[:, 0]
        b = 1 if sd == "p" else 2
        self.c[k[:, 0] > 0.5] &= ~b
        return self

    # ── trunk ───────────────────────────────────────────────────────────────
    def trunk(self, high=0.535, bow=0.12, tip=0.0, turn=0.0, back=None, side=None, coil=0.0, sway=0.0, ahead=0.0, bob=0.012, swing=1.0, lean=0.45):
        """high = hips off the grass; bow / tip / turn = the whole of him forward, to his right, to his left; back / side / coil =
        his chest against his hips the same three ways; sway, ahead = hips off his line."""
        n = self.n
        a = np.gradient(smooth(self.v, 1.2), axis=0) * 30
        c, s = np.cos(self.yaw), np.sin(self.yaw)
        al, af = a[:, 0] * c - a[:, 1] * s, a[:, 0] * s + a[:, 1] * c
        lf, ll = np.clip(af / 5.3 * lean, -0.35, 0.4), np.clip(al / 5.3 * lean, -0.6, 0.6)
        L = {k: self.loc(self.ank[k]) for k in self.ank}
        dz = smooth((L["p"][:, 2] - L["n"][:, 2])[:, None], 0.6)[:, 0] if L else np.zeros(n)
        low = np.minimum(L["p"][:, 1], L["n"][:, 1]) if L else np.zeros(n)
        air = smooth(np.clip((low - 0.06) / 0.05, 0, 1)[:, None], 1.0)[:, 0]
        bow, tip, turn = k1(bow, n) + lf, k1(tip, n) - ll, k1(turn, n)
        self.h = np.stack([k1(sway, n), k1(high, n) + bob * (air * 2 - 0.6), k1(ahead, n)], 1)
        # hips go with the leading leg, shoulders the other way
        hy = -np.clip(dz * 0.42, -0.3, 0.3) * swing
        self.q[:, 0] = mul(axis(Y, turn + hy), mul(axis(Z, tip), axis(X, bow)))
        bk = k1(back if back is not None else 0.1, n)
        sd = k1(side if side is not None else 0.0, n) - tip * 0.35
        co = k1(coil, n) - hy * 1.9
        for b, w in (("spine", 0.5), ("chest", 0.5)):
            self.q[:, I(b)] = mul(axis(Y, co * w), mul(axis(Z, sd * w), axis(X, bk * w)))
        return self

    def legs(self, out=0.10, reach=0.985):
        """Knees bent to get the feet where they are; hips no higher than the legs are long."""
        n = self.n
        L = {s: self.loc(self.ank[s]) for s in "pn"}
        G, W = fk(self.q, self.h)
        drop = np.zeros(n)
        for k, s in enumerate("pn"):
            t = W[:, I("thigh" + s)]
            d = L[s] - t
            flat = d[:, 0] ** 2 + d[:, 2] ** 2
            most = np.sqrt(np.maximum((reach * LEG) ** 2 - flat, 0.01))
            down = (self.c >> k & 1) > 0
            drop = np.maximum(drop, np.where(down, -d[:, 1] - most, 0))
        if drop.max() > 0:
            r = 4
            p = np.pad(drop, r, "edge")
            wide = np.array([p[i : i + 2 * r + 1].max() if 0 else max(p[i + r + j] * np.cos(j / (r + 1) * np.pi / 2) for j in range(-r, r + 1)) for i in range(n)])
            self.h[:, 1] -= np.maximum(smooth(wide[:, None], 0.8)[:, 0], drop)
        for k, s in enumerate("pn"):
            x = SGN[s]
            y = self.fyaw[s] - self.yaw
            fy = rot(axis(Y, y), [0, 0, 1.0])
            G, _ = fk(self.q, self.h)
            hf = rot(G[:, 0], [0, 0, 1.0])
            pole = norm(fy * 0.6 + hf * 0.6 + np.array([x * out, 0.12, 0]))
            f = I("foot" + s)
            self.q = limb(self.q, self.h, (I("thigh" + s), I("shin" + s), f), L[s], pole, keep=False)
            G, _ = fk(self.q, self.h)
            fwd = JP[I("toe" + s)] - JP[f]
            yaw0 = np.arctan2(fwd[0], fwd[2])
            pt = self.pit[s]
            want = mul(axis(Y, y + x * 0.1), mul(axis(X, pt), axis(Y, np.full(n, -yaw0))))
            self.q[:, f] = mul(inv(G[:, I("shin" + s)]), want)
            # toes stay down while the heel comes up
            down = smooth(((self.c >> k & 1) > 0).astype(float)[:, None], 0.7)[:, 0]
            self.q[:, I("toe" + s)] = axis(np.cross(norm(np.array([fwd[0], 0, fwd[2]])), Y), np.clip(pt, 0, 0.8) * down)
        return self

    # ── arms: places are where they'd be on a man standing straight, and go with his chest ─────────────────────────────
    def on_chest(self, p, free=False):
        G, W = fk(self.q, self.h)
        c = I("chest")
        g = G[:, c]
        return (rot(g, np.asarray(p, float)) if free else W[:, c] + rot(g, np.asarray(p, float) - JP[c]))

    def arm(self, s, where, fingers, palm, pole, w=((0, 1),)):
        n = self.n
        a, f, p, o = (curve(k, n) if not isinstance(k, np.ndarray) else k for k in (where, fingers, palm, pole))
        o = self.on_chest(o, True)
        return self.hand(s, self.on_chest(a), self.on_chest(norm(f), True), self.on_chest(norm(p), True), [(i, o[i]) for i in range(n)], w)

    def tuck(self, s="n", high=0.0, tight=1.0, w=((0, 1),)):
        """High and tight: elbow in, forearm under the ball, hand over its point."""
        x, n = SGN[s], self.n
        b = np.array([0.006 * np.sin(i * 0.6) for i in range(n)])
        up = k1(high, n)
        wr = np.stack([np.full(n, x * 0.128) * tight, 0.735 + b + up, np.full(n, 0.150)], 1)
        return self.arm(s, wr, [(0, (-x * 0.62, 0.62, 0.48))], [(0, (-x * 0.35, 0.35, -0.87))], [(0, (x * 0.5, -0.8, -0.45))], w)

    def pump(self, s="p", big=1.0, w=((0, 1),)):
        """The free arm, against its own leg."""
        x, n = SGN[s], self.n
        L = self.loc(self.ank[s])
        u = np.clip(-smooth(L[:, 2:3], 1.0)[:, 0] / 0.24 * big, -1.1, 1.1)
        fw = np.array([x * 0.095, 0.755, 0.185])
        mid = np.array([x * 0.165, 0.655, 0.075])
        bk = np.array([x * 0.185, 0.655, -0.085])
        p = np.where(u[:, None] > 0, mid + (fw - mid) * u[:, None], mid + (bk - mid) * -u[:, None])
        f = np.stack([-x * 0.25 * np.ones(n), 0.35 + 0.45 * u, 0.85 - 0.25 * u], 1)
        return self.arm(s, p, f, [(0, (-x * 0.95, -0.1, 0.1))], [(0, (x * 0.42, -0.55, -0.75))], w)

    def look(self, to=((0, (0, 0.9, 6)),), w=0.85):
        """Eyes on a place (his own space)."""
        return self.head(list(to), w)

    def world(self):
        """Joint places in the world."""
        _, W = fk(self.q, self.h)
        return rot(axis(Y, self.yaw)[:, None], W) + np.stack([self.P[:, 0], 0 * self.yaw, self.P[:, 1]], 1)[:, None]

    def out(self, **more):
        return dict(q=same_side(norm(self.q)), h=self.h, c=self.c & 3, path=np.stack([self.P[:, 0], self.P[:, 1], self.yaw], 1), **more)


def flip(m):
    """The same man the other way round."""
    sw = [i if i < 5 else ID[NM[i][:-1] + ("n" if NM[i][-1] == "p" else "p")] for i in range(NB)]
    o = dict(m, q=m["q"][:, sw] * [1, -1, -1, 1], h=m["h"] * [-1, 1, 1], c=(m["c"] & 1) << 1 | (m["c"] >> 1 & 1), path=m["path"] * [-1, 1, -1])
    if "ball" in m:
        o["ball"] = m["ball"] * [-1, 1, 1]
    return o


def save(clips, name="clips"):
    """For the bench (outside the repo). A move is {name: [man, …]}."""
    d = os.path.join(REPO, "../source/football/work")
    os.makedirs(d, exist_ok=True)
    r = lambda a, k=4: np.round(a, k).ravel().tolist()
    o = {}
    for k, men in clips.items():
        assert all(np.isfinite(m["q"]).all() and np.isfinite(m["h"]).all() for m in (men if isinstance(men, list) else [men])), k + " has two keys on one frame"
        men = men if isinstance(men, list) else [men]
        o[k] = dict(n=len(men[0]["q"]), loop=bool(men[0].get("loop")), men=[dict(q=r(m["q"]), h=r(m["h"]), path=r(m["path"]), **({"ball": r(m["ball"])} if "ball" in m else {}), **({"role": m["role"]} if "role" in m else {})) for m in men])
    json.dump(o, open(os.path.join(d, name + ".json"), "w"))
    print("saved", name, {k: v["n"] for k, v in o.items()})
