"""Basketball moves 2, the drawing kit: passes and catches, defense and boards, off the ball, celebrations, before the game
(docs/arcade-moves-catalog.md). Whole-body poses on a clock, for the arcade man: big head, hands and shoes, short thick limbs.

A pose is a dict; what it leaves out isn't keyed at that frame, and flows from the pose before to the one after.
  B  hips: (height, forward, bows, turns left, tips right, across)     s, c  spine and chest: (bows, turns left, tips right)
  R, L  an arm: (place, fingers, palm, elbow towards), drawn as a right arm; the left is turned over by itself. A = both the same.
  e  what he looks at
Feet have keys of their own: (frame, out to his side, ankle height, forward, toes down). Places are in heights (+x his left, +y up,
+z ahead), against a man standing straight; arms ride on his chest. 30 frames a second.
He breathes and shifts through every hold, so nothing is ever frozen, and a planted foot stays where it is."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "../anim"), os.path.join(HERE, "..")]
import numpy as np
import acts, arcade, rim
from arcade import BALL, Arc, flip, ring, spin
from bodymath import *
from hoops import ALONG, PALM, curve, frame, quat
from rim import BOTH, BOTHUP, X, Y, Z, turns

rim.BALL = acts.BALL = BALL


class Man(Arc):
    """An arm whose wrist only goes as far as a real one: sideways about 20 degrees, up or down about 60. A hand asked for further round
    than that turns until it can be: about its own palm, or, with a ball in it, round the ball."""

    SIDE, BEND, PALM = np.radians(20), np.radians(58), 0.05

    def arm(self, s, at, turn, pole):
        n = self.n
        at = np.array(np.broadcast_to(at, (n, 3)), float)
        turn = np.array(np.broadcast_to(turn, (n, 4)), float)
        super().arm(s, at, turn, pole)
        for _ in range(6):
            _, P = fk(self.q, self.h)
            fore = norm(P[:, ID["hand" + s]] - P[:, ID["fore" + s]])
            f, p = rot(turn, np.array([1.0, 0, 0])), rot(turn, np.array([0, 1.0, 0]))
            f0, p0 = f.copy(), p.copy()
            a = np.cross(p, f)
            # sideways: about the palm
            x = np.arctan2((fore * a).sum(1), (fore * f).sum(1))
            # (Bent right up, sideways means nothing: there is no line left to be off.)
            x = x * np.clip(np.hypot((fore * a).sum(1), (fore * f).sum(1)) / 0.3, 0, 1)
            d = smooth(x - np.clip(x, -self.SIDE, self.SIDE), 0.8)
            f = norm(f * np.cos(d)[:, None] + a * np.sin(d)[:, None])
            a = np.cross(p, f)
            # up or down: about the line across it
            y = np.arctan2((fore * p).sum(1), (fore * f).sum(1))
            e = smooth(y - np.clip(y, -self.BEND, self.BEND), 0.8)
            f, p = norm(f * np.cos(e)[:, None] + p * np.sin(e)[:, None]), norm(p * np.cos(e)[:, None] - f * np.sin(e)[:, None])
            if max(np.abs(d).max(), np.abs(e).max()) < 0.02:
                break
            q = quat(frame(f, p))
            turn = same_side(q[:, None])[:, 0]
            on = self.grip[:, 0 if s == "p" else 1][:, None]
            at = at + (f0 - f) * self.PALM + (p0 - p) * (BALL + 0.012) * on
            super().arm(s, at, turn, pole)
        return self


# (Slides and strides are drawn in arcade.py; made from here, they get the same wrists.)
arcade.Arc = Man
FL = 0.0418
ARMS = ("clav", "arm", "fore", "twist", "hand")


def arm(x, y, z, f=(0, 0.4, 0.9), p=(0.6, 0, 0.7), e=(-0.75, -0.65, -0.2)):
    return ((x, y, z), f, p, e)


def at(a, dx=0.0, dy=0.0, dz=0.0):
    """The same arm, moved."""
    return ((a[0][0] + dx, a[0][1] + dy, a[0][2] + dz), *a[1:])


# ── how arms can be ─────────────────────────────────────────────────────────
READY = arm(-0.25, 0.62, 0.22)
# (An arm with nothing to do: a little out for balance, elbow bent, hand below his ribs. Never flung out level.)
OUT = arm(-0.265, 0.655, 0.11, (-0.25, -0.1, 0.95), (0.45, -0.85, 0.2), (-0.75, -0.3, -0.7))
LOOSE = arm(-0.285, 0.515, 0.06, (-0.1, -0.93, 0.3), (0.95, 0.0, 0.1), (-0.75, 0.1, -0.65))
HIPS = arm(-0.185, 0.575, 0.045, (0.6, -0.5, 0.6), (0.7, 0.3, -0.6), (-1.0, 0.0, -0.35))
KNEES = arm(-0.19, 0.58, 0.35, (0.2, -0.75, 0.6), (0.2, -0.6, -0.8), (-0.95, -0.1, -0.2))
POCKET = arm(-0.15, 0.68, 0.25, (0.15, 0.75, 0.62), (0.75, 0.1, 0.6), (-0.85, -0.5, -0.2))
MITT = arm(-0.24, 0.73, 0.31, (0.0, 0.75, 0.6), (0.2, -0.5, 0.85), (-0.8, -0.5, -0.1))
UP = arm(-0.23, 1.12, 0.06, (-0.05, 1.0, 0.05), (0.2, 0.0, 0.95), (-0.85, -0.3, 0.0))
STAR = arm(-0.34, 1.06, 0.02, (-0.7, 0.7, 0.05), (0, 0, 1), (-0.5, -0.5, -0.5))
WING = arm(-0.385, 0.84, 0.05, (-0.98, 0.05, 0.1), (0, -1, 0), (-0.3, -0.5, -0.8))
POINT = arm(-0.18, 0.80, 0.30, (0.05, 0.1, 1.0), (0.1, -1.0, 0.1), (-0.75, -0.6, 0.0))
MOUTH = arm(-0.115, 0.89, 0.19, (0.35, 0.9, 0.15), (0.75, -0.1, -0.6), (-0.9, -0.4, 0.1))
BEHIND = arm(-0.135, 1.00, -0.07, (0.85, 0.35, -0.35), (0.45, -0.2, 0.85), (-0.95, 0.1, 0.25))


def fist(x, y, z, f=(0, 0.95, 0.3), p=(0.95, 0, 0), e=(-0.85, -0.45, 0)):
    return arm(x, y, z, f, p, e)


FLEX = fist(-0.31, 0.97, 0.03, (0.35, 0.9, -0.1), (0.8, -0.3, 0.3))
COIL = fist(-0.12, 0.62, 0.28, (0.6, -0.3, 0.7), (0.3, -0.5, -0.8), (-0.9, -0.3, -0.2))
ROAR = arm(-0.37, 0.61, -0.02, (-0.5, -0.65, 0.5), (0.3, 0.2, 0.93), (-0.75, 0.0, -0.6))
LOOK = (0, 1.0, 4)
STAND = dict(B=(0.46, -0.04, 0.2, 0, 0, 0), s=(0.12, 0, 0), c=(0.04, 0, 0), A=READY, e=LOOK)


def six(b):
    return tuple(b) + (0,) * (6 - len(b))


def hop(z, off, on, top=0.24, out=0.15, back=-0.10, wide=0.19, toes=1.05, end=None):
    """One foot through a jump: on its toes at `off`, down at `on`. In the air it is where it is under his hips."""
    m = (off + on) / 2
    return [(0, wide, FL, z, 0), (off, wide - 0.015, FL, z, 0.85), (m, out, top, back, toes), (on - 2, wide, 0.085, z, 0.4), (on, wide + 0.01, FL, z, 0), (end or on + 40, wide + 0.01, FL, z, 0)]


def tread(n, wide, z, lifts):
    """One standing foot that is picked up now and then: lifts = (frame, how high, how long)."""
    k = [(0, wide, FL, z, 0)]
    for f, y, t in lifts:
        k += [(f, wide, FL, z, 0), (f + t / 2, wide - 0.01, FL + y, z + 0.02, 0.35), (f + t, wide, FL, z, 0)]
    return k + ([(n - 1, wide, FL, z, 0)] if k[-1][0] < n - 1 else [])


def draw(n, keys, right=None, left=None, up=None, wide=0.18, stag=0.05, knees=0.45, loop=False, live=1.0, rate=1.0, look=0.93, start=STAND, end=STAND, balls=None, marks=None, floor=True, turn=0.35):
    """keys: [(frame, pose)…]. `start` and `end` are put in at both ends of a move that isn't a loop. up: first and last frame in the
    air. balls(m) draws the ball and his hands on it, instead of R and L. live: how much he breathes through it."""
    keys = [(f, dict(p)) for f, p in keys]
    if not loop:
        have = [f for f, _ in keys]
        keys = ([(0, start)] if start and 0 not in have else []) + keys + ([(n - 1, end)] if end and n - 1 not in have else [])
    ch = {k: [] for k in "BscRLe"}
    for f, p in keys:
        for k, v in p.items():
            for j in "RL" if k == "A" else k:
                if not (k == "A" and j in p):
                    ch[j].append((f, v))
    # (said twice at one moment, the last one counts)
    ch = {k: sorted(dict(v).items()) for k, v in ch.items()}
    C = (lambda ks: ring([(f / n, v) for f, v in ks], n)) if loop else (lambda ks: curve(ks, n))
    m = Man(n)
    f = np.arange(n, dtype=float)
    # breathing: whole rounds in a loop, and gone at both ends of a move
    if loop:
        w = np.full(n, live)
        r = lambda k: 2 * np.pi * max(1, round(n * 0.40 * k * rate / (2 * np.pi))) / n
    else:
        w = live * np.clip(np.minimum(f, n - 1 - f) / 6, 0, 1)
        r = lambda k: 0.40 * k * rate
    S = lambda k, p=0.0: np.sin(f * r(k) + p) * w
    B = C([(a, six(v)) for a, v in ch["B"]])
    m.h = np.stack([B[:, 5] + 0.0055 * S(0.7), B[:, 0] + 0.005 * S(1.05, 0.6), B[:, 1] + 0.003 * S(0.7, 1.7)], 1)
    m.q[:, 0] = mul(axis(Y, B[:, 3]), mul(axis(X, B[:, 2]), axis(Z, B[:, 4])))
    for b, k in (("spine", "s"), ("chest", "c")):
        v = C(ch[k] or [(0, (0.04, 0, 0))])
        m.q[:, ID[b]] = mul(mul(axis(Y, v[:, 1] + 0.022 * S(0.7, 0.8)), axis(X, v[:, 0] + 0.022 * S(1.05, 1.4))), axis(Z, v[:, 2] - 0.02 * S(0.7, 0.3)))
    m.up = np.zeros(n, bool)
    air = np.zeros(n)
    if up:
        m.up[up[0] : up[1]] = True
        air[up[0] + 1 : up[1]] = 1
    T = B[:, 3] * (1.0 if up or turn is None else turn)
    if turn is None:
        T = 0 * T
    for s, x, ks in (("n", -1, right), ("p", 1, left)):
        ks = ks or [(0, wide, FL, x * stag, 0)]
        if loop:
            # (Round three times and the middle one kept: through every key and never past one, or a planted shoe tips.)
            ks = sorted(dict((k[0] % n, k[1:]) for k in ks).items())
            v = curve([(a + r * n, y) for r in range(3) for a, y in ks], 3 * n)[n : 2 * n]
        else:
            v = curve([(k[0], k[1:]) for k in ks], n)
        p = np.stack([x * v[:, 0], v[:, 1], v[:, 2]], 1)
        pit = v[:, 3]
        a = smooth(air, 0.8) if up else air
        p = m.pivot(s, p, np.maximum(pit, 0), T) * (1 - a[:, None]) + p * a[:, None]
        p[:, 1] = np.maximum(p[:, 1], (FL + 0.0) * (1 - air))
        p = rot(axis(Y, T), p) + m.h * [1, 0, 1] * a[:, None]
        m.place(s, p, pit, T, knees)
    if balls:
        balls(m)
    else:
        for s, k in (("n", "R"), ("p", "L")):
            if loop:
                g, c = m.chestwise()
                fl = flip if s == "p" else (lambda v: v)
                ks = sorted([(a / n, *[fl(y) for y in v]) for a, v in ch[k]], key=lambda y: y[0])
                m.arm(s, c + rot(g, ring([(a[0], a[1]) for a in ks], n) - JP[ID["chest"]]), mul(g, spin([(a[0], a[2], a[3]) for a in ks], n)), rot(g, ring([(a[0], a[4]) for a in ks], n)))
            else:
                free(m, s, ch[k])
    e = C(ch["e"] or [(0, LOOK)]) + np.stack([0.16 * S(0.35, 0.4), 0.06 * S(0.7, 1.0), 0 * f], 1)
    m.head([(i, e[i]) for i in range(n)], look)
    m.steady(40 if not loop else 48)
    if up:
        m.c[:] = 3
        m.c[up[0] : up[1]] = 0
        keep = m.c.copy()
        m.footing(0.16)
        m.c &= keep
    elif floor:
        m.footing(0.16)
    else:
        m.c[:] = 3
    if balls:
        settle(m)
    o = m.done(loop=loop, marks=marks)
    if not marks:
        o.pop("marks", None)
    return o


def settle(m):
    """The ball goes to the hands that have it: a wrist that would not turn as far as it was asked leaves its palm short of the ball."""
    G, P = fk(m.q, m.h)
    off, w = np.zeros((m.n, 3)), np.zeros((m.n, 1))
    for i, s in enumerate("pn"):
        g, k = G[:, ID["hand" + s]], m.grip[:, i : i + 1]
        # (As the game has it, athlete.ts palm(): an arcade hand is long and thick.)
        off += k * (P[:, ID["hand" + s]] + rot(g, ALONG[s] * 0.064 + PALM[s] * (0.024 + 5.2 / 78)) - m.ball)
        w += k
    off = off / np.maximum(w, 1e-6) * np.minimum(1, w)
    m.ball = m.ball + smooth(off, 0.35)
    # and what is still between them, each hand goes: as it is turned, its elbow on the side it was
    for i, s in enumerate("pn"):
        k = smooth(m.grip[:, i : i + 1], 0.35)
        if k.max() < 0.01:
            continue
        f, p = rot(G[:, ID["hand" + s]], ALONG[s]), rot(G[:, ID["hand" + s]], PALM[s])
        now, sh, el = P[:, ID["hand" + s]], P[:, ID["arm" + s]], P[:, ID["fore" + s]]
        to = now + (m.ball - f * 0.064 - p * (0.024 + 5.2 / 78) - now) * k
        # (Never the very end of his reach: that is a plank.)
        r = to - sh
        l = np.linalg.norm(r, axis=1, keepdims=True)
        most = 0.975 * (np.linalg.norm(el - sh, axis=1, keepdims=True) + np.linalg.norm(now - el, axis=1, keepdims=True))
        to = sh + r * np.minimum(1, np.maximum(most, np.linalg.norm(now - sh, axis=1, keepdims=True)) / np.maximum(l, 1e-6))
        Arc.arm(m, s, to, same_side(quat(frame(f, p))[:, None])[:, 0], norm(el - (sh + now) / 2))


def free(m, s, keys):
    """An arm on its own: (frame, (place, fingers, palm, elbow towards)), against his chest."""
    f = flip if s == "p" else (lambda v: v)
    g, c = m.chestwise()
    p = curve([(k, f(v[0])) for k, v in keys], m.n)
    m.arm(s, c + rot(g, p - JP[ID["chest"]]), mul(g, turns([(k, f(v[1]), f(v[2])) for k, v in keys], m.n)), rot(g, curve([(k, f(v[3])) for k, v in keys], m.n)))


def held(m, s, keys, until, after, ease=3):
    """An arm on the ball: (frame, (from its middle to his palm, fingers), elbow towards); after `until`, (frames later, place, fingers, palm)."""
    f = flip if s == "p" else (lambda v: v)
    a = [(k[0], *[f(v) for v in k[1:4]]) for k in after]
    m.carry(s, [(k, f(t[0]), f(t[1]), f(p)) for k, t, p in keys], until, ([(k[0], k[1]) for k in a], [(k[0], k[2]) for k in a], [(k[0], k[3]) for k in a]), ease, axis(Y, np.zeros(m.n)))


class Pack:
    """What one file makes: @pack("x_id", like, "Plain name", hands=…, tags=…) over a function that draws it."""

    def __init__(self, name):
        self.name, self.moves = name, {}

    def __call__(self, id_, like, title, **more):
        def keep(f):
            self.moves[id_] = (f, dict(like=like, name=title, **more))
            return f

        return keep

    def write(self):
        import pack

        out = {k: {**f(), **m} for k, (f, m) in self.moves.items()}
        for v in out.values():
            v["v"] = v["v"] if v.get("v") and np.hypot(*v["v"]) > 0.05 else (0, 0)
        pack.write(self.name, out)
