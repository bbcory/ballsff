"""Puts the shipped recordings' feet right: soles flat where he stands, toes bending as he pushes off, each foot staying put
from landing to leaving. Used by build.py."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from bodymath import *

UPV = np.array([0.0, 1.0, 0.0])


def path(vel, turn, n, still=False):
    """Where he is and which way he faces at each frame, from his speed and turning (library) or a steady speed (loops)."""
    yaw = np.concatenate([[0], np.cumsum(turn[:-1]) / 30])
    c, s = np.cos(yaw), np.sin(yaw)
    w = np.stack([vel[:, 0] * c + vel[:, 1] * s, 0 * c, -vel[:, 0] * s + vel[:, 1] * c], 1)
    p = np.concatenate([[np.zeros(3)], np.cumsum((w[:-1] + w[1:]) / 60, 0)])
    return axis(UPV, yaw), p


def runs(on):
    e = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]])))
    return list(zip(e[::2], e[1::2]))


def steps(X, W, P, s, loop):
    """Which frames this foot is really down: low and still."""
    t = P + rot(W, X[:, ID["toe" + s]])
    if loop:
        v = np.linalg.norm((np.roll(t, -1, 0) - np.roll(t, 1, 0))[:, [0, 2]], axis=1) * 15
        v[0], v[-1] = v[1], v[-2]
    else:
        v = np.linalg.norm(np.gradient(t, axis=0)[:, [0, 2]], axis=1) * 30
    y = X[:, ID["toe" + s], 1]
    return (y < np.percentile(y, 10) + 0.02) & (v < 0.8)


def fix(q, h, c, vel, turn, loop=False, lock=True, ground=True):
    """q, hips, planted bits (kept as the app has them), speed (n × 2), turning (n)."""
    n = len(q)
    q, h = norm(q.copy()), h.copy()
    sp = np.hypot(vel[:, 0], vel[:, 1]).mean()
    W, P = path(vel, turn, n)
    on = [(c >> k & 1) > 0 for k in (0, 1)]
    pad = (lambda x, r: np.concatenate([x[-r:], x, x[:r]])) if loop else (lambda x, r: np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), "edge"))

    def soft(x, s):
        r = int(3 * s) + 1
        return smooth(pad(np.asarray(x, float), min(r, n)), s)[min(r, n) : min(r, n) + n]

    for k, s in enumerate("pn"):
        f, t = ID["foot" + s], ID["toe" + s]
        if on[k].sum() < 2:
            continue
        G, X = fk(q, h)
        fwd = JP[t] - JP[f]
        fwd = norm(np.array([fwd[0], 0, fwd[2]]))
        # the steady error: which way is up for this shoe, on average, while it is on the floor
        flat = on[k] & (np.abs(X[:, t, 1] - np.median(X[on[k], t, 1])) < 0.02)
        pitch = np.degrees(np.arcsin(np.clip(rot(G[:, f], fwd)[:, 1], -1, 1)))
        mid = flat & (pitch > np.percentile(pitch[flat], 55)) if flat.sum() > 5 else flat
        if not mid.any():
            mid = on[k]
        u = norm(rot(inv(G[mid, f]), UPV).mean(0))
        if sp > 1.5:
            # a runner lands on the front of his foot: only the sideways tip is a fault
            u = norm(u - fwd * (u @ fwd))
        q[:, f] = mul(q[:, f], between(UPV, u))
        G, X = fk(q, h)
        # what is left while it is down: roll to nothing, never heel-first into the floor
        w = np.clip(soft(on[k], 1.1) * 1.5, 0, 1)
        side = rot(G[:, f], np.cross(UPV, fwd))
        fw = rot(G[:, f], fwd)
        roll = np.arcsin(np.clip(side[:, 1], -1, 1))
        r1 = axis(fw, roll)
        test = rot(r1, side)[:, 1]
        r1 = np.where((np.abs(test) > np.abs(side[:, 1]) + 1e-6)[:, None], inv(r1), r1)
        lim = 0.45 * (1 - w) * np.tanh(roll / 0.45) / np.where(np.abs(roll) < 1e-6, 1, roll)
        g = slerp(np.array([0, 0, 0, 1.0]), r1, np.clip(1 - np.abs(lim), 0, 1))
        gf = mul(g, G[:, f])
        fw = rot(gf, fwd)
        p = np.arcsin(np.clip(fw[:, 1], -1, 1))
        # toes up more than a real heel strike allows, or toes through the floor
        want = np.clip(p, -1.2, np.where(on[k], 0.12, 0.42))
        want = p + soft(want - p, 0.8)
        gf = mul(axis(np.cross(fw, UPV), want - p), gf)
        q[:, f] = mul(inv(G[:, PA[f]]), gf)
        # toes stay on the floor as the heel comes up
        bend = np.clip(-want - 0.05, 0, 0.75) * np.clip(soft(on[k], 1.3) * 1.6, 0, 1)
        q[:, t] = axis(np.cross(fwd, UPV), bend)
        # heights and places
        G, X = fk(q, h)
        heel = X[:, f] + rot(G[:, f], np.array([0, -0.0415, 0]) + fwd * -0.03)
        front = X[:, t] + rot(G[:, f], np.array([0, -0.0135, 0]))
        low = np.minimum(heel[:, 1], front[:, 1])
        d = np.zeros((n, 3))
        if ground:
            d[:, 1] = np.where(on[k], -low, np.maximum(-low, 0))
            d[:, 1] = np.where(on[k], d[:, 1], np.maximum(d[:, 1], soft(np.where(on[k], d[:, 1], 0), 1.2)))
        if lock:
            b = P + rot(W, X[:, t])
            for i, j in runs(on[k]):
                m = (b[i:j] * np.hanning(j - i + 2)[1:-1, None]).sum(0) / np.hanning(j - i + 2)[1:-1].sum()
                e = rot(inv(W[i:j]), m - b[i:j])
                d[i:j, [0, 2]] = e[:, [0, 2]]
                for a, st, end in ((i, -1, e[0]), (j - 1, 1, e[-1])):
                    for z in range(1, 6):
                        x = a + st * z
                        x = x % n if loop else x
                        if not 0 <= x < n or on[k][x]:
                            break
                        d[x, [0, 2]] += end[[0, 2]] * (0.5 + 0.5 * np.cos(np.pi * z / 6))
        m = np.linalg.norm(d, axis=1, keepdims=True)
        d *= np.minimum(1, 0.07 / np.maximum(m, 1e-9))
        q = limb(q, h, (ID["thigh" + s], ID["shin" + s], f), X[:, f] + d)
        # as far as the leg reaches; what it could not reach, the ankle gives
    return same_side(norm(q)), h


def score(q, h, c, vel, turn):
    """Average edge-tip, sliding and height of planted feet."""
    G, X = fk(q, h)
    F = feet(G, X)
    W, P = path(vel, turn, len(q))
    a = []
    for k, s in enumerate("pn"):
        on = (c >> k & 1) > 0
        t = P + rot(W, X[:, ID["toe" + s]])
        for i, j in runs(on):
            if j - i > 1:
                a += [(abs(F[s]["roll"][x]), np.linalg.norm((t[min(x + 1, j - 1)] - t[max(x - 1, i)])[[0, 2]]) * 30 / max(1, min(x + 1, j - 1) - max(x - 1, i)), abs(min(F[s]["heel"][x], X[x, ID["toe" + s], 1] - 0.0135))) for x in range(i, j)]
    return np.mean(a, 0) if a else np.zeros(3)


if __name__ == "__main__":
    clips, L = shipped()
    A = B = np.zeros(3)
    N = 0
    for a, n, b in L["segs"]:
        s = slice(a, a + n)
        q, h = fix(L["q"][s], L["h"][s], L["c"][s], L["vel"][s], L["turn"][s])
        A, B, N = A + n * score(L["q"][s], L["h"][s], L["c"][s], L["vel"][s], L["turn"][s]), B + n * score(q, h, L["c"][s], L["vel"][s], L["turn"][s]), N + n
    print("library: tip (degrees), slide (heights a second), off the floor (heights)\n before", (A / N).round(4), "\n after ", (B / N).round(4))
