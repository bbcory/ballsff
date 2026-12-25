"""How thick the arcade football player is (measured from his mesh, two.html?fat=1) and what is inside what. Lengths in heights."""
from kit import *

# half widths: across, ahead, behind; from the hip joint, the spine joint and the chest joint, over how much of his height
BODY = {
    "slight": dict(hips=(0.083, 0.056, 0.054), spine=(0.084, 0.050, 0.050), chest=(0.104, 0.057, 0.068), thigh=0.046, shin=0.040),
    "big": dict(hips=(0.110, 0.079, 0.100), spine=(0.118, 0.083, 0.098), chest=(0.110, 0.070, 0.076), thigh=0.056, shin=0.044),
    # (what hands are kept clear of: between the two, about the widest man who runs and catches)
    "wide": dict(hips=(0.130, 0.095, 0.115), spine=(0.135, 0.095, 0.112), chest=(0.121, 0.081, 0.086), thigh=0.068, shin=0.050),
    "line": dict(hips=(0.150, 0.111, 0.130), spine=(0.152, 0.107, 0.127), chest=(0.134, 0.092, 0.097), thigh=0.080, shin=0.056),
}
SPAN = dict(hips=(-0.045, 0.069), spine=(0.0, 0.090), chest=(0.0, 0.125))
HEAD = (np.array([0, 0.052, -0.011]), np.array([0.066, 0.066, 0.083]))
R_FORE, R_HAND = 0.024, 0.024


def limb_points(G, W, s):
    """Down his forearm and hand: (places, how thick there)."""
    f, h, g = W[:, I("fore" + s)], W[:, I("hand" + s)], W[:, I("fing" + s)]
    d = norm(g - h)
    return [(f + (h - f) * 0.55, R_FORE), (f + (h - f) * 0.8, R_FORE), (h, R_HAND), (h + d * 0.035, R_HAND), (g, 0.020), (g + d * 0.035, 0.016)]


def push(G, W, p, r, body="big", soft=0.0):
    """How far point p (a frame each) with thickness r is inside his trunk or his helmet: the way out (n x 3). 0 = clear."""
    best = np.zeros_like(p)
    B = BODY[body]
    for b, (lo, hi) in SPAN.items():
        i = I(b)
        l = rot(inv(G[:, i]), p - W[:, i])
        x, zf, zb = B[b]
        z = np.where(l[:, 2] > 0, zf, zb) + r - soft
        X = x + r - soft
        k = np.sqrt((l[:, 0] / X) ** 2 + (l[:, 2] / z) ** 2)
        on = (k < 1) & (l[:, 1] > lo) & (l[:, 1] < hi)
        # (the way out goes round him, never up or down)
        flat = np.stack([l[:, 0] / X**2, 0 * k, l[:, 2] / z**2], 1)
        o = norm(np.where(np.linalg.norm(flat, axis=1, keepdims=True) < 1e-6, [0, 0, 1.0], flat))
        dep = (1 - k) * np.minimum(X, z)
        v = rot(G[:, i], o * dep[:, None])
        m = on & (dep > np.linalg.norm(best, axis=1))
        best[m] = v[m]
    for t in "pn":
        # his thighs, when he is down low
        A, Z_ = W[:, I("thigh" + t)], W[:, I("shin" + t)]
        d = Z_ - A
        u = np.clip(((p - A) * d).sum(1) / (d**2).sum(1), 0.12, 1)[:, None]
        o = p - A - d * u
        far = np.linalg.norm(o, axis=1)
        dep = B["thigh"] + r - soft - far
        v = o / np.maximum(far, 1e-6)[:, None] * np.maximum(dep, 0)[:, None]
        m = dep > np.maximum(np.linalg.norm(best, axis=1), 0)
        best[m] = v[m]
    i = I("head")
    l = rot(inv(G[:, i]), p - W[:, i]) - HEAD[0]
    R = HEAD[1] + r - soft
    k = np.linalg.norm(l / R, axis=1)
    o = norm(l / R**2)
    dep = np.maximum(0, 1 - k) * R.min()
    v = rot(G[:, i], o * dep[:, None])
    m = dep > np.linalg.norm(best, axis=1)
    best[m] = v[m]
    return best


def seg_gap(a, b, c, d):
    """Nearest the lines a-b and c-d come (a frame each)."""
    best = np.full(len(a), 9.0)
    for u in np.linspace(0, 1, 7):
        p = a + (b - a) * u
        t = np.clip(((p - c) * (d - c)).sum(1) / np.maximum(((d - c) ** 2).sum(1), 1e-9), 0, 1)[:, None]
        best = np.minimum(best, np.linalg.norm(p - c - (d - c) * t, axis=1))
    return best


def clear(m, body="big", soft=0.006, tries=3, touch=()):
    """Moves his hands out of his own trunk and helmet, smoothly, keeping how they are turned. touch = sides left alone."""
    for _ in range(tries):
        did = False
        for s in "pn":
            if s in touch:
                continue
            G, W = fk(m.q, m.h)
            o = np.zeros((m.n, 3))
            for p, r in limb_points(G, W, s):
                v = push(G, W, p, r, body, soft)
                o = np.where((np.linalg.norm(v, axis=1) > np.linalg.norm(o, axis=1))[:, None], v, o)
            if np.linalg.norm(o, axis=1).max() < 0.002:
                continue
            did = True
            # (Spread over the frames round it, so nothing jumps.)
            r, w = 4, np.zeros((m.n, 3))
            P_ = np.pad(o, [(r, r), (0, 0)], "edge")
            for j in range(-r, r + 1):
                c = P_[r + j : r + j + m.n] * np.cos(j / (r + 1) * np.pi / 2)
                w = np.where((np.linalg.norm(c, axis=1) > np.linalg.norm(w, axis=1))[:, None], c, w)
            w = smooth(w, 0.8) * 1.15
            f = I("fore" + s)
            a = W[:, I("arm" + s)]
            el = W[:, f] - (a + W[:, I("hand" + s)]) / 2
            m.q = limb(m.q, m.h, (I("arm" + s), f, I("hand" + s)), W[:, I("hand" + s)] + w, el + w * 0.5)
        if not did:
            break
    return m
