"""Everything he does at the rim: dunks, layups and close finishes, each made whole (body, hands and ball on one clock).
Names start `d_` (dunks) and `l_` (layups). All are right-handed going left foot first; the game mirrors them.
Places are in heights (+x his left, +y up, +z at the rim), frames are 30 a second. Which one shows when is the app's
business (components/rebuild/nba/gameday/finishes.ts). Marks as in hoops.py: start, feet off the floor, ball gone, landed, end."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from hoops import ALONG, PALM, R as BALL, Move, curve, frame, quat

X, Y, Z = [1, 0, 0], [0, 1, 0], [0, 0, 1]

# How a right hand lies on the ball: from the ball's middle to his palm, and the way his fingers point.
SIDE = ((-0.8, -0.2, -0.5), (0.1, 0.15, 1))
LOAD = ((-0.45, -0.7, -0.5), (0.1, 0.6, 0.55))
TRAY = ((-0.05, -1, -0.12), (0, 0.1, 1))  # palm up, fingers at the rim
WAITER = ((-0.05, -0.9, -0.43), (0, 0.43, -0.9))  # palm up, fingers back over his shoulder
PUSH = ((0, -0.7, -0.71), (0, 0.7, -0.7))  # behind and under it, as a shot
OVER = ((0, -0.62, -0.78), (0, 0.78, -0.62))
COCK = ((-0.1, -0.4, -0.9), (0, 0.9, -0.4))  # behind it, arm drawn back
SLAM = ((0, 0.62, -0.78), (0, 0.78, 0.62))  # on top of it, going down through the rim
# two hands on it, one each side (the left is the mirror)
BOTH = ((-0.93, -0.2, -0.3), (0, 0.1, 1))
BOTHUP = ((-0.88, -0.35, -0.32), (0, 0.75, 0.6))
BOTHBACK = ((-0.84, -0.3, -0.45), (0, 0.9, -0.4))
BOTHSLAM = ((-0.74, 0.48, -0.47), (0, 0.6, 0.8))

# Legs in the air: (his right foot, toes down), (his left foot, toes down), which way the knees go
LEGS = {
    "knee": ((-0.062, 0.29, 0.165), 0.3, (0.058, 0.075, -0.15), 1.05, 0),
    "high": ((-0.06, 0.35, 0.15), 0.5, (0.055, 0.14, -0.2), 1.15, 0),
    "glide": ((-0.07, 0.21, 0.27), 0.2, (0.06, 0.2, -0.27), 1.2, 0),
    "tuck": ((-0.075, 0.18, -0.19), 1.15, (0.075, 0.21, -0.2), 1.15, 0),
    "bent": ((-0.075, 0.25, -0.13), 1.15, (0.075, 0.27, -0.14), 1.15, 0.25),
    "frog": ((-0.12, 0.25, -0.07), 0.95, (0.12, 0.27, -0.06), 0.95, 1.1),
    "jack": ((-0.08, 0.31, 0.12), 0.55, (0.08, 0.28, 0.09), 0.6, 0.35),
    "long": ((-0.07, 0.075, -0.05), 0.95, (0.07, 0.055, -0.02), 0.9, 0),
    "split": ((-0.13, 0.12, 0.08), 0.6, (0.12, 0.1, -0.12), 0.95, 0.2),
    "trail": ((-0.07, 0.24, -0.17), 1.15, (0.065, 0.07, -0.05), 0.95, 0),
    "swing": ((-0.07, 0.13, 0.17), 0.5, (0.07, 0.16, 0.13), 0.55, 0.2),
}


def flip(v):
    return (-v[0], *v[1:])


def turns(keys, n, frames=None):
    """Keys of (frame, fingers, palm) as one smooth turning of the hand, the short way round from each to the next."""
    q = quat(np.stack([frame(norm(np.array(f, float))[None], np.array(p, float)[None])[0] for _, f, p in keys]))
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0:
            q[i] *= -1
    return norm(curve([(k[0], v) for k, v in zip(keys, q)], n))


class Reach(Move):
    """Move with arms solved as arms are: the elbow a hinge, the upper arm turning with it, so nothing flips overhead."""

    def arm(self, s, at, turn, pole):
        n, x = self.n, 1 if s == "p" else -1
        full = self.q.copy()
        cl, a, fo, tw, ha = (ID[b + s] for b in ("clav", "arm", "fore", "twist", "hand"))
        G, P = fk(full, self.h)
        d = rot(inv(G[:, ID["chest"]]), norm(at - P[:, a]))
        up = np.clip((d[:, 1] + 0.25) * 0.42, 0, 0.5)
        full[:, cl] = mul(axis([0, 0, 1], x * smooth(up, 1)), axis([0, 1, 0], -x * np.clip(smooth(d[:, 2], 1), -0.4, 0.8) * 0.22))
        G, P = fk(full, self.h)
        A = P[:, a]
        l1, l2 = np.linalg.norm(JP[fo] - JP[a]), np.linalg.norm(JP[ha] - JP[fo])
        d = at - A
        D = np.clip(np.linalg.norm(d, axis=1), 0.12, (l1 + l2) * 0.992)
        d = norm(d)
        sd = norm(np.asarray(pole, float)) + np.array([x * 0.011, -0.017, -0.013])
        for w in (1.0, 0.8):
            sd = norm(sd - d * (sd * d).sum(1, keepdims=True))
            sd = smooth(sd, w)
        sd = norm(sd - d * (sd * d).sum(1, keepdims=True))
        c = (l1**2 + D**2 - l2**2) / (2 * l1 * D)
        el = A + d * (l1 * c)[:, None] + sd * (l1 * np.sqrt(np.maximum(0, 1 - c**2)))[:, None]
        end = A + d * D[:, None]
        nrm = norm(np.cross(sd, d))

        def bone(i, j, v):
            r = norm(JP[j] - JP[i])
            rn = norm(np.cross(r, [0, 0, 1.0]))
            m0 = np.stack([r, rn, np.cross(r, rn)], -1)
            v = norm(v)
            return quat(np.stack([v, nrm, np.cross(v, nrm)], -1) @ m0.T)

        ga, gb = bone(a, fo, el - A), bone(fo, ha, end - el)
        rest_ = quat(np.repeat(frame(ALONG[s][None], PALM[s][None]), n, 0))
        want = mul(turn, inv(rest_))
        ax = norm(JP[ha] - JP[fo])
        loc = mul(inv(gb), want)
        t = 2 * np.arctan2((loc[:, :3] * ax).sum(1), loc[:, 3])
        t = np.unwrap((t + np.pi) % (2 * np.pi) - np.pi)
        t = t - 2 * np.pi * np.round(np.median(t) / (2 * np.pi))
        t = smooth(np.clip(t, -2.7, 2.7), 0.7)
        full[:, a] = mul(inv(G[:, cl]), ga)
        full[:, fo] = mul(mul(inv(ga), gb), axis(ax, t * 0.45))
        full[:, tw] = axis(ax, t * 0.45)
        base = axis(ax, t * 0.55)
        G, _ = fk(full, self.h)
        q = mul(inv(mul(G[:, fo], base)), want)
        q = np.where(q[:, 3:] < 0, -q, q)
        ang = 2 * np.arccos(np.clip(q[:, 3], -1, 1))
        # (a wrist only goes so far)
        q = slerp(np.array([0, 0, 0, 1.0]), q, np.minimum(1, 1.35 / np.maximum(ang, 1e-6)))
        full[:, ha] = mul(base, norm(smooth(same_side(q[:, None])[:, 0], 0.7)))
        for i in (cl, a, fo, tw, ha):
            self.q[:, i] = full[:, i]
        return self

    def steady(self, most=48):
        """No arm joint turns further than a real one could in a thirtieth of a second, and no foot is under the floor."""
        for i in [ID[b + s] for s in "pn" for b in ("clav", "arm", "fore", "twist", "hand")] + [ID["neck"], ID["head"]]:
            for _ in range(6):
                q = same_side(self.q[:, i][:, None])[:, 0]
                d = np.concatenate([2 * np.degrees(np.arccos(np.clip(np.abs((q[1:] * q[:-1]).sum(-1)), 0, 1))), [0]])
                hot = np.maximum(d, np.roll(d, 1)) > most
                if not hot.any():
                    break
                w = np.clip(smooth(hot.astype(float), 1.3) * 2, 0, 1)
                self.q[:, i] = slerp(q, norm(smooth(q, 1.4)), w)
        G, P = fk(self.q, self.h)
        F = feet(G, P)
        low = np.min([np.minimum(F[s]["heel"], F[s]["toe"] - 0.0135) for s in "pn"], 0)
        self.h[:, 1] += smooth(np.where(self.up, 0, np.maximum(-low, 0)), 1)
        return self

    def carry(self, s, keys, until, free, ease, body, own=False):
        """keys: (frame, from the ball's middle to his palm, fingers, elbow towards); free: places, fingers and palm after,
        which go round with his `body`. `own`: so do the keys (the ball is tucked in while he turns)."""
        n, x = self.n, 1 if s == "p" else -1
        on = turns([(f, g, tuple(-np.array(t))) for f, t, g, _ in keys], n)
        if own:
            on = mul(body, on)
        u = np.clip((np.arange(n) - until) / ease, 0, 1)
        u = u * u * (3 - 2 * u)
        pl, fr, pm = free
        fr_, pm_ = dict(fr), dict(pm)
        times = sorted(set(fr_) & set(pm_))
        off = mul(body, turns([(k, fr_[k], pm_[k]) for k in times], n))
        turn = slerp(on, off, u)
        R0 = np.array([1.0, 0, 0]), np.array([0, 1.0, 0])
        f, p = rot(on, np.repeat(R0[0][None], n, 0)), rot(on, np.repeat(R0[1][None], n, 0))
        at = self.ball - p * (BALL + 0.012) - f * 0.05
        self.grip[:, 0 if s == "p" else 1] = np.clip(1 - (np.arange(n) - until + 1) / 2, 0, 1)
        at = at * (1 - u[:, None]) + rot(body, curve(pl, n)) * u[:, None]
        k = curve([(k[0], k[3]) for k in keys] + ([(n - 1, keys[-1][3])] if keys[-1][0] < n - 1 else []), n)
        k = rot(body, k) if own else k
        v = np.clip((np.arange(n) - until + 1) / 5, 0, 1)[:, None]
        z = np.clip((np.arange(n) - n + 12) / 8, 0, 1)[:, None]
        loose = rot(body, np.array([x * 0.45, -0.8, -0.4]) * (1 - z) + np.array([x * 0.42, -0.3, -0.85]) * z)
        return self.arm(s, at, turn, norm(k) * (1 - v) + loose * v)


def finish(C, base, L, Rl, N, E, ball, right, left, legs, hips=(), spine=(), chest=(), at=(), lead="n", ends="snap", rests=None, off="out", look=(0, 1.35, 0.9), land="soft", low=0.475, two=False, own=False, hold=2, still=False):
    """ball: (frame, place). right / left: (frame, how the hand lies, elbow towards), then when it lets go. hips, spine, chest:
    (frame, bows, turns left, tips right). legs: (frame, which of LEGS). `lead`: the foot in front in the air (the other one
    jumped). `two`: off both feet. `off`: what the free arm does. `ends`: what the shooting arm does after."""
    n = E + 1
    m = Reach(n)
    if still:
        m.base(C["stand"], [(0, 0), (n - 1, 0.01)])
        m.h[:, [0, 2]] *= 0
    elif two:
        m.base(C["layup"], [(0, 15.5 - L), (L, 15.5), (Rl, 21), (N, 34), (n - 1, 41)])
        m.h[:, [0, 2]] *= 0
        m.h[:, 1] = np.minimum(m.h[:, 1], 0.562)
        f = rot(m.q[:, 0], [0, 0, 1.0])
        m.q[:, 0] = mul(axis(Y, -np.unwrap(np.arctan2(f[:, 0], f[:, 2])) * 0.8), m.q[:, 0])
        m.calm("spine", 0.5).calm("chest", 0.5)
    else:
        # the last steps of a real run, his jumping foot down at L
        s = 18 if lead == "n" else 18 + len(C["run"]["q"]) / 2
        m.base(C["run"], [(0, s + 10 - L), (n - 1, s + 10 - L + n - 1)], True)
        m.h[:, [0, 2]] *= 0
    air = curve([(0, 0), (max(1, L - 2), 0), (L + 4, 1), (n - 1, 1)], n)[:, 0]
    crouch = 0.445 if two else 0.51
    m.hips([(0, (0, crouch + 0.03, 0)), (L * 0.55, (0, crouch, -0.02 if two else 0)), (L, (0, 0.548, 0)), (L + 4, (0, 0.56, 0)), (N - 1, (0, 0.55, 0)), (N + 3, (0, low, -0.03)), (E, (0, 0.53, -0.01))], [(0, 1 if two else 0), (L - 2, 1 if two else 0.3), (L + 3, 1), (E, 1)])
    for b in ("hips", "spine", "chest"):
        m.q[:, ID[b]] = slerp(m.q[:, ID[b]], np.array([0, 0, 0, 1.0]), (np.maximum(air, 0.75) if two or still else air) * 0.92)
    # his middle: bows on landing whatever he did up there
    turn = curve([(k[0], k[2]) for k in hips] or [(0, 0)], n)[:, 0]
    if at:
        m.h = m.h + curve(at, n)
    m.q[:, 0] = mul(axis(Y, turn), m.q[:, 0])
    m.lean("hips", X, [(k[0], k[1]) for k in hips] or [(0, 0)]).lean("hips", Z, [(k[0], k[3]) for k in hips] or [(0, 0)])
    for b, keys, soft in (("spine", spine, 0.24), ("chest", chest, 0.04)):
        keys = [k for k in keys if k[0] < N - 1] or [(0, 0.05, 0, 0)]
        keys = [*keys, (N, 0.05, 0, 0), (N + 3, soft, 0, 0), (E, 0.08, 0, 0)]
        m.lean(b, Y, [(k[0], k[2]) for k in keys]).lean(b, X, [(k[0], k[1]) for k in keys]).lean(b, Z, [(k[0], k[3]) for k in keys])
    # legs: from the run (or the crouch) into the air shapes, then both feet under him
    m.up = np.zeros(n, bool)
    m.up[L:N] = True
    side = {"n": [], "p": []}
    pit = {"n": [], "p": []}
    wide = [(0, 0)]
    zr, zl = {"soft": (0.03, -0.03), "stag": (0.09, -0.08), "wide": (0.0, 0.0)}[land]
    w = 0.125 if land == "wide" else 0.095
    if two or still:
        for s, x in (("n", -1), ("p", 1)):
            side[s] += [(0, (x * 0.095, 0.0418, 0.02 * x)), (L * 0.6, (x * 0.095, 0.0418, 0.02 * x)), (L, (x * 0.092, 0.08, -0.005))]
            pit[s] += [(0, 0), (L * 0.6, 0.02), (L, 0.75)]
    for f, name in legs:
        a, pa, b, pb, out = LEGS[name]
        if lead == "p":
            a, pa, b, pb = flip(b), pb, flip(a), pa
        side["n"].append((f, a)), side["p"].append((f, b)), pit["n"].append((f, pa)), pit["p"].append((f, pb)), wide.append((f, out))
    wide += [(N - 1, 0.1), (E, 0)]
    for s, x, z in (("n", -1, zr), ("p", 1, zl)):
        late = 1 if (land == "stag" and s == "n") else 0
        side[s] += [(N - 2 + late, (x * (w - 0.01), 0.055, z)), (N + late, (x * w, 0.0418, z)), (E, (x * w, 0.0418, z))]
        pit[s] += [(N - 2 + late, 0.45), (N + 1 + late, 0), (E, 0)]
        p = curve(side[s], n)
        # the legs go round with his hips, and along with them
        p = rot(axis(Y, turn), p) + np.stack([m.h[:, 0], 0 * turn, m.h[:, 2] - curve([(0, 0), (N, 0), (N + 3, -0.03), (E, -0.01)], n)[:, 0]], 1) * np.array([1, 0, 1.0])
        k = curve(wide, n)[:, 0]
        pole = rot(axis(Y, turn), np.stack([x * (0.12 + k), 0 * k, np.ones(n)], 1))
        lw = [(0, 1), (E, 1)] if two or still else [(0, 0), (L - 2, 0), (L + 3, 1), (E, 1)]
        G, _ = fk(m.q, m.h)
        step(m, s, p, pit[s], lw, turn, pole)
    m.c[:] = 3 if two or still else m.c
    m.c[L:N] = 0
    m.c[N:] = 3
    if abs(turn[N:]).max() > 0.05:
        m.c[N:] = 0
        for f in range(N, n):
            if abs(turn[f:] - turn[-1]).max() < 0.03:
                m.c[f:] = 3
                break
    m.ballpath([*ball, (E, ball[-1][1])], Rl)
    if own:
        m.ball = rot(axis(Y, turn), m.ball)
    for s, spec in (("n", right), ("p", left)):
        if not spec:
            continue
        keys, until = spec
        x = -1 if s == "n" else 1
        f = flip if s == "p" else (lambda v: v)
        shooting = until >= Rl
        end = rot(inv(axis(Y, turn[Rl : Rl + 1])), m.ball[Rl][None])[0]
        if shooting:
            pl, fr, pm = AFTER[ends](end, x, Rl, N, E)
        else:
            pl, fr, pm = FREE[off](x, until, Rl, N, E)
        m.carry(s, [(k[0], f(k[1][0]), f(k[1][1]), f(k[2])) for k in keys], until, (pl, fr, pm), hold if shooting else 5, axis(Y, turn), own)
    # his eyes come off the rim while he has his back to it
    away = np.abs((turn + np.pi) % (2 * np.pi) - np.pi)
    m.head([(0, (0, 1.6, 2.2)), (Rl, look), (N, (0, 1.3, 2)), (E, (0, 1.0, 3))], smooth(0.9 * np.clip((1.9 - away) / 0.8, 0, 1), 1))
    m.steady()
    return m.done(marks=[0, L, Rl, N, E])


def step(m, s, at, pitch, w, turn, pole):
    """Move.foot with a turning body: the foot points where his hips do."""
    k = curve(w, m.n)[:, 0]
    x = 1 if s == "p" else -1
    fwd = JP[ID["toe" + s]] - JP[ID["foot" + s]]
    yaw0 = np.arctan2(fwd[0], fwd[2])
    pit = curve(pitch, m.n)[:, 0]
    a, b = np.flatnonzero(m.up)[[0, -1]] if m.up.any() else (m.n, m.n)
    near = np.clip(np.maximum(a + 2 - np.arange(m.n), np.arange(m.n) - b + 2) / 2, 0, 1)
    at = at.copy()
    at[:, 1] = np.maximum(at[:, 1], (0.0418 + 0.088 * np.sin(np.clip(pit, 0, 1.2))) * near + (1 - near) * -1 * (near == 0) + (near > 0) * (1 - near) * 0.03)
    want = mul(axis(Y, turn + x * 0.1), mul(axis(X, pit), axis(Y, np.full(m.n, -yaw0))))
    f = ID["foot" + s]
    full = limb(m.q, m.h, (ID["thigh" + s], ID["shin" + s], f), at, pole)
    g, _ = fk(full, m.h)
    full[:, f] = mul(inv(g[:, ID["shin" + s]]), want)
    full[:, ID["toe" + s]] = [0, 0, 0, 1]
    for b in ("thigh", "shin", "foot", "toe"):
        i = ID[b + s]
        m.q[:, i] = slerp(m.q[:, i], full[:, i], k)


# ── what an arm does once the ball is gone: places, fingers, palm
def rest(x):
    return (x * 0.158, 0.545, 0.10), (-x * 0.1, -0.72, 0.68), (-x * 0.95, -0.12, 0.0)


def _end(x, N, E):
    a, b, c = rest(x)
    return [(min(N + 5, E), a)], [(N - 1, b)], [(N - 1, c)]


def after_snap(e, x, R, N, E):
    """Down through the rim, wrist over."""
    a, b, c = _end(x, N, E)
    return [(0, (e[0], e[1] - 0.02, e[2] - 0.015)), (R + 3, (e[0] * 0.8, 1.0, 0.27)), (R + 7, (e[0] + x * 0.03, 0.88, 0.25)), (N - 1, (x * 0.17, 0.70, 0.16)), *a], [(0, (0, -0.35, 0.93)), (R + 5, (0, -0.75, 0.66)), *b], [(0, (0, -0.93, -0.35)), (R + 5, (0, -0.66, -0.75)), *c]


def after_up(e, x, R, N, E):
    """Hand left up where he let it go."""
    a, b, c = _end(x, N, E)
    return [(0, (e[0], e[1] - 0.04, e[2] - 0.02)), (R + 5, (e[0], e[1] - 0.06, e[2] - 0.01)), (N - 1, (x * 0.16, 0.74, 0.17)), *a], [(0, (0, 0.55, 0.83)), (R + 5, (0, -0.1, 1)), *b], [(0, (0, -0.83, 0.55)), (R + 5, (0, -1, -0.1)), *c]


def after_roll(e, x, R, N, E):
    """Palm up, fingers curling back at him."""
    a, b, c = _end(x, N, E)
    return [(0, (e[0], e[1] - 0.05, e[2] - 0.04)), (R + 5, (e[0], e[1] - 0.05, e[2] - 0.05)), (N - 1, (x * 0.16, 0.74, 0.17)), *a], [(0, (0, 0.75, 0.66)), (R + 4, (0, 0.98, -0.2)), *b], [(0, (0, 0.66, -0.75)), (R + 4, (0, -0.2, -0.98)), *c]


def after_back(e, x, R, N, E):
    """Behind his head and out to the sides: he had his back to the rim."""
    a, b, c = _end(x, N, E)
    return [(0, (e[0] + x * 0.03, e[1] - 0.02, e[2] + 0.02)), (R + 4, (x * 0.14, 1.1, -0.1)), (R + 8, (x * 0.27, 0.92, 0.0)), (N - 1, (x * 0.24, 0.70, 0.12)), *a], [(0, (0, 0.6, -0.8)), (R + 4, (x * 0.2, 0.9, -0.3)), (R + 8, (x * 0.8, 0.2, 0.5)), *b], [(0, (0, -0.8, -0.6)), (R + 4, (-x * 0.4, -0.2, 0.9)), (R + 8, (-x * 0.1, -0.95, 0.2)), *c]


AFTER = {"back": after_back, "snap": after_snap, "up": after_up, "roll": after_roll}


def free_out(x, u, R, N, E):
    """Out to the side for balance."""
    a, b, c = _end(x, N, E)
    return [(0, (x * 0.2, 0.86, 0.2)), (u + 4, (x * 0.27, 0.92, 0.14)), (R, (x * 0.29, 0.78, 0.06)), (N - 1, (x * 0.2, 0.68, 0.12)), *a], [(0, (x * 0.3, 0.55, 0.75)), (R, (x * 0.7, 0.1, 0.7)), *b], [(0, (-x * 0.3, -0.7, 0.6)), (R, (-x * 0.1, -1, 0.1)), *c]


def free_shield(x, u, R, N, E):
    """Forearm up between the ball and his man."""
    a, b, c = _end(x, N, E)
    return [(0, (x * 0.13, 0.86, 0.23)), (R, (x * 0.15, 0.88, 0.22)), (N - 1, (x * 0.18, 0.68, 0.15)), *a], [(0, (-x * 0.35, 0.75, 0.5)), *b], [(0, (-x * 0.5, -0.3, 0.8)), *c]


def free_down(x, u, R, N, E):
    """Thrown down past his hip as the other one goes up."""
    a, b, c = _end(x, N, E)
    return [(0, (x * 0.19, 0.66, 0.16)), (R, (x * 0.2, 0.55, -0.03)), (N - 1, (x * 0.2, 0.62, 0.08)), *a], [(0, (0, -0.5, 0.85)), (R, (x * 0.2, -0.95, 0.1)), *b], [(0, (-x, -0.2, 0.1)), (R, (-x * 0.7, 0, -0.7)), *c]


def free_wing(x, u, R, N, E):
    """Straight out and back, chest open."""
    a, b, c = _end(x, N, E)
    return [(0, (x * 0.24, 0.8, 0.12)), (R - 1, (x * 0.35, 0.86, -0.08)), (R + 5, (x * 0.31, 0.78, 0.0)), (N - 1, (x * 0.21, 0.66, 0.1)), *a], [(0, (x * 0.7, 0.2, 0.5)), (R, (x * 0.95, 0.1, -0.2)), *b], [(0, (0, -0.9, 0.3)), (R, (0, -1, 0.1)), *c]


FREE = {"out": free_out, "shield": free_shield, "down": free_down, "wing": free_wing}

HIPR, OUTR, UPR, FARR = (-0.8, -0.4, -0.5), (-0.9, -0.4, -0.2), (-0.85, 0.1, 0.5), (-0.7, 0.2, 0.3)


def dunks(C):
    o = {}
    F = lambda **k: finish(C, None, **k)
    # one hand off one foot: up from the hip, cocked by his ear, through
    o["d_one"] = F(L=10, Rl=18, N=29, E=40, lead="n",
        ball=[(0, (-0.08, 0.54, 0.19)), (4, (-0.07, 0.60, 0.18)), (10, (-0.13, 0.80, 0.14)), (14, (-0.18, 1.05, -0.04)), (16, (-0.14, 1.15, 0.05)), (18, (-0.07, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, COCK, UPR), (18, SLAM, FARR)], 18), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 9),
        legs=[(14, "knee"), (18, "knee"), (23, "trail")], spine=[(0, 0.05, 0, 0), (10, 0, 0, 0), (14, -0.22, 0, 0), (18, 0.14, 0, 0), (21, 0.2, 0, 0)], chest=[(0, 0, 0, 0), (10, 0, -0.1, 0), (14, -0.12, -0.42, 0), (18, 0.12, 0.3, 0)], land="stag")
    # both hands, off both feet: all shoulders
    o["d_two"] = F(L=10, Rl=18, N=29, E=40, two=True,
        ball=[(0, (0, 0.52, 0.2)), (4, (0, 0.48, 0.18)), (10, (0, 0.82, 0.18)), (14, (0, 1.10, -0.04)), (16, (0, 1.165, 0.06)), (18, (0, 1.12, 0.215))],
        right=([(0, BOTH, (-0.8, -0.5, -0.4)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, BOTHBACK, (-0.75, 0, 0.65)), (18, BOTHSLAM, (-0.8, 0, 0.3))], 18),
        left=([(0, BOTH, (-0.8, -0.5, -0.4)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, BOTHBACK, (-0.75, 0, 0.65)), (18, BOTHSLAM, (-0.8, 0, 0.3))], 18),
        legs=[(14, "tuck"), (18, "bent"), (23, "long")], spine=[(0, 0.2, 0, 0), (10, 0, 0, 0), (14, -0.28, 0, 0), (18, 0.18, 0, 0), (21, 0.28, 0, 0)], chest=[(0, 0.05, 0, 0), (14, -0.15, 0, 0), (18, 0.12, 0, 0)], land="wide", low=0.455)
    # tomahawk: way back behind his head, whole body a bow, then down like an axe
    o["d_toma"] = F(L=10, Rl=19, N=30, E=41, lead="n",
        ball=[(0, (-0.08, 0.58, 0.19)), (6, (-0.09, 0.70, 0.18)), (10, (-0.13, 0.95, 0.13)), (13, (-0.17, 1.10, -0.06)), (15, (-0.16, 1.02, -0.2)), (17, (-0.12, 1.14, -0.05)), (19, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (13, COCK, (-0.7, 0.4, 0.6)), (15, ((0, 0.25, -0.97), (0, 0.1, -1)), (-0.45, 0.75, 0.5)), (17, ((0, 0.1, -1), (0, 1, 0.1)), (-0.5, 0.6, 0.6)), (19, SLAM, (-0.7, 0.2, 0.3))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 10),
        legs=[(13, "high"), (16, "bent"), (20, "trail"), (24, "swing")], off="wing", spine=[(0, 0.05, 0, 0), (10, -0.05, 0, 0), (15, -0.4, 0, 0), (19, 0.24, 0, 0), (22, 0.34, 0, 0)], chest=[(0, 0, 0, 0), (15, -0.26, -0.3, 0), (19, 0.2, 0.22, 0)], hips=[(0, 0, 0, 0), (10, 0, 0, 0), (15, 0.14, -0.15, 0), (19, -0.12, 0, 0), (30, 0, 0, 0), (41, 0, 0, 0)], land="soft", low=0.45)
    # windmill: one whole circle, down past his hip and round over the top
    o["d_wind"] = F(L=10, Rl=20, N=31, E=42, lead="n",
        ball=[(0, (-0.07, 0.62, 0.19)), (5, (-0.08, 0.78, 0.22)), (8, (-0.13, 0.66, 0.24)), (10, (-0.19, 0.52, 0.13)), (12, (-0.23, 0.50, -0.05)), (14, (-0.25, 0.68, -0.2)), (16, (-0.23, 0.95, -0.21)), (18, (-0.16, 1.15, -0.06)), (20, (-0.06, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (5, SIDE, OUTR), (8, ((-0.35, 0.75, -0.55), (0, -0.35, 0.95)), OUTR), (10, ((-0.2, 0.35, 0.9), (-0.1, -0.95, 0.3)), (-0.9, 0, -0.4)), (12, ((-0.1, 0.0, 1), (-0.15, -1, -0.1)), (-0.9, 0.1, -0.3)), (14, ((0, -0.75, 0.65), (-0.15, -0.6, -0.8)), (-0.9, 0.3, 0)), (16, ((0, -0.95, -0.3), (-0.1, 0.3, -0.95)), (-0.8, 0.4, 0.4)), (18, ((0, -0.3, -0.95), (0, 0.95, -0.3)), UPR), (20, SLAM, FARR)], 20),
        left=([(0, SIDE, (-0.8, -0.5, -0.3))], 7), legs=[(13, "high"), (17, "knee"), (20, "glide"), (25, "long")], off="wing",
        spine=[(0, 0.08, 0, 0), (10, 0.04, 0, 0), (14, -0.1, -0.1, 0.12), (17, -0.24, 0, 0.05), (20, 0.16, 0, 0), (23, 0.26, 0, 0)], chest=[(0, 0, 0, 0), (10, 0.05, -0.2, 0), (14, -0.05, -0.55, 0.12), (17, -0.14, -0.3, 0), (20, 0.14, 0.3, 0)], land="stag")
    # reverse: round in the air, both hands over his head with his back to it
    o["d_rev"] = F(L=10, Rl=19, N=31, E=43, two=True,
        ball=[(0, (0.02, 0.55, 0.2)), (5, (0.02, 0.52, 0.18)), (10, (0.06, 0.84, 0.2)), (13, (0.13, 1.04, 0.13)), (16, (0.06, 1.17, 0.06)), (19, (0, 1.13, 0.2))],
        right=([(0, BOTH, (-0.8, -0.5, -0.4)), (10, ((-0.8, -0.4, 0.1), (0.3, 0.8, 0.4)), (-0.8, -0.5, 0.3)), (13, ((-0.2, -0.3, 0.93), (0.5, 0.8, 0.1)), (-0.2, 0.2, 0.9)), (16, ((0.8, 0.0, 0.5), (0, 0.98, 0.1)), (0.9, 0.2, -0.3)), (19, ((0.8, 0.45, -0.3), (-0.1, 0.55, 0.8)), (0.9, 0.2, -0.4))], 19),
        left=([(0, BOTH, (-0.8, -0.5, -0.4)), (10, ((-0.8, -0.4, -0.4), (0.3, 0.8, 0.4)), (-0.8, -0.5, -0.4)), (13, ((0.2, -0.3, -0.93), (0.0, 0.9, 0.3)), (-0.2, -0.1, -0.9)), (16, ((0.8, 0.0, -0.4), (0, 0.98, 0.1)), (0.9, 0.2, -0.3)), (19, ((0.8, 0.45, -0.3), (-0.1, 0.55, 0.8)), (0.9, 0.2, -0.4))], 19),
        legs=[(14, "bent"), (19, "tuck"), (24, "long")], hips=[(0, 0, 0, 0), (7, 0, 0.1, 0), (12, 0, 1.25, 0), (17, -0.05, 2.75, 0), (20, 0.05, 2.95, 0), (25, 0, 3.0, 0), (31, 0, 2.2, 0), (37, 0, 0.7, 0), (43, 0, 0, 0)], at=[(0, (0, 0, 0)), (10, (0, 0, 0)), (17, (0, 0, 0.05)), (22, (0, 0, 0.05)), (31, (0, 0, 0)), (43, (0, 0, 0))],
        spine=[(0, 0.15, 0, 0), (10, 0.05, 0.1, 0), (16, -0.12, 0.1, 0), (19, -0.3, 0, 0), (23, -0.2, 0, 0)], chest=[(0, 0.05, 0, 0), (12, 0, 0.25, 0), (19, -0.28, 0, 0)], ends="back", look=(0, 1.5, 0.35), land="soft")
    # rock the cradle: scooped across low and round the front, then over
    o["d_cradle"] = F(L=10, Rl=20, N=31, E=42, lead="n",
        ball=[(0, (-0.08, 0.56, 0.19)), (5, (-0.11, 0.78, 0.2)), (9, (-0.14, 0.86, 0.22)), (12, (-0.05, 0.64, 0.24)), (14, (0.10, 0.63, 0.2)), (16, (0.16, 0.86, 0.17)), (18, (0.04, 1.12, 0.12)), (20, (-0.05, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (5, LOAD, OUTR), (9, ((-0.6, 0.6, -0.5), (0.2, -0.3, 0.9)), (-0.9, 0, -0.3)), (12, ((-0.95, 0.2, 0.1), (0.5, -0.8, 0.3)), (-0.9, 0.2, -0.2)), (14, ((-0.4, -0.85, 0.3), (0.95, -0.3, 0.1)), (-0.7, 0.3, 0.6)), (16, ((0.5, -0.85, 0.1), (0.8, 0.5, 0.0)), (-0.5, 0.2, 0.85)), (18, ((0.5, -0.4, -0.75), (0.25, 0.95, -0.2)), (-0.7, 0.3, 0.6)), (20, SLAM, FARR)], 20),
        left=([(0, SIDE, (-0.8, -0.5, -0.3))], 8), legs=[(13, "knee"), (17, "high"), (20, "knee"), (25, "long")], off="wing", spine=[(0, 0.05, 0, 0), (10, 0.02, 0, 0), (14, 0.16, 0.12, -0.08), (17, -0.16, 0.08, -0.08), (20, 0.14, 0, 0), (23, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (10, 0, -0.25, 0), (14, 0.1, 0.35, 0), (17, -0.12, 0.2, 0), (20, 0.12, 0.28, 0)], land="soft")
    # double clutch: shows it, brings it down under a hand, back up and in
    ck = lambda: ([(0, BOTH, (-0.8, -0.5, -0.4)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (12, BOTHUP, (-0.9, -0.3, 0.2)), (15, BOTH, (-0.9, -0.3, -0.3)), (18, BOTHBACK, (-0.8, 0, 0.6)), (20, BOTHSLAM, (-0.8, 0, 0.3))], 20)
    o["d_clutch"] = F(L=10, Rl=20, N=31, E=42, two=True,
        ball=[(0, (0, 0.55, 0.2)), (5, (0, 0.6, 0.19)), (10, (0, 0.98, 0.17)), (12, (0, 1.07, 0.17)), (15, (0, 0.62, 0.22)), (18, (0, 1.12, 0.06)), (20, (0, 1.12, 0.215))],
        right=ck(), left=ck(), legs=[(13, "tuck"), (15, "jack"), (17, "jack"), (20, "bent"), (25, "swing")], spine=[(0, 0.15, 0, 0), (10, -0.05, 0, 0), (12, -0.12, 0, 0), (15, 0.32, 0, 0), (18, -0.14, 0, 0), (20, 0.15, 0, 0), (23, 0.26, 0, 0)], chest=[(0, 0.05, 0, 0), (12, -0.08, 0, 0), (15, 0.16, 0, 0), (18, -0.1, 0, 0), (20, 0.1, 0, 0)], hips=[(0, 0, 0, 0), (12, 0, 0, 0), (15, -0.18, 0, 0), (20, 0, 0, 0), (42, 0, 0, 0)], land="wide")
    # alley-oop: already up there, takes it with both and finishes with one
    o["d_oop"] = F(L=8, Rl=17, N=28, E=39, lead="n",
        ball=[(0, (-0.02, 0.9, 0.2)), (8, (-0.02, 1.12, 0.2)), (10, (-0.03, 1.17, 0.14)), (13, (-0.15, 1.12, -0.05)), (15, (-0.12, 1.16, 0.04)), (17, (-0.05, 1.12, 0.215))],
        right=([(0, BOTHUP, OUTR), (8, ((-0.8, -0.1, -0.55), (0, 1, 0.1)), (-0.9, 0, 0.2)), (13, COCK, UPR), (17, SLAM, FARR)], 17), left=([(0, BOTHUP, OUTR), (8, ((-0.8, -0.1, -0.55), (0, 1, 0.1)), (-0.9, 0, 0.2))], 11),
        legs=[(11, "glide"), (15, "bent"), (18, "trail"), (23, "swing")], spine=[(0, 0, 0, 0), (8, -0.1, 0, 0), (13, -0.28, 0, 0), (17, 0.18, 0, 0), (20, 0.28, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.14, -0.35, 0), (17, 0.14, 0.28, 0)], off="wing", land="soft")
    # putback: never lets it come down
    o["d_put"] = F(L=8, Rl=16, N=26, E=36, two=True,
        ball=[(0, (-0.01, 0.80, 0.17)), (5, (-0.02, 0.84, 0.16)), (8, (-0.05, 0.98, 0.14)), (12, (-0.12, 1.14, 0.02)), (14, (-0.1, 1.17, 0.09)), (16, (-0.05, 1.12, 0.215))],
        right=([(0, BOTHUP, OUTR), (8, LOAD, OUTR), (12, OVER, UPR), (16, SLAM, FARR)], 16), left=([(0, BOTHUP, OUTR)], 9), off="shield",
        legs=[(12, "long"), (16, "split"), (21, "long")], spine=[(0, 0.15, 0, 0), (8, 0.02, 0, 0.05), (12, -0.12, 0, 0.12), (16, 0.1, 0, 0.05), (19, 0.2, 0, 0)], chest=[(0, 0, 0, 0), (12, -0.05, -0.2, 0.1), (16, 0.08, 0.2, 0)], land="wide", low=0.46)
    # baseline: side-on, arm out long and wide, his back holding the man off
    o["d_base"] = F(L=10, Rl=18, N=29, E=40, lead="n",
        ball=[(0, (-0.1, 0.55, 0.18)), (5, (-0.13, 0.62, 0.14)), (10, (-0.22, 0.82, 0.04)), (13, (-0.3, 1.0, 0.0)), (16, (-0.18, 1.17, 0.08)), (18, (-0.05, 1.13, 0.21))],
        right=([(0, SIDE, HIPR), (10, ((-0.7, -0.7, -0.1), (-0.3, 0.6, 0.6)), (-0.6, -0.8, -0.2)), (13, ((-0.75, -0.65, -0.1), (-0.65, 0.75, 0.1)), (-0.4, -0.7, -0.6)), (16, ((-0.75, 0.3, -0.6), (0.1, 0.95, 0.3)), (-0.6, -0.3, -0.7)), (18, ((-0.45, 0.62, -0.64), (0.4, 0.7, 0.6)), (-0.7, 0, -0.6))], 18), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 8), off="shield",
        legs=[(14, "split"), (18, "glide"), (23, "long")], hips=[(0, 0, 0, 0), (7, 0, 0.25, 0), (13, 0, 0.95, -0.08), (18, 0, 0.75, -0.1), (24, 0, 0.35, 0), (29, 0, 0.05, 0), (40, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, -0.05, 0.1, -0.14), (18, 0.06, 0, -0.18), (21, 0.12, 0, -0.08)], chest=[(0, 0, 0, 0), (13, -0.05, 0.1, -0.1), (18, 0, -0.1, -0.12)], land="stag")
    # a big man under it: no run, no show, straight up with both
    st = lambda: ([(0, BOTH, (-0.95, -0.2, -0.2)), (9, BOTHUP, (-0.9, -0.4, 0.2)), (13, BOTHUP, (-0.9, -0.2, 0.4)), (17, BOTHSLAM, (-0.85, -0.1, 0.3))], 17)
    o["d_stand"] = F(L=9, Rl=17, N=26, E=36, two=True,
        ball=[(0, (0, 0.72, 0.17)), (5, (0, 0.70, 0.16)), (9, (0, 0.92, 0.15)), (13, (0, 1.13, 0.1)), (15, (0, 1.17, 0.14)), (17, (0, 1.12, 0.215))],
        right=st(), left=st(), legs=[(13, "long"), (17, "split"), (21, "long")], spine=[(0, 0.18, 0, 0), (9, 0.04, 0, 0), (13, -0.06, 0, 0), (17, 0.12, 0, 0), (20, 0.16, 0, 0)], chest=[(0, 0.05, 0, 0), (13, -0.04, 0, 0), (17, 0.08, 0, 0)], land="wide", low=0.48)
    # roundhouse: a straight arm swung up from way outside
    o["d_round"] = F(L=10, Rl=19, N=30, E=41, two=True,
        ball=[(0, (-0.04, 0.55, 0.2)), (5, (-0.1, 0.5, 0.15)), (10, (-0.24, 0.62, 0.08)), (13, (-0.38, 0.86, 0.0)), (15, (-0.35, 1.04, -0.02)), (17, (-0.2, 1.18, 0.06)), (19, (-0.05, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (10, ((0.1, -0.7, -0.7), (-0.4, -0.8, 0.3)), (-0.3, -0.3, -0.9)), (13, ((0.1, -1, 0), (-0.98, 0.0, 0.1)), (-0.1, -0.7, -0.7)), (15, ((-0.45, -0.85, -0.1), (-0.8, 0.6, 0.0)), (-0.3, -0.6, -0.7)), (17, ((-0.75, 0.1, -0.6), (-0.1, 0.98, 0.2)), (-0.6, -0.2, -0.7)), (19, ((-0.4, 0.62, -0.66), (0.35, 0.75, 0.6)), (-0.8, 0, -0.5))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 6),
        legs=[(14, "frog"), (18, "frog"), (24, "long")], off="down", spine=[(0, 0.2, 0, 0), (10, 0.05, -0.1, 0.1), (14, -0.08, -0.1, 0.2), (19, 0.12, 0.1, -0.05), (22, 0.24, 0.1, 0)], chest=[(0, 0.05, 0, 0), (10, 0, -0.3, 0.05), (14, -0.08, -0.45, 0.1), (19, 0.1, 0.35, 0)], land="wide", low=0.45)
    # the long glide: arm out in front the whole way, legs in full stride
    o["d_glide"] = F(L=10, Rl=20, N=31, E=42, lead="n",
        ball=[(0, (-0.08, 0.56, 0.19)), (5, (-0.1, 0.72, 0.18)), (10, (-0.15, 1.0, 0.12)), (14, (-0.15, 1.17, 0.1)), (18, (-0.1, 1.19, 0.13)), (20, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (5, LOAD, OUTR), (10, COCK, (-0.85, -0.2, 0.4)), (14, ((-0.1, -0.2, -0.97), (0, 0.98, -0.15)), (-0.8, -0.2, 0.4)), (18, ((-0.05, 0.15, -0.99), (0, 0.99, 0.15)), (-0.8, 0, 0.4)), (20, SLAM, FARR)], 20), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 7),
        legs=[(13, "glide"), (19, "glide"), (25, "trail")], off="down", hips=[(0, 0, 0, 0), (10, 0, 0, 0), (15, 0.12, -0.25, 0), (20, 0.1, -0.15, 0), (28, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (10, -0.05, 0, 0), (15, -0.1, 0, 0), (20, 0.1, 0, 0), (23, 0.18, 0, 0)], chest=[(0, 0, 0, 0), (15, -0.08, -0.15, 0.1), (20, 0.08, 0.25, 0)], land="stag")
    return o


def layups(C):
    o = {}
    F = lambda **k: finish(C, None, **{"hold": 3, "ends": "up", "off": "shield", **k})
    guide = lambda: ([(0, SIDE, (-0.8, -0.5, -0.2))], 11)
    # by the book: off the wrong foot, high and soft off the glass
    o["l_over"] = F(L=10, Rl=18, N=29, E=40, lead="n",
        ball=[(0, (-0.075, 0.55, 0.19)), (4, (-0.05, 0.60, 0.185)), (10, (-0.08, 0.80, 0.18)), (14, (-0.105, 1.0, 0.15)), (18, (-0.105, 1.165, 0.19))],
        right=([(0, SIDE, HIPR), (10, LOAD, (-0.6, -0.8, 0.2)), (14, WAITER, (-0.5, -0.5, 0.7)), (18, PUSH, (-0.35, -0.4, 0.8))], 18), left=guide(),
        legs=[(13, "knee"), (18, "knee"), (24, "long")], spine=[(0, 0.05, 0, 0), (18, -0.08, 0, -0.1)], chest=[(0, 0, 0, 0), (10, 0, 0, 0), (18, 0, 0.28, -0.1)], land="stag")
    # scoop: low and long under a hand, palm up
    o["l_scoop"] = F(L=10, Rl=18, N=29, E=40, lead="n", ends="roll",
        ball=[(0, (-0.08, 0.52, 0.18)), (5, (-0.1, 0.50, 0.17)), (10, (-0.13, 0.60, 0.22)), (14, (-0.12, 0.76, 0.32)), (18, (-0.07, 1.04, 0.32))],
        right=([(0, SIDE, HIPR), (5, ((-0.7, -0.6, -0.4), (0, -0.1, 1)), HIPR), (10, TRAY, (-0.5, -0.6, -0.6)), (14, TRAY, (-0.4, -0.9, -0.2)), (18, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.4, -0.9, 0))], 18), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 8), off="out",
        legs=[(13, "glide"), (18, "knee"), (24, "long")], spine=[(0, 0.12, 0, 0), (10, 0.18, 0, 0), (14, 0.2, 0, -0.05), (18, 0.0, 0, -0.12)], chest=[(0, 0.05, 0, 0), (14, 0.08, 0.2, 0), (18, 0, 0.35, -0.08)], land="stag")
    # finger roll: as tall as he gets, off the ends of his fingers
    o["l_roll"] = F(L=10, Rl=19, N=30, E=41, lead="n", ends="roll",
        ball=[(0, (-0.08, 0.56, 0.19)), (5, (-0.11, 0.7, 0.18)), (10, (-0.17, 0.9, 0.14)), (14, (-0.15, 1.08, 0.18)), (19, (-0.08, 1.185, 0.23))],
        right=([(0, SIDE, HIPR), (5, LOAD, (-0.7, -0.7, 0)), (10, ((-0.2, -0.97, -0.1), (-0.5, 0.2, 0.8)), (-0.6, -0.8, 0.1)), (14, TRAY, (-0.5, -0.8, 0.3)), (19, ((0, -0.9, -0.42), (0, 0.5, 0.87)), (-0.35, -0.8, 0.4))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 7), off="wing",
        legs=[(13, "high"), (18, "high"), (24, "long")], spine=[(0, 0.05, 0, 0), (10, -0.02, 0, 0), (19, -0.16, 0, -0.1)], chest=[(0, 0, 0, 0), (12, 0, -0.1, 0), (19, -0.1, 0.35, -0.1)], land="soft")
    # reverse: under it and out the other side, over his shoulder without a look
    o["l_rev"] = F(L=10, Rl=19, N=31, E=43, lead="n", ends="back",
        ball=[(0, (-0.06, 0.55, 0.19)), (5, (-0.04, 0.62, 0.18)), (10, (0.05, 0.80, 0.18)), (14, (0.13, 0.98, 0.14)), (19, (0.07, 1.15, 0.2))],
        right=([(0, SIDE, HIPR), (5, LOAD, OUTR), (10, ((-0.6, -0.7, 0.35), (0.6, 0.6, 0.5)), (-0.4, -0.7, 0.6)), (14, ((-0.2, -0.95, 0.2), (0.6, 0.55, 0.3)), (0.2, -0.6, 0.75)), (19, ((-0.1, -0.95, 0.1), (-0.1, 0.5, 0.86)), (0.6, -0.5, 0.4))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.2)), (10, ((-0.7, -0.5, -0.4), (0, 0.5, 0.7)), (-0.8, -0.5, -0.3))], 11), off="shield",
        legs=[(13, "knee"), (18, "bent"), (25, "long")], hips=[(0, 0, 0, 0), (6, 0, 0.15, 0), (11, 0, 0.95, 0), (16, 0, 2.0, 0), (20, 0, 2.35, 0), (25, 0, 2.3, 0), (31, 0, 1.6, 0), (37, 0, 0.5, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, 0, 0.15, 0), (19, -0.24, 0.1, 0), (23, -0.12, 0, 0)], chest=[(0, 0, 0, 0), (12, 0, 0.2, 0), (19, -0.26, 0.15, 0)], look=(0.02, 1.5, 0.4), land="soft")
    # Euro step: one way with the ball ripped over, back the other, finished with the far hand
    o["l_euro"] = F(L=16, Rl=24, N=35, E=46, lead="p",
        ball=[(0, (-0.1, 0.58, 0.18)), (4, (-0.2, 0.68, 0.14)), (7, (-0.17, 0.88, 0.2)), (9, (-0.05, 0.93, 0.25)), (11, (0.08, 0.90, 0.23)), (14, (0.18, 0.76, 0.16)), (16, (0.18, 0.82, 0.17)), (20, (0.17, 1.0, 0.2)), (24, (0.1, 1.15, 0.22))],
        left=([(0, SIDE, (-0.8, -0.5, -0.2)), (7, ((-0.6, -0.5, -0.6), (0.5, 0.6, 0.5)), (-0.8, -0.4, 0.1)), (14, LOAD, OUTR), (20, WAITER, (-0.5, -0.6, 0.6)), (24, PUSH, (-0.4, -0.5, 0.75))], 24), right=([(0, SIDE, HIPR), (7, LOAD, OUTR), (14, ((-0.7, -0.4, -0.5), (0.5, 0.4, 0.7)), (-0.8, -0.4, -0.2))], 16), off="shield",
        legs=[(19, "split"), (24, "knee"), (30, "long")], at=[(0, (0, 0, 0)), (5, (-0.07, 0, 0)), (9, (-0.05, 0, 0)), (14, (0.07, 0, 0)), (20, (0.03, 0, 0)), (35, (0, 0, 0)), (46, (0, 0, 0))],
        hips=[(0, 0, 0, 0), (5, 0.05, -0.25, 0.14), (10, 0.05, 0.1, 0), (15, 0.02, 0.3, -0.16), (22, 0, 0.1, -0.08), (35, 0, 0, 0), (46, 0, 0, 0)], spine=[(0, 0.1, 0, 0), (6, 0.12, -0.15, 0.1), (14, 0.08, 0.2, -0.12), (24, -0.06, 0, 0.08)], chest=[(0, 0, 0, 0), (6, 0.05, -0.25, 0.05), (14, 0, 0.3, -0.05), (24, 0, -0.25, 0.08)], land="stag")
    # hop step: gathers off one, lands on two between them, up strong
    o["l_hop"] = F(L=14, Rl=22, N=33, E=44, two=True,
        ball=[(0, (-0.13, 0.62, 0.18)), (4, (-0.12, 0.98, 0.17)), (7, (0.06, 1.0, 0.18)), (10, (0.05, 0.62, 0.19)), (14, (-0.03, 0.86, 0.17)), (18, (-0.09, 1.05, 0.14)), (22, (-0.1, 1.16, 0.19))],
        right=([(0, SIDE, HIPR), (4, BOTHUP, OUTR), (10, BOTH, OUTR), (14, LOAD, (-0.7, -0.7, 0.2)), (18, WAITER, (-0.5, -0.5, 0.7)), (22, PUSH, (-0.35, -0.4, 0.8))], 22), left=([(0, SIDE, (-0.8, -0.5, -0.2)), (4, BOTHUP, OUTR), (10, BOTH, OUTR), (14, BOTHUP, OUTR)], 17),
        legs=[(18, "bent"), (22, "long"), (27, "long")], hips=[(0, 0, 0.25, 0), (5, 0, 0.3, -0.1), (10, 0.1, -0.15, 0.04), (14, 0, 0, 0), (44, 0, 0, 0)], at=[(0, (-0.05, 0.05, 0)), (4, (-0.02, 0.07, 0)), (8, (0, 0, 0)), (44, (0, 0, 0))], spine=[(0, 0.05, 0, 0), (4, -0.05, 0, 0), (10, 0.3, 0, 0), (14, 0.05, 0, 0), (22, -0.08, 0, -0.08)], chest=[(0, 0, 0, 0), (10, 0.08, 0, 0), (22, 0, 0.25, -0.1)], land="wide")
    # out of a spin: his back to his man, ball tight, round and up
    o["l_spin"] = F(L=14, Rl=22, N=33, E=44, lead="p",
        ball=[(0, (-0.08, 0.6, 0.17)), (4, (-0.06, 0.64, 0.17)), (9, (0.03, 0.68, 0.17)), (14, (0.09, 0.84, 0.18)), (18, (0.13, 1.02, 0.17)), (22, (0.1, 1.16, 0.2))],
        left=([(0, SIDE, (-0.8, -0.5, -0.2)), (4, BOTH, OUTR), (9, BOTH, OUTR), (14, LOAD, OUTR), (18, WAITER, (-0.5, -0.6, 0.6)), (22, PUSH, (-0.4, -0.5, 0.75))], 22),
        right=([(0, SIDE, HIPR), (4, BOTH, OUTR), (9, BOTH, OUTR)], 14), off="shield", own=True,
        legs=[(17, "knee"), (22, "knee"), (28, "long")], hips=[(0, 0.05, -6.283, 0), (3, 0.1, -5.3, 0), (8, 0.1, -2.5, 0.05), (12, 0.05, -0.5, 0.08), (15, 0, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.12, 0, 0), (8, 0.16, 0.15, 0), (14, 0.06, 0, 0), (22, -0.08, 0, 0.1)], chest=[(0, 0, 0, 0), (6, 0, 0.3, 0), (14, 0, 0, 0), (22, 0, -0.28, 0.1)], land="stag")
    # floater: pulls up short and pushes it up over everybody
    o["l_float"] = F(L=10, Rl=18, N=29, E=40, lead="n", hold=4,
        ball=[(0, (-0.07, 0.58, 0.19)), (5, (-0.07, 0.66, 0.18)), (10, (-0.09, 0.86, 0.17)), (14, (-0.09, 1.0, 0.11)), (18, (-0.08, 1.185, 0.12))],
        right=([(0, SIDE, HIPR), (10, LOAD, (-0.6, -0.8, 0.2)), (14, WAITER, (-0.35, -0.4, 0.85)), (18, ((0, -0.85, -0.5), (0, 0.6, -0.8)), (-0.25, -0.3, 0.9))], 18), left=([(0, SIDE, (-0.8, -0.5, -0.2)), (10, ((-0.9, -0.2, 0), (0, 0.8, 0.5)), (-0.9, -0.4, 0.1))], 14),
        legs=[(13, "knee"), (17, "swing"), (20, "long"), (25, "long")], spine=[(0, 0.05, 0, 0), (10, -0.05, 0, 0), (18, -0.14, 0, 0), (23, -0.05, 0, 0)], chest=[(0, 0, 0, 0), (18, -0.08, 0.12, 0)], look=(0, 1.6, 1.4), land="soft")
    # up and under: shown high, then down and through on the other side
    ub = lambda: [(0, BOTH, (-0.8, -0.5, -0.4)), (6, BOTHUP, OUTR), (12, BOTHUP, OUTR)]
    o["l_under"] = F(L=10, Rl=20, N=31, E=42, lead="n", ends="roll",
        ball=[(0, (-0.06, 0.56, 0.19)), (6, (-0.08, 0.86, 0.17)), (10, (-0.12, 1.05, 0.14)), (12, (-0.12, 1.06, 0.15)), (15, (0.06, 0.68, 0.25)), (17, (0.13, 0.74, 0.32)), (20, (0.12, 1.0, 0.33))],
        right=([*ub(), (15, ((-0.75, -0.6, -0.2), (0.4, 0.0, 0.9)), (-0.8, -0.5, 0.2)), (17, ((-0.25, -0.95, -0.1), (0.35, 0.1, 0.93)), (-0.6, -0.7, 0.3)), (20, ((0, -0.95, -0.3), (0.1, 0.35, 0.93)), (-0.4, -0.9, 0.2))], 20), left=([*ub(), (15, BOTH, (-0.8, -0.5, -0.3))], 16), off="out",
        legs=[(13, "knee"), (16, "jack"), (20, "split"), (25, "long")], hips=[(0, 0, 0, 0), (12, 0, -0.1, 0), (16, 0, 0.3, -0.2), (20, 0, 0.35, -0.2), (28, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, -0.12, 0, 0.05), (16, 0.24, 0.1, -0.16), (20, 0.05, 0.1, -0.16)], chest=[(0, 0, 0, 0), (12, -0.05, 0, 0), (16, 0.1, 0.2, -0.05), (20, 0, 0.25, -0.08)], land="wide")
    # power: both feet, both hands, through a shoulder
    pw = lambda: [(0, BOTH, (-0.9, -0.3, -0.3)), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, ((-0.8, -0.5, -0.4), (0, 0.9, -0.2)), (-0.8, -0.4, 0.5))]
    o["l_power"] = F(L=10, Rl=18, N=28, E=39, two=True,
        ball=[(0, (-0.02, 0.62, 0.18)), (5, (-0.03, 0.58, 0.17)), (10, (-0.06, 0.88, 0.16)), (14, (-0.1, 1.05, 0.13)), (18, (-0.1, 1.165, 0.19))],
        right=([*pw(), (18, PUSH, (-0.4, -0.4, 0.8))], 18), left=(pw(), 15),
        legs=[(14, "frog"), (18, "bent"), (23, "long")], hips=[(0, 0.05, 0.3, 0), (8, 0.08, 0.35, 0), (14, 0, 0.3, 0.0), (22, 0, 0.15, 0), (28, 0, 0, 0), (39, 0, 0, 0)], spine=[(0, 0.24, 0, 0), (5, 0.28, 0, 0), (10, 0.05, 0, -0.05), (18, -0.06, 0, -0.1)], chest=[(0, 0.06, 0, 0), (18, 0, 0.1, -0.08)], land="wide", low=0.455)
    # same foot, same hand: up before anybody can time it
    o["l_quick"] = F(L=10, Rl=17, N=27, E=37, lead="p", ends="up",
        ball=[(0, (-0.1, 0.56, 0.18)), (5, (-0.13, 0.66, 0.17)), (10, (-0.18, 0.88, 0.17)), (13, (-0.18, 1.02, 0.2)), (17, (-0.12, 1.12, 0.27))],
        right=([(0, SIDE, HIPR), (10, ((-0.5, -0.85, -0.2), (0, 0.4, 0.9)), (-0.6, -0.8, 0)), (13, ((-0.3, -0.8, -0.5), (0, 0.8, 0.5)), (-0.5, -0.8, 0.3)), (17, ((-0.1, -0.5, -0.86), (0, 0.9, 0.3)), (-0.5, -0.7, 0.4))], 17), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 6), off="down",
        legs=[(13, "glide"), (17, "knee"), (22, "long")], hips=[(0, 0, 0, 0), (10, 0.05, 0.25, 0), (17, 0.02, 0.5, -0.05), (27, 0, 0, 0), (37, 0, 0, 0)], spine=[(0, 0.08, 0, 0), (10, 0.06, 0, 0), (17, 0.0, 0.1, -0.1)], chest=[(0, 0, 0, 0), (17, 0, 0.2, -0.08)], land="stag")
    # high off the glass, leaning away from the shot blocker
    o["l_high"] = F(L=10, Rl=19, N=30, E=41, lead="n",
        ball=[(0, (-0.09, 0.56, 0.18)), (5, (-0.13, 0.66, 0.15)), (10, (-0.22, 0.86, 0.12)), (14, (-0.28, 1.0, 0.1)), (19, (-0.24, 1.16, 0.12))],
        right=([(0, SIDE, HIPR), (10, ((-0.4, -0.9, -0.1), (-0.5, 0.4, 0.6)), (-0.5, -0.9, 0)), (14, ((-0.2, -0.95, -0.2), (-0.7, 0.5, -0.3)), (-0.3, -0.9, 0.3)), (19, ((-0.1, -0.8, -0.55), (-0.1, 0.8, -0.5)), (-0.3, -0.6, 0.7))], 19), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 8), off="shield",
        legs=[(13, "knee"), (18, "split"), (24, "long")], hips=[(0, 0, 0, 0), (10, 0, 0.1, 0), (16, 0, 0.25, 0.14), (22, 0, 0.1, 0.1), (30, 0, 0, 0), (41, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, -0.04, 0, 0.14), (19, -0.1, 0, 0.16)], chest=[(0, 0, 0, 0), (14, 0, 0, 0.1), (19, 0, 0.15, 0.1)], land="wide")
    # changes hands in the air: right side, across, left side
    o["l_switch"] = F(L=10, Rl=20, N=31, E=42, lead="n", ends="roll",
        ball=[(0, (-0.08, 0.56, 0.19)), (5, (-0.12, 0.78, 0.17)), (10, (-0.19, 0.98, 0.17)), (12, (-0.16, 1.02, 0.2)), (15, (0.04, 0.8, 0.24)), (17, (0.16, 0.78, 0.24)), (20, (0.12, 1.04, 0.3))],
        right=([(0, SIDE, HIPR), (5, LOAD, OUTR), (10, WAITER, (-0.6, -0.6, 0.5)), (12, ((-0.5, -0.4, -0.75), (0, 0.8, 0.4)), OUTR), (15, ((-0.9, 0.2, -0.3), (0.3, 0.1, 0.95)), OUTR)], 15), left=([(0, SIDE, (-0.8, -0.5, -0.2)), (5, SIDE, (-0.8, -0.5, -0.2)), (12, ((-0.8, -0.6, 0), (0, 0.4, 0.9)), OUTR), (15, ((-0.5, -0.85, 0), (0, 0.1, 1)), OUTR), (17, TRAY, (-0.6, -0.8, 0)), (20, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.4, -0.9, 0.1))], 20), off="out",
        legs=[(13, "high"), (16, "bent"), (20, "trail"), (25, "long")], hips=[(0, 0, 0, 0), (12, 0, -0.2, 0.05), (17, 0, 0.1, -0.12), (20, 0, 0, -0.12), (28, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, -0.12, -0.1, 0.06), (16, 0.12, 0.1, -0.1), (20, 0, 0, -0.1)], chest=[(0, 0, 0, 0), (12, -0.06, -0.15, 0), (16, 0.08, 0.15, 0), (20, 0, -0.25, -0.05)], land="soft")
    return o


def make(C):
    return {**dunks(C), **layups(C)}
