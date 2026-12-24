"""The people recorded for the movement library jog with their arms hanging: nearly straight, swinging like ropes. A man who runs
bends his elbows, more the faster he goes. Their own swing and timing are kept; only the elbow closes. Used by build.py, and
meant for any sport that uses the library. blender -b --python run_arms.py says how straight they are before and after."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *

# speed in heights a second, and the least his elbow is bent (degrees): strolling, jogging, running, flat out
WANT = np.array([(0.0, 12), (0.5, 20), (1.0, 48), (1.5, 74), (2.1, 88), (3.0, 97), (5.0, 100)], float)


def flex(q, h):
    """How far each elbow is bent, degrees: n × 2 (left, right)."""
    G, P = fk(q, h)
    out = []
    for s in "pn":
        u, v = norm(P[:, ID["fore" + s]] - P[:, ID["arm" + s]]), norm(P[:, ID["hand" + s]] - P[:, ID["fore" + s]])
        out.append(np.degrees(np.arccos(np.clip((u * v).sum(-1), -1, 1))))
    return np.stack(out, 1)


def bend(q, h, speed, arms="pn", low=None, some=1.0, least=0.0, back=0.30):
    """`low`: how much of a defender's crouch he is in (0…1): his arms are out for a reason. `some`: how much of it to do."""
    q = q.copy()
    n = len(q)
    want = np.maximum(np.interp(smooth(speed, 3), WANT[:, 0], WANT[:, 1]), least)
    if low is not None:
        want = want * (1 - low)
    G, P = fk(q, h)
    for s in arms:
        a, f, ha = ID["arm" + s], ID["fore" + s], ID["hand" + s]
        u, v = norm(P[:, f] - P[:, a]), norm(P[:, ha] - P[:, f])
        now = np.degrees(np.arccos(np.clip((u * v).sum(-1), -1, 1)))
        # rounded over: near what is wanted it eases, well past it nothing changes
        more = np.log1p(np.exp((want - now) / 9.0)) * 9.0 * some
        more = smooth(np.minimum(more, 95), 1.5)
        # the hinge: the way it bends already, or how an elbow does if it is straight
        r = norm(JP[f] - JP[a])
        own = rot(G[:, a], np.repeat(norm(np.cross(r, [0, 0, 1.0]))[None], n, 0))
        c = np.cross(u, v)
        k = np.clip((np.linalg.norm(c, axis=1) - 0.12) / 0.3, 0, 1)[:, None]
        ax = own * (1 - k) + c / np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-6) * k
        ax = norm(smooth(norm(ax - u * (ax * u).sum(1, keepdims=True)), 1.5))
        loc = rot(inv(G[:, a]), ax)
        q[:, f] = mul(axis(loc, np.radians(more)), q[:, f])
        # a bent arm carries its elbow a little back, or the hands would lead
        side = rot(inv(G[:, ID["clav" + s]]), rot(G[:, 0], np.repeat(np.array([[1.0, 0, 0]]), n, 0)))
        q[:, a] = mul(axis(side, np.radians(more * back)), q[:, a])
    return same_side(norm(q))


def library(L):
    """All of it: runners and joggers; a dribbler's free arm; nobody's dribbling hand."""
    q = L["q"].copy()
    for a, n, b in L["segs"]:
        s = slice(a, a + n)
        v = np.hypot(L["vel"][s][:, 0], L["vel"][s][:, 1])
        low = np.clip((0.475 - smooth(L["h"][s][:, 1], 4)) / 0.03, 0, 1) * np.clip((1.9 - v) / 0.5, 0, 1)
        if b == 0:
            q[s] = bend(q[s], L["h"][s], v, "pn", low)
        else:
            # the arm that hasn't got the ball is up in front of him, keeping his man off; the other one is never touched
            hand = np.sign(L["ball"][s])
            for side, mine in (("p", 1), ("n", -1)):
                k = np.clip(smooth((hand == mine).astype(float), 4) * 1.6 - 0.6, 0, 1)
                if k.max() > 0.05:
                    q[s] = bend(q[s], L["h"][s], v, side, None, 0.9 * k, 66, 0.12)
    return q


if __name__ == "__main__":
    _, L = shipped()
    q = library(L)
    v = np.hypot(L["vel"][:, 0], L["vel"][:, 1])
    who = np.concatenate([np.full(n, b) for _, n, b in L["segs"]])
    A, B = flex(L["q"], L["h"]), flex(q, L["h"])
    for lo, hi in ((0.5, 1), (1, 1.6), (1.6, 2.4), (2.4, 5)):
        k = (v >= lo) & (v < hi) & (who == 0)
        print(f"speed {lo}-{hi}: elbow bent {A[k].mean():.0f} -> {B[k].mean():.0f} degrees; nearly straight (under 35) {100 * (A[k] < 35).mean():.0f}% -> {100 * (B[k] < 35).mean():.0f}% of the time")
