"""The arcade's dribble moves (docs/arcade-moves-catalog.md). Each is a story of whose hand the ball is in: it is carried, sent at a
spot on the floor, taken by the next hand. `grip` says who has it on every frame, and the app goes by that. All start in his right
hand (the app mirrors them), 30 frames a second, places in heights."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *
from hoops import ALONG, PALM, R as HOOP_BALL, curve, frame, quat
from arcade import BALL, SHIELD
from arcade_moves import FL, act
from rim import Y, flip, turns

# (his empty hand, wide of him with the elbow bent)
OUT = ((-0.31, 0.64, 0.17), (-0.20, 0.50, 0.85), (0.35, -0.45, 0.8), (-0.6, -0.75, -0.25))
TOP = ((-0.05, 0.98, -0.1), (0.05, -0.15, 0.98))
DN = (-0.75, 0.0, -0.65)
# pushing it across him, off the outside of it; dragging it back; wrapping it round behind
ACROSS = ((-0.82, 0.55, -0.1), (0.35, -0.55, 0.75))
CUP = ((0.15, 0.85, 0.5), (0.1, -0.75, 0.6))
WRAP = ((-0.7, 0.4, 0.55), (0.1, -0.85, -0.45))
UNDER = ((-0.6, 0.55, -0.35), (0.65, -0.7, -0.25))
OFF = SHIELD[0][1:]
LOW = ((-0.33, 0.52, 0.12), (-0.1, -0.2, 0.95), (0.2, -0.95, -0.2), (-0.75, 0.0, -0.7))
R0, L0 = (-0.31, 0.43, 0.19), (0.31, 0.43, 0.19)
SPOT = (0, 0, 0.415, -0.06, 0.32, 0, 0)


def kit(got=[]):
    if not got:
        import importlib.util

        s = importlib.util.spec_from_file_location("hands_kit", os.path.join(os.path.dirname(os.path.abspath(__file__)), "../hoops2/kit.py"))
        got.append(importlib.util.module_from_spec(s))
        s.loader.exec_module(got[0])
    return got[0]


def play(n, ball, hips, spine, chest, lay=None, free=None, right=None, left=None, wide=0.2, stag=0.08, look=((0, (0, 1.05, 5)),), knees=0.55, wrists=True):
    """ball: ("r" or "l", [(frame, place)…]) while a hand has it, (frame, (across, forward)) when it hits the floor in between.
    lay: {"r": [(frame, how the hand lies, elbow)]}; free: {"r": [(frame, (place, fingers, palm, elbow))]} for when it is empty."""
    m = act(n, [SPOT, *hips, (n - 1, *SPOT[1:])], [(0, 0.12, 0, 0), *spine, (n - 1, 0.12, 0, 0)], [(0, 0.03, 0, 0), *chest, (n - 1, 0.03, 0, 0)], right=right, left=left, wide=wide, stag=stag, knees=knees, toes=True)
    # (Wrists that go only as far as a real one's: the second basketball chat's kit.)
    if wrists:
        m.__class__ = kit().Man
    pos = np.zeros((n, 3))
    have = {"n": np.zeros(n), "p": np.zeros(n)}
    held = [b for b in ball if b[0] in ("r", "l")]
    floor = [b for b in ball if b[0] not in ("r", "l")]
    for h, keys in held:
        a, b = keys[0][0], keys[-1][0]
        pos[a : b + 1] = curve([(k - a, p) for k, p in keys], b - a + 1) if b > a else np.array([keys[0][1]], float)
        have["n" if h == "r" else "p"][a : b + 1] = 1
    marks = [0]
    for i, (f, _) in enumerate(floor[:1]):
        marks += [held[i][1][-1][0], f, held[i + 1][1][0][0]]
    lay, free = lay or {}, free or {}
    m.grip = np.stack([have["p"], have["n"]], 1)
    for s, h in (("n", "r"), ("p", "l")):
        fl = flip if s == "p" else (lambda v: v)
        on = have[s]
        # where it is on the ball, waiting for the ball just before it comes, and away from it
        ks = lay.get(h) or [(0, TOP, DN)]
        t = turns([(k, fl(g[1]), tuple(-np.array(fl(g[0])))) for k, g, _ in ks], n)
        f, p = rot(t, np.repeat([[1.0, 0, 0]], n, 0)), rot(t, np.repeat([[0, 1.0, 0]], n, 0))
        mine = pos.copy()
        idx = np.flatnonzero(on)
        if len(idx):
            near = idx[np.abs(np.arange(n)[:, None] - idx[None]).argmin(1)]
            mine = pos[near]
        at_on = mine - p * (BALL + 0.016) - f * 0.062
        fk_ = free.get(h) or [(0, OFF if s == "p" else LOW)]
        g_, c_ = m.chestwise()
        at_off = c_ + rot(g_, curve([(k, fl(v[0])) for k, v in fk_], n) - JP[ID["chest"]])
        t_off = mul(g_, turns([(k, fl(v[1]), fl(v[2])) for k, v in fk_], n))
        w = np.zeros(n)
        for k in range(n):
            ahead = [j - k for j in idx if j >= k]
            since = [k - j for j in idx if j <= k]
            w[k] = max(1 - (ahead[0] if ahead else 99) / 5.0, 1 - (since[-1] if since else 99) / 4.0, 0)
        w = w * w * (3 - 2 * w)
        pole = curve([(k, fl(q)) for k, _, q in ks], n) * w[:, None] + rot(g_, curve([(k, fl(v[3])) for k, v in fk_], n)) * (1 - w[:, None])
        m.clear = True  # (the ball is down by his knees: nothing to keep off his face)
        m.arm(s, at_on * w[:, None] + at_off * (1 - w[:, None]), slerp(t_off, t, w), pole)
    m.head(list(look), 0.95)
    m.steady()
    # The ball is where his palm got to, not where it was wished, and flies between those.
    G, P = fk(m.q, m.h)
    for s in "np":
        on = have[s] > 0
        t = mul(G[:, ID["hand" + s]], quat(np.repeat(frame(ALONG[s][None], PALM[s][None]), n, 0)))
        f, p = rot(t, np.repeat([[1.0, 0, 0]], n, 0)), rot(t, np.repeat([[0, 1.0, 0]], n, 0))
        pos[on] = (P[:, ID["hand" + s]] + f * 0.064 + p * (HOOP_BALL + 0.024))[on]
    pos[:, 1] = np.maximum(pos[:, 1], HOOP_BALL + 0.002)
    for i, (f, (fx, fz)) in enumerate(floor):
        a, b = held[i][1][-1][0], held[i + 1][1][0][0]
        p, q, g = pos[a].copy(), pos[b].copy(), np.array([fx, HOOP_BALL + 0.002, fz])
        for k in range(a + 1, b):
            u = (k - a) / (f - a) if k <= f else (k - f) / (b - f)
            e, w = (p, g) if k <= f else (g, q)
            pos[k] = e + (w - e) * (u * (0.5 + 0.5 * u) if k <= f else u)  # (pushed: it gathers speed)
            pos[k, 1] = e[1] + (w[1] - e[1]) * u * (0.55 + 0.45 * u if k <= f else 1.45 - 0.45 * u)
    m.ball = pos
    m.grip = np.stack([have["p"], have["n"]], 1)
    if len(marks) < 4:
        marks += [n // 3, n // 2, 2 * n // 3][len(marks) - 1 :]
    m.footing()
    o = m.done(marks=[*marks[:4], n - 1])
    return dict(o, c=m.c.copy())


def plant(*k):
    """Feet that step: (frame, out, ankle height, forward, toes down)."""
    return [(a, *p) for a, *p in k]


def make():
    o = {}
    H = lambda f, x, y, z, bow, turn=0.0, tip=0.0: (f, x, y, z, bow, turn, tip)
    up = lambda *v: v
    # ── crossovers
    # low and quick, along his shins
    o["m_xlow"] = play(17, [("r", [(0, R0), (4, (-0.24, 0.20, 0.30))]), (6, (0.0, 0.34)), ("l", [(9, (0.22, 0.17, 0.30)), (16, L0)])], [H(4, -0.03, 0.30, -0.10, 0.78, -0.10, 0.06), H(9, 0.03, 0.29, -0.10, 0.80, 0.10, -0.06)], [(4, 0.46, -0.1, 0.05), (9, 0.48, 0.1, -0.05)], [(4, 0.14, -0.05, 0), (9, 0.14, 0.05, 0)], {"r": [(0, TOP, DN), (4, ACROSS, (-0.95, 0.5, 0.0))], "l": [(9, ACROSS, DN), (15, TOP, DN)]}, {"r": [(0, LOW), (9, ((-0.26, 0.55, 0.26), (0, -0.6, 0.8), (0.4, -0.7, -0.5), DN)), (16, OFF)], "l": [(0, OFF), (4, ((-0.26, 0.55, 0.26), (0, -0.6, 0.8), (0.4, -0.7, -0.5), DN))]}, wide=0.27, look=((0, (0, 1.05, 5)), (5, (0, 0.5, 4)), (16, (0, 1.05, 5))), wrists=False)
    # thrown all the way across him, and he goes after it
    o["m_xwide"] = play(21, [("r", [(0, R0), (4, (-0.44, 0.46, 0.14)), (6, (-0.36, 0.36, 0.22))]), (9, (0.06, 0.34)), ("l", [(13, (0.42, 0.32, 0.22)), (17, (0.42, 0.46, 0.17)), (20, L0)])], [H(5, -0.11, 0.38, -0.05, 0.30, -0.35, 0.30), H(13, 0.13, 0.36, -0.03, 0.36, 0.34, -0.30)], [(5, 0.16, -0.34, 0.26), (13, 0.24, 0.36, -0.24)], [(5, 0.05, -0.22, 0.1), (13, 0.05, 0.24, -0.1)], {"r": [(0, TOP, DN), (5, ACROSS, DN)], "l": [(13, ACROSS, DN), (18, TOP, DN)]}, {"l": [(0, OFF), (5, OUT)], "r": [(9, LOW), (13, OUT), (20, OFF)]},
        right=plant((0, 0.2, FL, -0.08, 0), (6, 0.27, FL, -0.06, 0), (12, 0.27, FL, -0.08, 0.7), (16, 0.22, 0.10, -0.08, 0.6), (20, 0.2, FL, -0.08, 0)), left=plant((0, 0.2, FL, 0.08, 0), (5, 0.18, 0.09, 0.08, 0.2), (10, 0.33, FL, 0.12, 0), (16, 0.31, FL, 0.10, 0), (20, 0.2, FL, 0.08, 0)))
    # there and straight back
    o["m_xdouble"] = play(27, [("r", [(0, R0), (4, (-0.33, 0.33, 0.24))]), (6, (0.0, 0.31)), ("l", [(9, (0.34, 0.32, 0.27)), (12, (0.35, 0.33, 0.27))]), (17, (0.0, 0.31)), ("r", [(21, (-0.28, 0.28, 0.24)), (26, R0)])], [H(4, -0.07, 0.38, -0.05, 0.40, -0.22, 0.2), H(11, 0.09, 0.365, -0.05, 0.42, 0.28, -0.24), H(18, -0.07, 0.375, -0.04, 0.42, -0.2, 0.18)], [(4, 0.2, -0.24, 0.2), (11, 0.24, 0.3, -0.22), (18, 0.24, -0.24, 0.18)], [(4, 0.05, -0.15, 0), (11, 0.05, 0.2, 0), (18, 0.05, -0.15, 0)], {"r": [(0, TOP, DN), (4, ACROSS, DN), (18, ACROSS, DN), (25, TOP, DN)], "l": [(9, ACROSS, DN), (13, ACROSS, DN)]}, {"l": [(0, OFF), (12, ((-0.20, 0.82, 0.33), (0.45, 0.4, 0.8), (0.4, 0.0, 0.9), (-0.85, -0.5, 0.1))), (17, LOW), (24, OFF)]}, wide=0.23)
    # out in front of him with one hand, snatched away with the other
    o["m_shammy"] = play(22, [("r", [(0, R0), (4, (-0.26, 0.42, 0.24)), (6, (-0.24, 0.34, 0.34))]), (9, (-0.27, 0.50)), ("l", [(12, (-0.10, 0.26, 0.48)), (16, (0.26, 0.34, 0.30)), (21, L0)])], [H(6, -0.08, 0.39, 0.03, 0.42, -0.25, 0.22), H(12, -0.02, 0.36, 0.06, 0.52, -0.1, 0.1), H(17, 0.09, 0.375, -0.03, 0.36, 0.3, -0.24)], [(6, 0.24, -0.22, 0.2), (12, 0.38, -0.2, 0.05), (17, 0.2, 0.3, -0.2)], [(6, 0.05, -0.15, 0), (12, 0.1, -0.2, 0), (17, 0.05, 0.2, 0)], {"r": [(0, TOP, DN), (6, ((-0.2, 0.75, -0.6), (0.1, -0.2, 0.95)), DN)], "l": [(12, ((-0.5, 0.45, 0.72), (0.6, -0.5, 0.6)), (-0.7, 0.1, -0.5)), (16, ACROSS, DN), (20, TOP, DN)]}, {"r": [(8, LOW), (15, OUT), (21, OFF)]},
        left=plant((0, 0.2, FL, 0.08, 0), (4, 0.18, 0.10, 0.14, 0.1), (8, 0.17, FL, 0.28, 0), (15, 0.17, FL, 0.28, 0), (18, 0.2, 0.08, 0.16, 0.2), (21, 0.2, FL, 0.08, 0)))
    # across, then straight back through his legs
    # half round, his back to his man and the ball hidden, and out again the way he came
    o["m_half"] = play(26, [("r", [(0, R0), (6, (-0.20, 0.44, 0.04)), (13, (-0.23, 0.46, -0.10)), (17, (-0.26, 0.42, 0.06))]), (19, (-0.34, 0.20)), ("r", [(22, (-0.33, 0.34, 0.20)), (25, R0)])], [H(6, 0.02, 0.40, -0.04, 0.30, 0.8, -0.05), H(12, 0.03, 0.39, -0.05, 0.30, 1.3, -0.08), H(18, -0.03, 0.375, -0.03, 0.42, 0.35, 0.10)], [(6, 0.18, 0.3, 0), (12, 0.16, 0.35, 0), (18, 0.26, -0.15, 0.1)], [(6, 0.04, 0.12, 0), (12, 0.04, 0.12, 0), (18, 0.05, -0.12, 0)], {"r": [(0, TOP, DN), (12, TOP, DN)]}, {"l": [(0, OFF), (10, ((-0.36, 0.84, 0.16), (-0.6, 0.5, 0.6), (0.4, -0.7, 0.5), (-0.6, -0.6, -0.2))), (18, OUT), (25, OFF)]},
        right=plant((0, 0.2, FL, -0.05, 0), (25, 0.2, FL, -0.05, 0)), left=plant((0, 0.2, FL, 0.05, 0), (3, 0.19, 0.12, 0.07, 0.2), (6, 0.2, FL, 0.08, 0), (15, 0.2, FL, 0.08, 0), (18, 0.2, 0.12, 0.07, 0.2), (20, 0.2, FL, 0.08, 0), (25, 0.2, FL, 0.08, 0)), look=((0, (0, 1.05, 5)), (7, (3.0, 1.1, 2.5)), (13, (3.0, 1.1, 1.0)), (19, (0, 1.05, 5))))
    # ── through his legs
    # a long lunge, the ball under the front knee
    o["m_tweenlow"] = play(21, [("r", [(0, R0), (5, (-0.32, 0.36, 0.06)), (7, (-0.24, 0.26, 0.04))]), (9, (-0.02, 0.06)), ("l", [(13, (0.26, 0.28, 0.10)), (20, L0)])], [H(7, 0.0, 0.33, -0.02, 0.50, -0.12, 0.08), H(13, 0.02, 0.34, -0.03, 0.46, 0.14, -0.08)], [(7, 0.34, -0.12, 0.1), (13, 0.28, 0.16, -0.1)], [(7, 0.06, -0.12, 0), (13, 0.05, 0.12, 0)], {"r": [(0, TOP, DN), (6, ((-0.8, 0.6, 0.0), (0.5, -0.8, 0.2)), DN)], "l": [(13, ((-0.6, 0.75, 0.1), (0.1, -0.5, 0.85)), DN), (18, TOP, DN)]}, {"l": [(0, OFF), (5, OUT)], "r": [(10, LOW), (15, OUT), (20, OFF)]},
        right=plant((0, 0.2, FL, -0.08, 0), (4, 0.17, FL, -0.22, 0.5), (15, 0.17, FL, -0.22, 0.6), (18, 0.2, 0.08, -0.12, 0.4), (20, 0.2, FL, -0.08, 0)), left=plant((0, 0.2, FL, 0.08, 0), (3, 0.18, 0.11, 0.18, 0), (6, 0.16, FL, 0.31, 0), (15, 0.16, FL, 0.31, 0), (18, 0.19, 0.08, 0.18, 0.2), (20, 0.2, FL, 0.08, 0)))
    # ── behind his back
    # low, off the back foot
    o["m_behindlow"] = play(19, [("r", [(0, R0), (4, (-0.36, 0.36, -0.04)), (6, (-0.24, 0.30, -0.20))]), (9, (0.06, -0.20)), ("l", [(13, (0.30, 0.28, 0.06)), (18, L0)])], [H(5, -0.07, 0.36, 0.0, 0.40, -0.28, 0.18), H(12, 0.09, 0.35, -0.02, 0.44, 0.28, -0.2)], [(5, 0.18, -0.3, 0.14), (12, 0.26, 0.26, -0.14)], [(5, 0.02, -0.2, 0), (12, 0.05, 0.2, 0)], {"r": [(0, TOP, DN), (4, WRAP, (-0.75, 0, -0.65)), (6, UNDER, (-0.8, 0.1, -0.6))], "l": [(13, TOP, DN)]}, {"l": [(0, OFF), (5, OUT)], "r": [(7, ((-0.40, 0.60, -0.10), *OUT[1:])), (18, OFF)]}, wide=0.24)
    # behind him, then across in front the other way
    o["m_btbcross"] = play(30, [("r", [(0, R0), (4, (-0.42, 0.48, -0.06)), (8, (-0.28, 0.32, -0.26))]), (11, (0.05, -0.20)), ("l", [(14, (0.32, 0.34, 0.08)), (19, (0.35, 0.36, 0.22))]), (21, (0.0, 0.31)), ("r", [(24, (-0.29, 0.29, 0.24)), (29, R0)])], [H(6, -0.05, 0.39, -0.02, 0.30, -0.3, 0.16), H(16, 0.09, 0.375, -0.05, 0.38, 0.3, -0.24), H(24, -0.07, 0.375, -0.04, 0.42, -0.22, 0.2)], [(6, 0.12, -0.3, 0.12), (16, 0.22, 0.3, -0.2), (24, 0.26, -0.26, 0.18)], [(6, 0.0, -0.22, 0), (16, 0.05, 0.2, 0), (24, 0.05, -0.16, 0)], {"r": [(0, TOP, DN), (4, WRAP, (-0.75, 0, -0.65)), (7, UNDER, (-0.8, 0.1, -0.6)), (24, ACROSS, DN), (28, TOP, DN)], "l": [(14, TOP, DN), (19, ACROSS, DN)]}, {"l": [(0, OFF), (8, ((-0.24, 0.62, 0.38), (0.1, 0.3, 0.95), (0.5, -0.8, 0.2), DN)), (24, OUT), (29, OFF)], "r": [(15, OUT)]}, wide=0.23)
    # ── in and out
    o["m_inoutlow"] = play(17, [("r", [(0, R0), (3, (-0.14, 0.34, 0.28)), (6, (0.0, 0.30, 0.30)), (9, (-0.26, 0.30, 0.26))]), (11, (-0.38, 0.22)), ("r", [(14, (-0.37, 0.30, 0.20)), (16, R0)])], [H(5, 0.10, 0.325, -0.05, 0.62, 0.40, -0.30), H(11, -0.09, 0.33, -0.05, 0.60, -0.30, 0.24)], [(5, 0.26, 0.26, -0.2), (11, 0.28, -0.22, 0.16)], [(5, 0.05, 0.18, 0), (11, 0.05, -0.15, 0)], {"r": [(0, TOP, DN), (6, ((-0.35, 0.93, 0.0), (0.35, -0.2, 0.9)), (-0.75, -0.2, -0.6)), (9, ((0.6, 0.8, 0.0), (0, -0.4, 0.9)), (-0.8, -0.1, -0.6)), (14, TOP, DN)]}, {"l": [(0, OFF), (6, OUT), (16, OFF)]}, wide=0.24)
    # sold inside, brought out, and then it really goes across
    # both feet off the floor, tall, everything stops; down hard on the other side of it
    hp = lambda z: plant((0, 0.2, FL, z, 0), (4, 0.2, FL, z, 0.8), (7, 0.17, 0.16, z - 0.04, 0.7), (10, 0.17, 0.16, z - 0.04, 0.6), (13, 0.25, FL, z, 0), (22, 0.2, FL, z, 0))
    o["m_hop"] = play(23, [("r", [(0, R0), (4, (-0.32, 0.50, 0.20)), (8, (-0.31, 0.72, 0.22)), (11, (-0.31, 0.66, 0.22)), (13, (-0.33, 0.46, 0.22))]), (15, (-0.36, 0.24)), ("r", [(18, (-0.35, 0.34, 0.21)), (22, R0)])], [H(3, 0, 0.36, -0.07, 0.40), H(8, 0, 0.62, 0.0, -0.04), H(11, 0, 0.58, 0.0, 0.0), H(15, -0.02, 0.33, -0.05, 0.54, 0, 0.08)], [(3, 0.24, 0, 0), (8, -0.14, 0, 0), (11, -0.10, 0, 0), (15, 0.36, -0.1, 0.08)], [(8, -0.08, 0, 0), (15, 0.06, -0.08, 0)], {"r": [(0, TOP, DN), (8, ((-0.35, 0.92, -0.1), (0.05, 0.05, 0.98)), (-0.85, -0.2, -0.5)), (13, TOP, DN)]}, {"l": [(0, OFF), (8, ((-0.27, 1.0, 0.20), (0.3, 0.8, 0.5), (0.6, -0.1, 0.7), (-0.85, -0.5, 0))), (15, OUT), (22, OFF)]}, right=hp(-0.06), left=hp(0.06), look=((0, (0, 1.05, 5)), (7, (0, 1.6, 4)), (12, (0, 1.5, 4)), (17, (0, 1.0, 5))))
    # ── hesitations
    # feet going like a drum, everything else still
    st = lambda s: [(0, 0.2, FL, s * 0.08, 0)] + [(k, 0.17, FL + (0.07 if (k // 3 + (s > 0)) % 2 else 0), s * 0.03, 0.5 if (k // 3 + (s > 0)) % 2 else 0.35) for k in range(3, 18, 3)] + [(20, 0.2, FL, s * 0.08, 0), (22, 0.2, FL, s * 0.08, 0)]
    back_ = ((-0.30, 0.66, -0.24), (-0.4, -0.6, -0.6), (0.6, 0.3, -0.6), (-0.6, 0.3, -0.8))
    o["m_stutter"] = play(23, [("r", [(0, R0), (5, (-0.29, 0.40, 0.33)), (12, (-0.29, 0.40, 0.34)), (14, (-0.30, 0.36, 0.34))]), (16, (-0.31, 0.42)), ("r", [(19, (-0.31, 0.34, 0.30)), (22, R0)])], [H(5, 0.03, 0.41, 0.03, 0.62, 0.12, 0.05), H(9, -0.03, 0.40, 0.03, 0.62, -0.12, -0.05), H(13, 0.03, 0.41, 0.03, 0.62, 0.12, 0.05), H(17, 0, 0.37, 0.0, 0.52, 0, 0.05)], [(5, 0.26, 0.12, 0), (9, 0.26, -0.12, 0), (13, 0.26, 0.12, 0), (17, 0.3, -0.1, 0.05)], [(12, 0.06, 0, 0)], {"r": [(0, TOP, DN)]}, {"l": [(0, OFF), (5, back_), (9, (tuple(np.array(back_[0]) + [0, 0.08, 0.05]), *back_[1:])), (13, back_), (18, OUT), (22, OFF)]}, right=st(-1), left=st(1), look=((0, (0, 1.05, 5)), (6, (0, 1.1, 4)), (22, (0, 1.05, 5))))
    # looks the other way as if he had seen something
    o["m_lookoff"] = play(24, [("r", [(0, R0), (6, (-0.33, 0.50, 0.16)), (11, (-0.33, 0.50, 0.15)), (15, (-0.34, 0.31, 0.20))]), (18, (-0.36, 0.22)), ("r", [(20, (-0.35, 0.34, 0.20)), (23, R0)])], [H(6, 0.05, 0.48, -0.03, 0.14, 0.34, -0.1), H(12, 0.05, 0.48, -0.03, 0.14, 0.36, -0.1), H(17, -0.05, 0.365, -0.02, 0.46, -0.2, 0.14)], [(6, 0.0, 0.2, 0), (12, 0.0, 0.22, 0), (17, 0.3, -0.22, 0.12)], [(6, -0.04, 0.12, 0), (12, -0.04, 0.12, 0), (17, 0.05, -0.15, 0)], {"r": [(0, TOP, DN), (8, ((-0.35, 0.92, -0.1), (0.05, 0.05, 0.98)), (-0.85, -0.2, -0.5)), (15, TOP, DN)]}, {"l": [(0, OFF), (7, ((-0.40, 0.84, 0.20), (-0.85, 0.3, 0.4), (0.2, 0.9, -0.2), (-0.4, -0.8, -0.3))), (12, ((-0.40, 0.84, 0.20), (-0.85, 0.3, 0.4), (0.2, 0.9, -0.2), (-0.4, -0.8, -0.3))), (18, OUT), (23, OFF)]}, look=((0, (0, 1.05, 5)), (5, (4.0, 1.2, 2.5)), (12, (4.0, 1.2, 2.5)), (17, (-0.5, 1.0, 5)), (23, (0, 1.05, 5))))
    # ── stepping back
    hop = lambda z0, d: plant((0, 0.2, FL, z0, 0), (3 + d, 0.2, FL, z0, 0.6), (6 + d, 0.2, 0.12, z0 - 0.04, 0.5), (9 + d, 0.23, FL, z0, 0.1), (21, 0.2, FL, z0, 0))
    # the ball yanked back out from under a hand
    o["m_snatch"] = play(22, [("r", [(0, R0), (3, (-0.26, 0.36, 0.34)), (6, (-0.28, 0.34, 0.38))]), (8, (-0.32, 0.24)), ("r", [(11, (-0.36, 0.34, 0.0)), (15, (-0.35, 0.46, 0.06)), (21, R0)])], [H(4, -0.02, 0.38, 0.05, 0.50, -0.05, 0.05), H(10, 0, 0.36, -0.15, 0.20, 0.25, 0.06), H(15, 0, 0.40, -0.13, 0.12, 0.2, 0.04)], [(4, 0.36, -0.1, 0.05), (10, 0.0, 0.25, 0), (15, -0.06, 0.18, 0)], [(4, 0.1, -0.1, 0), (10, -0.05, 0.2, 0)], {"r": [(0, TOP, DN), (5, CUP, DN), (11, ((-0.5, 0.75, 0.4), (0.1, -0.7, 0.6)), DN), (17, TOP, DN)]}, {"l": [(0, OFF), (4, ((-0.20, 0.80, 0.36), *OFF[1:])), (11, OUT), (21, OFF)]}, right=hop(-0.08, 0), left=hop(0.08, 1))
    # back through his legs as he goes
    o["m_backtween"] = play(23, [("r", [(0, R0), (4, (-0.27, 0.36, 0.26)), (6, (-0.20, 0.28, 0.22))]), (8, (0.0, 0.0)), ("l", [(12, (0.28, 0.30, -0.10)), (16, (0.33, 0.44, 0.04)), (22, L0)])], [H(5, -0.02, 0.38, 0.02, 0.46, -0.15, 0.1), H(11, 0.03, 0.365, -0.14, 0.24, 0.3, -0.12), H(16, 0.02, 0.40, -0.12, 0.16, 0.2, -0.05)], [(5, 0.34, -0.18, 0.1), (11, 0.06, 0.28, -0.1), (16, 0.0, 0.15, 0)], [(5, 0.08, -0.15, 0), (11, -0.03, 0.18, 0)], {"r": [(0, TOP, DN), (5, ((-0.5, 0.7, 0.5), (0.4, -0.8, 0.3)), DN)], "l": [(12, ((-0.5, 0.75, 0.4), (0.1, -0.7, 0.6)), DN), (18, TOP, DN)]}, {"l": [(0, OFF), (5, OUT)], "r": [(10, LOW), (14, ((-0.24, 0.84, 0.30), *OFF[1:])), (22, OFF)]},
        right=plant((0, 0.2, FL, -0.08, 0), (6, 0.19, FL, -0.10, 0.2), (12, 0.21, FL, -0.12, 0.1), (22, 0.2, FL, -0.08, 0)), left=plant((0, 0.2, FL, 0.08, 0), (3, 0.18, 0.09, 0.16, 0), (6, 0.17, FL, 0.24, 0), (9, 0.17, FL, 0.22, 0.5), (13, 0.21, 0.12, 0.08, 0.5), (16, 0.22, FL, 0.06, 0), (22, 0.2, FL, 0.08, 0)))
    # ── going by him
    # a foot stuck at him, then gone the other side
    o["m_jab"] = play(22, [("r", [(0, R0), (5, (-0.27, 0.42, 0.06)), (10, (-0.27, 0.42, 0.07)), (12, (-0.32, 0.38, 0.16))]), (15, (-0.38, 0.34)), ("r", [(18, (-0.35, 0.36, 0.28)), (21, R0)])], [H(5, 0.09, 0.40, 0.0, 0.32, 0.18, -0.26), H(10, 0.08, 0.40, 0.0, 0.32, 0.18, -0.24), H(16, -0.09, 0.37, 0.02, 0.50, -0.18, 0.24)], [(5, 0.16, 0.26, -0.22), (10, 0.16, 0.24, -0.2), (16, 0.32, -0.2, 0.18)], [(5, 0.05, 0.18, 0), (10, 0.05, 0.18, 0), (16, 0.06, -0.15, 0)], {"r": [(0, TOP, DN), (12, TOP, DN)]}, {"l": [(0, OFF), (5, ((-0.28, 0.72, 0.32), *OFF[1:])), (15, OUT), (21, OFF)]},
        left=plant((0, 0.2, FL, 0.08, 0), (2, 0.24, 0.10, 0.14, 0), (5, 0.30, FL, 0.26, 0), (10, 0.30, FL, 0.26, 0), (13, 0.2, 0.11, 0.16, 0.3), (17, 0.12, FL, 0.28, 0), (21, 0.2, FL, 0.08, 0)))
    # shoved out ahead of him, all of him after it
    o["m_push"] = play(18, [("r", [(0, R0), (3, (-0.30, 0.48, 0.10)), (6, (-0.27, 0.46, 0.38))]), (9, (-0.26, 0.60)), ("r", [(13, (-0.29, 0.38, 0.42)), (17, R0)])], [H(3, 0, 0.36, -0.09, 0.38), H(8, 0, 0.40, 0.09, 0.62, 0.15, 0.05), H(13, 0, 0.40, 0.03, 0.50)], [(3, 0.12, -0.15, 0), (8, 0.36, 0.15, 0.05), (13, 0.26, 0, 0)], [(3, 0.0, -0.15, 0), (8, 0.1, 0.2, 0)], {"r": [(0, TOP, DN), (3, TOP, DN), (6, ((-0.05, 0.6, -0.8), (0, 0.3, 0.95)), DN), (13, TOP, DN)]}, {"l": [(0, OFF), (3, ((-0.24, 0.80, 0.30), *OFF[1:])), (9, ((-0.32, 0.64, -0.16), *OUT[1:])), (17, OFF)]},
        right=plant((0, 0.2, FL, -0.08, 0), (8, 0.18, FL, -0.24, 0.9), (13, 0.18, 0.12, -0.12, 0.8), (17, 0.2, FL, -0.08, 0)), left=plant((0, 0.2, FL, 0.08, 0), (4, 0.16, 0.16, 0.18, 0.1), (8, 0.15, FL, 0.32, 0), (13, 0.17, FL, 0.20, 0), (17, 0.2, FL, 0.08, 0)))
    # ── a knee up high, and the ball under it
    o["m_knee"] = play(22, [("r", [(0, R0), (5, (-0.44, 0.46, 0.20)), (7, (-0.36, 0.34, 0.26))]), (9, (-0.05, 0.22)), ("l", [(12, (0.29, 0.24, 0.16)), (16, (0.34, 0.36, 0.17)), (21, L0)])], [H(7, -0.08, 0.43, -0.08, 0.22, -0.15, 0.1), H(12, -0.06, 0.40, -0.04, 0.34, 0.12, -0.05)], [(7, 0.12, -0.05, 0.14), (12, 0.22, 0.12, 0.05)], [(7, 0.05, -0.1, 0), (12, 0.04, 0.1, 0)], {"r": [(0, TOP, DN), (6, ((-0.8, 0.6, 0.0), (0.5, -0.8, 0.2)), (-0.95, 0.1, -0.3))], "l": [(12, ((-0.6, 0.75, 0.1), (0.1, -0.5, 0.85)), DN), (18, TOP, DN)]}, {"l": [(0, OFF), (6, OUT)], "r": [(11, OUT), (16, OUT), (21, OFF)]},
        right=plant((0, 0.24, FL, -0.1, 0), (21, 0.24, FL, -0.1, 0)), left=plant((0, 0.2, FL, 0.08, 0), (3, 0.19, 0.12, 0.14, 0.4), (7, 0.17, 0.27, 0.24, 0.5), (11, 0.17, 0.27, 0.24, 0.5), (16, 0.19, 0.11, 0.14, 0.2), (19, 0.2, FL, 0.08, 0), (21, 0.2, FL, 0.08, 0)))
    # stands right up and pounds it up past his shoulder, as if he has all night
    o["m_sky"] = play(30, [("r", [(0, R0), (4, (-0.34, 0.40, 0.28))]), (7, (-0.40, 0.30)), ("r", [(12, (-0.42, 0.76, 0.22)), (15, (-0.41, 0.94, 0.18)), (18, (-0.41, 0.80, 0.21)), (20, (-0.37, 0.48, 0.25))]), (23, (-0.36, 0.28)), ("r", [(26, (-0.34, 0.34, 0.21)), (29, R0)])], [H(4, -0.03, 0.34, -0.02, 0.5), H(14, 0.04, 0.50, -0.03, -0.02, 0.1, -0.05), H(18, 0.02, 0.49, -0.02, 0.04), H(22, -0.04, 0.33, -0.02, 0.55, -0.1, 0.08)], [(4, 0.3, 0, 0.05), (15, -0.1, 0.1, -0.08), (22, 0.36, -0.1, 0.08)], [(15, -0.08, 0.1, 0), (22, 0.06, -0.08, 0)], {"r": [(0, TOP, DN)]}, {"l": [(0, OFF), (13, OUT), (20, OUT), (29, OFF)]}, look=((0, (0, 1.05, 5)), (14, (0, 1.25, 5)), (23, (0, 0.95, 5))))
    return o


# (the core move it stands in for, what the catalogue calls it)
NAMES = {
    "m_xlow": ("m_cross", "Low crossover"),
    "m_xwide": ("m_cross", "Wide crossover"),
    "m_shammy": ("m_cross", "Push out, snatch across"),
    "m_hop": ("m_hesi", "Hop hesitation"),
    "m_xdouble": ("m_inout", "Double crossover"),
    "m_half": ("m_inout", "Half spin and back"),
    "m_inoutlow": ("m_inout", "Low in and out"),
    "m_tweenlow": ("m_between", "Lunge between the legs"),
    "m_behindlow": ("m_behind", "Low behind the back"),
    "m_btbcross": ("m_behind", "Behind the back into a crossover"),
    "m_stutter": ("m_hesi", "Stutter step"),
    "m_lookoff": ("m_hesi", "Looks him off"),
    "m_snatch": ("m_back", "Snatch back"),
    "m_backtween": ("m_back", "Step back between the legs"),
    "m_jab": ("m_hesi", "Jab and go"),
    "m_push": ("m_hesi", "Push ahead"),
    "m_knee": ("m_between", "Under a raised knee"),
    "m_sky": ("m_hesi", "Stands up and pounds it high"),
}


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack
    from arcade_dribble_more import MORE, more

    o = {**make(), **more(sys.modules[__name__])}
    pack.write("nba-dribble", {k: dict(o[k], like=a, name=b) for k, (a, b) in {**NAMES, **MORE}.items()})
