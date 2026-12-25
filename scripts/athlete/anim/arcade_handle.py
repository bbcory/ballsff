"""Standing handle: what a man does with the ball while he goes nowhere (docs/arcade-moves-catalog.md). Loops of two or four
bounces, one every 18 frames, all pushed down, floored and taken again at the same moments, so he can go from any to any, and into
a walk. His whole body plays it: knees with the ball, the shoulder over it, weight from foot to foot, the free arm busy.
Right-handed, 30 frames a second, places in heights."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from hoops import frame, quat
from arcade import BALL, Arc, flip, ring, spin
from rim import X, Y, Z

BEAT = 18
A, F, B = 0.12, 0.42, 0.72  # pushed down, on the floor, in his hand again (arcade-walk.ts has the same three)
FL = 0.0418

GUARD = ((-0.24, 0.76, 0.28), (0.40, 0.45, 0.8), (0.4, -0.2, 0.9), (-0.9, -0.4, 0.05))
WIDE = ((-0.36, 0.70, 0.10), (-0.7, 0.3, 0.6), (0.3, -0.8, 0.5), (-0.5, -0.7, -0.4))


def bump(x, at, w):
    """1 at `at`, gone `w` either side, going round."""
    d = np.abs((x - at + 0.5) % 1 - 0.5)
    c = np.clip(1 - d / w, 0, 1)
    return c * c * (3 - 2 * c)


def pound(beats, hip, out, free, wide=0.2, stag=0.08, lean=0.32, bob=0.034, dip=0.16, sway=0.03, twist=0.0, back=0.12, high=0.09, heels=0.5, tap=None, look=((0, (0, 1.05, 6)),), z=-0.06, rock=None, turn=0.0):
    """out: where the hand has it at the top, one place a bounce. free: (0…1 of the loop, as arcade.arms) for his left arm.
    dip: how far the shoulder goes down with the ball; sway: hips over one foot and then the other; tap: his left foot's places
    (0…1, out, up, forward, toes down). rock: his chest turned and tipped by hand, (0…1, turns left, tips right)."""
    n = BEAT * beats
    t = np.arange(n) / n
    x = (np.arange(n) / BEAT) % 1
    drive, rise = bump(x, 0.30, 0.34), bump(x, 0.88, 0.34)
    way = np.cos(2 * np.pi * t * max(1, beats // 2))
    m = Arc(n)
    m.h = np.stack([sway * way, hip + bob * (rise - drive), z - 0.02 * drive], 1)
    m.q[:, 0] = mul(mul(axis(Y, turn + 0.06 * way + twist), axis(X, lean + 0.07 * drive)), axis(Z, 1.6 * sway * way))
    r = ring([(k[0], k[1:]) for k in rock], n) if rock else np.zeros((n, 2))
    m.q[:, ID["spine"]] = mul(mul(axis(Y, -0.4 * twist - 0.10 * drive + 0.5 * r[:, 0]), axis(X, back + 0.10 * drive - 0.05 * rise)), axis(Z, dip * 0.6 * drive - 2.2 * sway * way + 0.5 * r[:, 1]))
    m.q[:, ID["chest"]] = mul(mul(axis(Y, -0.6 * twist - 0.12 * drive + 0.05 * rise + 0.5 * r[:, 0]), axis(X, 0.03 + 0.05 * drive)), axis(Z, 0.05 + dip * 0.6 * drive - 0.05 * rise + 0.5 * r[:, 1]))
    m.up = np.zeros(n, bool)
    # the foot he isn't on comes up on its toes
    for s, side, w in (("n", -1, np.clip(way, 0, 1)), ("p", 1, np.clip(-way, 0, 1))):
        if s == "p" and tap:
            v = ring([(k[0], k[1:]) for k in tap], n)
            at, pit = np.stack([v[:, 0], v[:, 1], v[:, 2]], 1), v[:, 3]
        else:
            pit = heels * w * (0.45 + 0.55 * rise)
            at = np.stack([np.full(n, side * wide), np.full(n, FL), np.full(n, side * stag)], 1)
        at = at.copy()
        at[:, 1] = np.maximum(at[:, 1], FL + 0.085 * np.sin(np.clip(pit, 0, 1.2)))
        m.place(s, at, pit, np.full(n, turn * 0.4), 0.55)
    # the ball
    top = ring([((k + 0.92) / beats, p) for k, p in enumerate(out)], n)
    ball = top.copy()
    down = np.array([-0.01, 0, 0.04])
    for i in range(n):
        u = x[i]
        low = top[i] - [0, high, 0]
        fl = np.array([low[0], BALL, low[2]]) + down
        if A <= u < F:
            k = (u - A) / (F - A)
            ball[i] = low + (fl - low) * k
            ball[i, 1] = low[1] + (BALL - low[1]) * k * (0.55 + 0.45 * k)
        elif F <= u < B:
            k = (u - F) / (B - F)
            ball[i] = fl + (low - fl) * k
            ball[i, 1] = BALL + (low[1] - BALL) * k * (1.45 - 0.45 * k)
        else:
            k = ((u - B) % 1) / (1 - B + A)
            ball[i, 1] = low[1] + high * np.sin(np.pi * k)
    on = ((x < A) | (x >= B - 0.5 / BEAT)).astype(float)
    grip = np.stack([0 * on, on], 1)
    wait = top[:, 1] - high - 0.05 * bump(x, 0.24, 0.16)
    y = np.where(on > 0, ball[:, 1], wait)
    at = np.stack([ball[:, 0] * 0.5 + top[:, 0] * 0.5, y + BALL + 0.012, ball[:, 2] * 0.5 + top[:, 2] * 0.5 - 0.045], 1)
    at = np.stack([np.convolve(np.r_[at[-3:, j], at[:, j], at[:3, j]], [0.25, 0.5, 0.25], "same")[3:-3] for j in range(3)], 1)
    # the wrist lets it go: fingers down after it, up to meet it
    flick = bump(x, 0.22, 0.2)
    fin = norm(np.stack([0 * t + 0.05, 0.12 - 0.75 * flick, 0 * t + 0.9], 1))
    pal = norm(np.stack([0 * t + 0.10, 0 * t - 1.0, -0.15 - 0.3 * flick], 1))
    m.arm("n", at, same_side(quat(frame(fin, pal))[:, None])[:, 0], np.tile([-0.75, 0.05, -0.75], (n, 1)).astype(float))
    g, c = m.chestwise()
    ks = [(k[0], *[flip(v) for v in k[1:]]) for k in free]
    m.arm("p", c + rot(g, ring([(k[0], k[1]) for k in ks], n) - JP[ID["chest"]]), mul(g, spin([(k[0], k[2], k[3]) for k in ks], n)), rot(g, ring([(k[0], k[4]) for k in ks], n)))
    m.head([(i, tuple(v)) for i, v in enumerate(ring(list(look), n))], 0.95)
    m.c[:] = 3
    G, P = fk(m.q, m.h)
    F_ = feet(G, P)
    for k, s in enumerate("pn"):
        up = F_[s]["toe"] - 0.0135 > 0.02
        m.c[up] &= ~(1 << k)
    return dict(q=same_side(norm(m.q)), h=m.h, c=m.c, v=(0.0, 0.0), loop=True, ball=ball, grip=grip)


def L(*k):
    return [(a, *p) for a, p in k]


def shift(p, d):
    return (tuple(np.array(p[0]) + d), *p[1:])


def make():
    o = {}
    # the everyday one: rocking over it, the free arm riding along
    o["hset"] = pound(2, 0.415, [(-0.30, 0.44, 0.21), (-0.33, 0.44, 0.18)], L((0, GUARD), (0.25, shift(GUARD, (0.0, -0.05, 0.02))), (0.5, shift(GUARD, (-0.03, 0.03, 0))), (0.75, shift(GUARD, (0.0, -0.04, 0.02)))), sway=0.035)
    # low and wide, begging somebody to reach
    o["o_low"] = pound(2, 0.355, [(-0.33, 0.33, 0.24), (-0.37, 0.33, 0.20)], L((0, WIDE), (0.5, shift(WIDE, (-0.03, 0.08, 0.04)))), wide=0.26, lean=0.46, bob=0.022, dip=0.12, sway=0.045, high=0.06, look=((0, (0, 0.9, 4)), (0.5, (0.5, 0.95, 4))))
    # up tall, in no hurry, having a look round
    o["o_tall"] = pound(4, 0.505, [(-0.27, 0.53, 0.17)] * 4, L((0, shift(GUARD, (-0.05, -0.10, -0.04))), (0.5, shift(GUARD, (-0.07, -0.13, -0.06)))), wide=0.15, lean=0.10, back=0.04, bob=0.022, dip=0.10, sway=0.028, high=0.11, z=-0.02, look=((0, (2.6, 1.1, 5)), (0.2, (2.6, 1.1, 5)), (0.45, (-2.4, 1.1, 5)), (0.7, (-2.4, 1.1, 5))))
    # sending somebody through: points, holds it, waves him on
    pt = ((-0.42, 0.88, 0.16), (-0.9, 0.2, 0.35), (0.2, -0.95, 0.1), (-0.4, -0.7, -0.4))
    o["o_point"] = pound(4, 0.455, [(-0.31, 0.47, 0.17)] * 4, L((0, GUARD), (0.18, pt), (0.42, shift(pt, (0, 0.02, 0))), (0.55, shift(pt, (0.10, 0.10, 0.10))), (0.68, shift(pt, (0, -0.02, 0))), (0.85, GUARD)), lean=0.2, look=((0, (0, 1.05, 5)), (0.2, (4, 1.05, 3)), (0.65, (4, 1.05, 3)), (0.85, (0, 1.05, 5))))
    # the play is on: a fist up over his head
    up = ((-0.22, 1.12, 0.07), (0.05, 0.98, 0.1), (0.9, 0, 0.4), (-0.85, -0.3, 0))
    o["o_call"] = pound(4, 0.465, [(-0.30, 0.48, 0.17)] * 4, L((0, GUARD), (0.18, up), (0.32, shift(up, (-0.03, -0.05, 0.03))), (0.46, up), (0.62, up), (0.82, GUARD)), lean=0.18, back=0.06, look=((0, (0, 1.05, 5)), (0.25, (1.5, 1.15, 5)), (0.6, (-1.0, 1.15, 5))))
    # shoulders going one way and the other over a ball that hardly moves
    o["o_shake"] = pound(2, 0.40, [(-0.31, 0.40, 0.23), (-0.31, 0.40, 0.23)], L((0, shift(GUARD, (0.05, -0.05, 0.03))), (0.5, WIDE)), wide=0.22, sway=0.07, dip=0.08, rock=[(0, 0.32, -0.20), (0.5, -0.36, 0.22)], look=((0, (0.2, 1.0, 5)), (0.5, (-0.2, 1.0, 5))))
    # a foot jabbed at him and pulled back
    o["o_jab"] = pound(2, 0.41, [(-0.36, 0.42, 0.08), (-0.33, 0.43, 0.14)], L((0, GUARD), (0.4, shift(GUARD, (0.04, 0.05, 0.06))), (0.75, GUARD)), wide=0.2, stag=0.0, lean=0.34, sway=0.0, heels=0.0, turn=0.1,
        tap=[(0.0, 0.19, FL, -0.02, 0.0), (0.12, 0.19, 0.10, 0.10, 0.1), (0.26, 0.17, FL, 0.27, 0.0), (0.5, 0.17, FL, 0.27, 0.0), (0.66, 0.19, 0.09, 0.10, 0.4), (0.82, 0.19, FL, -0.02, 0.0)], rock=[(0, 0, 0), (0.3, -0.2, -0.06), (0.5, -0.2, -0.06), (0.85, 0.05, 0.05)])
    # wiping his palm on his shorts
    hipw = lambda y: ((-0.235, y, 0.10), (0.1, -0.85, 0.5), (0.95, 0.0, -0.2), (-0.8, 0.0, -0.6))
    o["o_wipe"] = pound(4, 0.475, [(-0.29, 0.49, 0.17)] * 4, L((0, GUARD), (0.2, hipw(0.60)), (0.30, hipw(0.50)), (0.40, hipw(0.60)), (0.50, hipw(0.50)), (0.62, hipw(0.60)), (0.82, GUARD)), lean=0.18, back=0.08, look=((0, (0, 1.05, 5)), (0.3, (0.6, 0.95, 3)), (0.6, (0, 1.05, 5))))
    return o


NAMES = {'o_low': 'Low and wide', 'o_tall': 'Tall, looking round', 'o_point': 'Points a man through', 'o_call': 'Calls the play', 'o_shake': 'Shoulder shake', 'o_jab': 'Jabs a foot', 'o_wipe': 'Wipes his hand'}


def core():
    """The one every game has from the start."""
    return {"hset": make()["hset"]}


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    o = make()
    pack.write("nba-handle", {k: dict(o[k], like="hset", name=v) for k, v in NAMES.items()})
