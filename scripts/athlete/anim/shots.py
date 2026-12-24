"""Jump shots and free throws, each made whole. `j_` are shots in a game, `f_` are routines at the line. A man keeps one form
for life (components/rebuild/nba/gameday/finishes.ts says whose is whose); what he is doing decides the rest. Right-handed."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from rim import AFTER, BOTH, BOTHUP, LOAD, OUTR, PUSH, Reach, SIDE, WAITER, X, Y, Z, curve, flip, step

HIP = (-0.42, -0.3, -0.85)
SET = (-0.22, -0.5, 0.85)
TOP = (-0.25, -0.4, 0.85)
# guide hand on the side of the ball
GUIDE = ((-0.95, -0.2, -0.1), (0, 0.65, 0.7))
GUIDEUP = ((-0.98, -0.05, 0.05), (0, 0.95, 0.2))
# legs in the air: how far his feet hang back, how high, toes down
AIR = {"plain": (0.03, 0.02, 0.75), "tuck": (0.13, 0.12, 1.1), "sweep": (-0.12, 0.03, 0.45), "still": (0.005, 0.005, 0.55), "kick": (-0.05, 0.04, 0.6)}


def jump(C, low=0.455, sett=(-0.058, 1.02, 0.125), top=(-0.054, 1.165, 0.18), start=(-0.035, 0.49, 0.175), dip=0.462, legs="plain", lean=0.0, land=0.0, wide=0.082, stag=0.022, turn=(), at=(),
         L=8, R=20, N=31, E=43, base="jumper", air=1, split=None, guide_off=2, follow="shot", tilt=0.0, ball=None, right=None, left=None, open=0.0, one=None, hold=3, spine=()):
    """low / start / sett / top: where the ball dips to, starts, stops by his head, and leaves. lean: back (+) in the air.
    legs: AIR. split: his right knee comes up this much. turn: (frame, way he faces). open: chest turned to his right hand."""
    n = E + 1
    S = R - 5
    m = Reach(n).base(C[base], [(0, 3), (L, 12), (R, 19.5), (N, 28), (E, 37)] if base == "jumper" else [(0, 2), (L, 10), (R, 25), (N, 34), (E, 46)])
    y = curve(turn or [(0, 0)], n)[:, 0]
    back = -0.055 - lean * 0.02
    m.h[:] = curve([(0, (0, 0.512, -0.02)), (L * 0.5, (0, dip, back)), (L, (0, 0.553, 0.0)), (S, (0, 0.561, 0.005)), (R, (0, 0.562, 0.0)), (N - 1, (0, 0.555, 0.0)), (N + 3, (0, 0.485 if air else 0.545, -0.035 * air)), (E, (0, 0.533, -0.018))], n)
    for b, k in (("hips", 0.85), ("spine", 0.7), ("chest", 0.7)):
        m.calm(b, k)
    m.q[:, 0] = mul(axis(Y, y), m.q[:, 0])
    if at:
        m.h = m.h + curve(at, n)
    m.lean("hips", X, [(0, 0.1), (L * 0.5, 0.26), (L, 0.02), (R, -lean * 0.45), (N, 0.0), (N + 3, 0.2 * air), (E, 0.08)]).lean("hips", Z, [(0, 0), (L, tilt * 0.4), (R, tilt), (N, 0), (E, 0)])
    m.lean("spine", X, [*(spine or [(0, 0.05), (L * 0.5, 0.12), (L + 3, -lean * 0.3)]), (R, -0.04 - lean * 0.6), (N, 0.05), (E, 0.06)]).lean("chest", X, [(0, 0), (L, 0), (R, -lean * 0.25), (N, 0)])
    m.lean("chest", Y, [(0, 0.0), (L, 0.10 + open), (R, 0.16 + open), (E, 0.05)])
    m.up = np.zeros(n, bool)
    m.up[L:N] = bool(air)
    z, up, p = AIR[legs]
    fl = 0.0418
    trunk = np.stack([m.h[:, 0], 0 * y, 0 * y], 1)
    for s, x in (("n", -1), ("p", 1)):
        k = -x * stag
        knee = split if split and s == "n" else 0
        a = [(0, (x * wide, fl, k)), (L * 0.6, (x * wide, fl, k)), (L, (x * wide, fl + 0.045, k - 0.012))]
        if air:
            a += [(L + 5, (x * (wide - 0.01), fl + 0.012 + up + knee * 0.8, k - z + knee * 0.55)), (R + 3, (x * (wide - 0.01), fl + 0.012 + up * 0.9 + knee, k - z * 1.1 + knee * 0.6)), (N - 2, (x * (wide + 0.004), fl + 0.02, k + land * 0.5)), (N, (x * (wide + 0.01), fl, k + land))]
            t = [(0, 0), (L * 0.6, 0.05), (L, 0.62), (L + 5, p * (0.5 if knee else 1)), (R + 3, p * (0.5 if knee else 0.9)), (N - 2, 0.35), (N + 1, 0), (E, 0)]
        else:
            a += [(R, (x * wide, fl + 0.045, k - 0.012)), (R + 5, (x * wide, fl + 0.045, k - 0.012)), (N, (x * wide, fl, k))]
            t = [(0, 0), (L * 0.6, 0.05), (L, 0.4), (R, 0.55), (R + 5, 0.5), (N, 0), (E, 0)]
        a += [(E, (x * (wide + 0.01 * air), fl, k + land * 0.4))]
        step(m, s, rot(axis(Y, y), curve(a, n)) + trunk, t, [(0, 1)], y, rot(axis(Y, y), np.tile([x * 0.12, 0, 1.0], (n, 1))))
    m.c[:] = 3
    if air:
        m.c[L:N] = 0
    m.ballpath([*(ball or [(0, start), (L * 0.45, (start[0] - 0.012, low, 0.178)), (L, ((start[0] + sett[0]) / 2 - 0.012, low + (sett[1] - low) * 0.45, 0.185)), (S, sett), (R - 2, (sett[0], (sett[1] + top[1]) / 2 - 0.02, sett[2] + 0.01))]), (R, top), (E, top)], R)
    rk = right or [(0, SIDE, HIP), (L * 0.6, LOAD, HIP), (L + 1, ((-0.25, -0.8, -0.55), (0.05, 0.95, 0.1)), (-0.45, -0.75, 0.3)), (S, WAITER, SET), (R, PUSH, TOP)]
    lk = left if left is not None else [(0, ((-0.85, -0.2, -0.3), (0.1, -0.1, 1)), HIP), (L, GUIDE, (-0.85, -0.6, 0.1)), (S, GUIDEUP, (-0.9, -0.45, 0.35))]
    body = axis(Y, y)
    end = rot(inv(body[R : R + 1]), m.ball[R][None])[0]
    m.carry("n", [(k, t[0], t[1], q) for k, t, q in rk], R, AFTER[follow](end, -1, R, N, E), hold, body)
    if lk:
        m.carry("p", [(k, flip(t[0]), flip(t[1]), flip(q)) for k, t, q in lk], R - guide_off, one or guide(R, N, E), 6, body)
    m.head([(0, (0, 1.55, 3.2))], smooth(0.9 * np.clip((1.9 - np.abs((y + np.pi) % (2 * np.pi) - np.pi)) / 0.8, 0, 1), 1))
    m.steady()
    return m.done(marks=[0, L, R, N, E])


def after_shot(e, x, R, N, E):
    """The hand stays up there, wrist over, until his feet are down."""
    return [(0, (e[0], e[1] - 0.045, e[2] - 0.03)), (R + 5, (e[0], e[1] - 0.04, e[2] - 0.01)), (N - 1, (e[0] + x * 0.005, e[1] - 0.065, e[2] + 0.01)), (N + 3, (x * 0.09, 0.98, 0.20)), (N + 8, (x * 0.15, 0.66, 0.15)), (E, (x * 0.158, 0.545, 0.10))], [(0, (0, -0.55, 0.83)), (N, (0, -0.72, 0.7)), (E, (-x * 0.1, -0.72, 0.68))], [(0, (0, -0.83, -0.55)), (N, (0, -0.7, -0.72)), (E, (-x * 0.95, -0.12, 0.0))]


AFTER = {**AFTER, "shot": after_shot}


def guide(R, N, E):
    """The guide hand comes off the side and stays up a moment."""
    return [(0, (0.115, 1.03, 0.15)), (R + 5, (0.13, 0.95, 0.17)), (N - 1, (0.155, 0.76, 0.17)), (N + 5, (0.158, 0.58, 0.12)), (E, (0.158, 0.545, 0.10))], [(0, (0, 0.95, 0.3)), (N, (-0.1, 0.4, 0.9)), (E, (-0.1, -0.72, 0.68))], [(0, (-1, 0, 0)), (N, (-0.97, -0.1, 0.0)), (E, (-0.95, -0.12, 0.0))]


def shield(R, N, E):
    return [(0, (0.15, 0.86, 0.2)), (R, (0.17, 0.88, 0.18)), (N, (0.17, 0.72, 0.16)), (E, (0.158, 0.545, 0.10))], [(0, (-0.35, 0.75, 0.5)), (N, (-0.1, 0.1, 0.9)), (E, (-0.1, -0.72, 0.68))], [(0, (-0.5, -0.3, 0.8)), (N, (-0.9, -0.2, 0.2)), (E, (-0.95, -0.12, 0.0))]


def make(C):
    o = {}
    F = lambda **k: jump(C, **k)
    # ── one man, one form
    o["j_pure"] = F()  # by the book
    o["j_high"] = F(sett=(-0.05, 1.10, 0.06), top=(-0.05, 1.19, 0.13), low=0.52, dip=0.475, legs="still", stag=0.03)  # way up over his head
    o["j_sweep"] = F(low=0.42, dip=0.445, legs="sweep", lean=0.16, land=0.05, sett=(-0.065, 0.99, 0.14), stag=0.012)  # deep dip, feet swing out in front
    o["j_tuck"] = F(legs="tuck", sett=(-0.06, 1.05, 0.10), low=0.48, dip=0.455)  # heels up behind him
    o["j_push"] = F(low=0.50, dip=0.49, legs="still", sett=(-0.07, 0.95, 0.165), top=(-0.06, 1.13, 0.22), wide=0.10, open=0.05)  # a big man's: from in front of his face, barely off the floor
    o["j_side"] = F(sett=(-0.115, 1.02, 0.09), top=(-0.095, 1.165, 0.17), open=0.22, stag=0.045, legs="plain", low=0.46, tilt=-0.04)  # off his right shoulder, body turned
    o["j_kick"] = F(split=0.09, lean=0.07, legs="kick", low=0.45, land=0.02, sett=(-0.055, 1.04, 0.11))  # one leg kicks out
    # ── what he is doing
    o["j_catch"] = F(low=0.62, start=(-0.01, 0.665, 0.18), dip=0.478, legs="plain", sett=(-0.056, 1.04, 0.115), stag=0.03, wide=0.09)  # straight up off the pass, no dip
    o["j_pull"] = F(L=9, R=21, N=32, E=44, start=(-0.12, 0.40, 0.17), low=0.40, dip=0.43, legs="tuck", stag=0.05, wide=0.095, spine=[(0, 0.16), (4, 0.22), (12, 0)],
        ball=[(0, (-0.13, 0.42, 0.16)), (4, (-0.09, 0.50, 0.19)), (9, (-0.065, 0.76, 0.185)), (16, (-0.058, 1.04, 0.11)), (19, (-0.056, 1.09, 0.13))])  # off the bounce: the ball swept up from the floor
    o["j_step"] = F(L=9, R=21, N=32, E=44, dip=0.44, low=0.44, legs="sweep", lean=0.22, land=0.03, wide=0.115, stag=0.06, at=[(0, (0.0, 0, 0.05)), (5, (0, 0, -0.02)), (9, (0, 0, 0)), (44, (0, 0, 0))])  # stepped back: wide base, leaning away
    o["j_fade"] = F(dip=0.45, low=0.52, lean=0.42, split=0.16, legs="kick", sett=(-0.06, 1.05, 0.03), top=(-0.06, 1.17, 0.07), stag=0.02, land=0.04, open=0.08, start=(-0.05, 0.62, 0.17))
    o["j_turn"] = F(L=10, R=22, N=33, E=45, dip=0.45, lean=0.26, split=0.10, legs="kick", start=(0, 0.62, 0.0), sett=(-0.06, 1.06, 0.06), top=(-0.06, 1.17, 0.11), turn=[(0, -2.5), (3, -2.1), (8, -0.6), (12, 0), (45, 0)],
        ball=[(0, (0.10, 0.64, -0.14)), (3, (0.13, 0.62, -0.09)), (7, (0.02, 0.70, 0.17)), (10, (-0.04, 0.84, 0.18)), (17, (-0.06, 1.06, 0.06)), (20, (-0.06, 1.11, 0.08))],
        right=[(0, ((0.55, -0.2, 0.8), (0.6, 0.1, -0.8)), (-0.3, -0.7, 0.6)), (3, ((0.45, -0.3, 0.8), (0.8, 0.1, -0.5)), (-0.6, -0.7, 0.2)), (7, LOAD, HIP), (11, ((-0.25, -0.8, -0.55), (0.05, 0.95, 0.1)), (-0.45, -0.75, 0.3)), (17, WAITER, SET), (22, PUSH, TOP)],
        left=[(0, ((-0.8, -0.1, -0.5), (0.2, 0.1, -0.95)), (-0.3, -0.7, -0.6)), (3, ((-0.75, -0.1, 0.5), (-0.2, 0.1, -0.95)), (-0.8, -0.6, 0)), (8, GUIDE, (-0.85, -0.6, 0.1)), (17, GUIDEUP, (-0.9, -0.45, 0.35))])
    o["j_hook"] = F(L=9, R=20, N=31, E=43, legs="kick", split=0.2, tilt=-0.1, turn=[(0, 0.5), (6, 1.35), (18, 1.25), (24, 0.8), (33, 0.15), (43, 0)], top=(-0.03, 1.19, 0.14), hold=4,
        ball=[(0, (0.08, 0.62, 0.15)), (4, (0.17, 0.65, 0.07)), (7, (0.17, 0.67, -0.09)), (10, (0.05, 0.74, -0.24)), (13, (-0.06, 0.92, -0.28)), (17, (-0.08, 1.13, -0.13))],
        right=[(0, BOTH, OUTR), (5, BOTH, OUTR), (9, ((-0.1, -0.9, -0.3), (0.1, 0.1, -0.95)), (-0.6, -0.7, -0.2)), (13, ((-0.1, -0.85, -0.5), (-0.1, 0.5, -0.85)), (-0.7, -0.5, -0.3)), (17, ((0, -0.5, -0.86), (0, 0.86, -0.5)), (-0.8, -0.2, -0.3)), (20, ((0, -0.2, -0.98), (0, 0.98, -0.1)), (-0.8, 0, -0.2))],
        left=[(0, BOTH, OUTR), (5, BOTH, OUTR)], guide_off=12, one=shield(20, 31, 43))
    o["j_run"] = F(split=0.17, legs="plain", dip=0.485, low=0.60, start=(-0.06, 0.60, 0.18), sett=(-0.085, 0.99, 0.12), top=(-0.08, 1.18, 0.14), lean=-0.05, guide_off=6, one=shield(20, 31, 43), hold=4)  # a runner: one leg, soft, high
    # ── at the line
    ft = dict(base="ft", air=0, L=9, R=21, N=33, E=47, dip=0.487)
    o["f_pure"] = F(**ft, low=0.47, top=(-0.054, 1.155, 0.18))
    o["f_deep"] = F(**{**ft, "dip": 0.445}, low=0.40, top=(-0.054, 1.16, 0.18), start=(-0.03, 0.44, 0.18), wide=0.105, sett=(-0.06, 0.99, 0.14))
    o["f_still"] = F(**{**ft, "dip": 0.505}, low=0.66, start=(-0.04, 0.72, 0.18), sett=(-0.05, 1.08, 0.07), top=(-0.05, 1.18, 0.13), stag=0.04, wide=0.075)
    return o
