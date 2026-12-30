"""Weight. Two men are run at each other as drawn (kit.py), and from the hit on they are bodies: joints with mass, held
together, bumping into each other and the grass, while their muscles still try to hold the pose they were drawn in. Used for
tackles, falls and dives, so nobody passes through anybody and no two versions land the same."""
from kit import *

G9 = 5.3  # gravity, heights a second a second
PT = ["hips", "chest", "neck", "top", "armp", "armn", "forep", "foren", "handp", "handn", "thighp", "thighn", "shinp", "shinn", "footp", "footn", "toep", "toen"]
PI = {k: i for i, k in enumerate(PT)}
NP = len(PT)
TOP = np.array([0, 0.045, 0.012])
REST = np.array([JP[I("head")] + TOP if k == "top" else JP[I(k)] for k in PT])
MASS = np.array([14, 13, 5, 6, 4, 4, 2, 2, 1.2, 1.2, 8, 8, 4.5, 4.5, 1.6, 1.6, 0.6, 0.6])
RAD = np.array([0.078, 0.088, 0.062, 0.080, 0.066, 0.066, 0.032, 0.032, 0.022, 0.022, 0.066, 0.066, 0.042, 0.042, 0.038, 0.038, 0.013, 0.013])
RIGID = [("hips", "thighp"), ("hips", "thighn"), ("thighp", "thighn"), ("hips", "chest"), ("chest", "neck"), ("chest", "armp"), ("chest", "armn"), ("neck", "armp"), ("neck", "armn"), ("armp", "armn"), ("neck", "top"), ("armp", "forep"), ("armn", "foren"), ("forep", "handp"), ("foren", "handn"), ("thighp", "shinp"), ("thighn", "shinn"), ("shinp", "footp"), ("shinn", "footn"), ("footp", "toep"), ("footn", "toen")]
# (a, b, nearest, furthest) against how far apart they are on a man standing straight, or in heights if negative
LIMIT = [("thighp", "chest", 0.86, 1.08), ("thighn", "chest", 0.86, 1.08), ("armp", "thighp", 0.62, 1.07), ("armn", "thighn", 0.62, 1.07), ("armp", "thighn", 0.68, 1.06), ("armn", "thighp", 0.68, 1.06), ("hips", "neck", 0.74, 1.06), ("top", "armp", 0.72, 1.3), ("top", "armn", 0.72, 1.3), ("top", "chest", 0.72, 1.1),
         ("shinp", "toep", 0.86, 1.12), ("shinn", "toen", 0.86, 1.12), ("thighp", "footp", 0.34, 0.995), ("thighn", "footn", 0.34, 0.995), ("armp", "handp", 0.42, 0.99), ("armn", "handn", 0.42, 0.99)]
APART = [("footp", "footn", 0.075), ("shinp", "shinn", 0.088), ("handp", "hips", 0.115), ("handn", "hips", 0.115), ("handp", "chest", 0.115), ("handn", "chest", 0.115), ("forep", "hips", 0.11), ("foren", "hips", 0.11), ("shinp", "chest", 0.16), ("shinn", "chest", 0.16), ("handp", "top", 0.1), ("handn", "top", 0.1), ("shinp", "footn", 0.07), ("shinn", "footp", 0.07)]
SEG = [("thighp", "thighn", 0.076), ("hips", "chest", 0.086), ("armp", "armn", 0.074), ("chest", "neck", 0.090), ("neck", "top", 0.074), ("armp", "forep", 0.036), ("armn", "foren", 0.036), ("forep", "handp", 0.027), ("foren", "handn", 0.027), ("thighp", "shinp", 0.05), ("thighn", "shinn", 0.05), ("shinp", "footp", 0.036), ("shinn", "footn", 0.036), ("footp", "toep", 0.028), ("footn", "toen", 0.028)]


def colors(pairs):
    """Sets of links with nobody in two of them, so each set can be done at once."""
    sets = []
    for i, (a, b) in enumerate(pairs):
        for s in sets:
            if a not in s[1] and b not in s[1]:
                s[0].append(i)
                s[1].update((a, b))
                break
        else:
            sets.append(([i], {a, b}))
    return [np.array(s[0]) for s in sets]


def places(m):
    """The drawn man's joints in the world, frame by frame."""
    G, W = fk(m.q, m.h)
    a = np.stack([W[:, I("head")] + rot(G[:, I("head")], TOP) if k == "top" else W[:, I(k)] for k in PT], 1)
    return rot(axis(Y, m.yaw)[:, None], a) + np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1)[:, None]


def fit(a, b, w):
    """Turn and shift that lay points a on b."""
    w = w[:, None] / w.sum()
    ca, cb = (a * w).sum(0), (b * w).sum(0)
    U, _, V = np.linalg.svd(((a - ca) * w).T @ (b - cb))
    D = np.diag([1, 1, np.sign(np.linalg.det(V.T @ U.T))])
    return V.T @ D @ U.T, ca, cb


GP = [PI[k] for k in ("hips", "thighp", "thighn", "chest")]
GC = [PI[k] for k in ("chest", "neck", "armp", "armn", "hips")]
WP, WC = np.array([2, 2, 2, 1.0]), np.array([2, 2, 2, 2, 0.8])
UPPER = [PI[k] for k in ("neck", "top", "armp", "armn", "forep", "foren", "handp", "handn")]
LOWER = [PI[k] for k in ("thighp", "thighn", "shinp", "shinn", "footp", "footn", "toep", "toen")]


TRUNK = (("thighp", "thighn"), ("hips", "chest"), ("armp", "armn"), ("chest", "neck"))


def thicker(g):
    """The bars of a man `g` times as broad: the arcade's bodies are drawn far bigger than a plain man's bones say."""
    return np.array([g if (a, b) in TRUNK else 1 + (g - 1) * 0.6 if a[:5] == "thigh" else 1.0 for a, b, _ in SEG])


def roomy(men, girth, give=0.012, tries=8):
    """The drawn men, before they are bodies: while they are pinned to their paths nothing keeps them apart, and four who all come at one man were drawn into him and into each other.
    Each path is led aside by just as much as his trunk and thighs are in somebody's (the first, who has the ball, stays where he is), as long as both are up: on the grass they lie on each other."""
    use = [i for i, (a, b, _) in enumerate(SEG) if (a, b) in TRUNK or a[:5] == "thigh"]
    T = [places(m) for m in men]
    bars = [[(T[i][:, PI[SEG[u][0]]], T[i][:, PI[SEG[u][1]]], SEG[u][2] * thicker(girth[i])[u]) for u in use] for i in range(len(men))]
    n, off = men[0].n, np.zeros((len(men), men[0].n, 2))
    high = [np.clip((t[:, PI["hips"], 1] - 0.24) / 0.10, 0, 1) for t in T]
    for _ in range(tries):
        most = 0.0
        for i in range(len(men)):
            for j in range(i + 1, len(men)):
                deep = np.full(n, -9.0)
                for a, b, r in bars[i]:
                    for c, d, s in bars[j]:
                        o = np.zeros((n, 3))
                        o[:, [0, 2]] = off[j] - off[i]
                        deep = np.maximum(deep, r + s - gap(a, b, c + o, d + o))
                deep = np.maximum(deep - give, 0) * np.minimum(high[i], high[j])
                most = max(most, float(deep.max()))
                w = (T[j][:, PI["hips"]] - T[i][:, PI["hips"]])[:, [0, 2]] + off[j] - off[i]
                w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-6)
                if i:
                    off[i] -= w * deep[:, None] * 0.5
                off[j] += w * deep[:, None] * (0.5 if i else 1.0)
        if most < 0.004:
            break
    for m, o in zip(men[1:], off[1:]):
        # (What he needs at the worst of it he is given a few frames before and after, so his way is a curve and not a step aside.)
        r, w = 4, np.zeros((n, 2))
        P_ = np.pad(o, [(r, r), (0, 0)], "edge")
        for j in range(-r, r + 1):
            c = P_[r + j : r + j + n] * np.cos(j / (r + 1) * np.pi / 2)
            w = np.where((np.linalg.norm(c, axis=1) > np.linalg.norm(w, axis=1))[:, None], c, w)
        m.P = m.P + smooth(w, 1.5)
    return men


def gap(a, b, c, d):
    """How near the bars a-b and c-d come, frame by frame."""
    best = np.full(len(a), 9.0)
    for u in np.linspace(0, 1, 7):
        p = a + (b - a) * u
        t = np.clip(((p - c) * (d - c)).sum(1) / np.maximum(((d - c) ** 2).sum(1), 1e-9), 0, 1)[:, None]
        best = np.minimum(best, np.linalg.norm(p - c - (d - c) * t, axis=1))
    return best


def fight(men, free, hold=0.10, loose=None, grips=(), shoves=(), size=None, ground_mu=0.8, sub=8, body_mu=0.35, girth=None):
    """men = the drawn men (same length). free[i] = keys of how much of him is still on his drawn path (1 … 0).
    hold[i] = keys of how firmly he keeps his drawn shape. grips = (man, joint, other, joint, how close, from, to).
    shoves = (man, from, to, (x y z heights a second a second), joints or None). size = how heavy each is.
    girth = how much thicker than a plain man each is to the others (trunk; his thighs a little less)."""
    n, k = men[0].n, len(men)
    T = np.stack([places(m) for m in men], 1).reshape(n, k * NP, 3)
    free = [k1(f, n) for f in free]
    hold = [k1(h, n) for h in (hold if isinstance(hold, (list, tuple)) and isinstance(hold[0], (list, tuple, float)) and len(hold) == k else [hold] * k)]
    mass = np.concatenate([MASS * (size[i] if size else 1) for i in range(k)])
    W = 1 / mass
    rad = np.tile(RAD, k)
    d0 = lambda a, b: np.linalg.norm(REST[PI[a]] - REST[PI[b]])
    link = [(PI[a], PI[b], d0(a, b), d0(a, b), 1.0) for a, b in RIGID]
    link += [(PI[a], PI[b], lo * d0(a, b), hi * d0(a, b), 0.6) for a, b, lo, hi in LIMIT]
    link += [(PI[a], PI[b], lo, 9.0, 0.5) for a, b, lo in APART]
    L = [(a + i * NP, b + i * NP, lo, hi, s) for i in range(k) for a, b, lo, hi, s in link]
    cs = colors([(l[0], l[1]) for l in L])
    La, Lb = np.array([l[0] for l in L]), np.array([l[1] for l in L])
    Lo, Hi, Ls = (np.array([l[j] for l in L]) for j in (2, 3, 4))
    sa = np.array([[PI[a] + i * NP for a, _, _ in SEG] for i in range(k)])
    sb = np.array([[PI[b] + i * NP for _, b, _ in SEG] for i in range(k)])
    sr = np.array([r for _, _, r in SEG])
    wide = [sr * thicker(girth[i] if girth else 1.0) for i in range(k)]
    pairs = [(i, j) for i in range(k) for j in range(i + 1, k)]
    ia, ib = np.meshgrid(np.arange(len(SEG)), np.arange(len(SEG)), indexing="ij")
    A0, A1, B0, B1, RR = [], [], [], [], []
    for i, j in pairs:
        A0.append(sa[i][ia.ravel()]); A1.append(sb[i][ia.ravel()]); B0.append(sa[j][ib.ravel()]); B1.append(sb[j][ib.ravel()]); RR.append((wide[i][ia] + wide[j][ib]).ravel())
    if pairs:
        A0, A1, B0, B1, RR = map(np.concatenate, (A0, A1, B0, B1, RR))
    dt = 1 / 30 / sub
    x, prev = T[0].copy(), T[0] - (T[1] - T[0]) / sub
    out = [x.copy()]
    for f in range(1, n):
        for s in range(sub):
            t = f - 1 + (s + 1) / sub
            u = t - (f - 1)
            aim = T[f - 1] * (1 - u) + T[f] * u
            acc = np.zeros_like(x)
            acc[:, 1] -= G9
            for man, t0, t1, a, js in shoves:
                if t0 <= t <= t1:
                    q = [man * NP + PI[j] for j in js] if js else slice(man * NP, man * NP + NP)
                    acc[q] += np.array(a, float)
            v = (x - prev) * 0.997
            m = np.linalg.norm(v, axis=1, keepdims=True)
            v *= np.minimum(1, 5.0 * dt / np.maximum(m, 1e-9))
            prev = x
            x = x + v + acc * dt * dt
            for i in range(k):
                q = slice(i * NP, i * NP + NP)
                w = np.interp(t, np.arange(n), free[i])
                # his muscles: arms against his chest, legs against his hips, chest and hips against each other
                h = np.interp(t, np.arange(n), hold[i])
                X0, A0_ = x[q], aim[q]
                goal = X0.copy()
                for g, wg, js in ((GP, WP, LOWER + [PI["chest"]]), (GC, WC, UPPER + [PI["hips"]])):
                    R, ca, cb = fit(A0_[g], X0[g], wg)
                    goal[js] = (A0_[js] - ca) @ R.T + cb
                d = (goal - X0) * h
                d = still(X0, d)
                x[q] = X0 + d
                # (holding a shape takes effort, it doesn't throw him anywhere)
                prev[q] += d * 0.85
                if w > 0:
                    x[q] += (A0_ - x[q]) * (1 - (1 - w) ** 0.5 if w < 1 else 1.0)
                waist(x, prev, i * NP)
            for it in range(5):
                for c in cs:
                    a, b = La[c], Lb[c]
                    d = x[b] - x[a]
                    l = np.sqrt((d * d).sum(1)) + 1e-9
                    e = np.where(l < Lo[c], l - Lo[c], np.where(l > Hi[c], l - Hi[c], 0)) * Ls[c] / l / (W[a] + W[b])
                    d *= e[:, None]
                    x[a] += d * W[a, None]
                    x[b] -= d * W[b, None]
                for man, j, other, oj, near, t0, t1 in grips:
                    if t0 <= t <= t1:
                        a, b = man * NP + PI[j], other * NP + PI[oj]
                        d = x[b] - x[a]
                        l = np.linalg.norm(d)
                        if l > near:
                            d *= (l - near) / l / (W[a] + W[b]) * 0.5
                            x[a] += d * W[a]
                            x[b] -= d * W[b]
                if it % 2 == 0 and pairs:
                    p, d1, q_, d2 = x[A0], x[A1] - x[A0], x[B0], x[B1] - x[B0]
                    r = p - q_
                    a, e, ff = (d1 * d1).sum(1), (d2 * d2).sum(1), (d2 * r).sum(1)
                    c, b = (d1 * r).sum(1), (d1 * d2).sum(1)
                    den = a * e - b * b
                    s_ = np.where(den > 1e-9, np.clip((b * ff - c * e) / np.maximum(den, 1e-9), 0, 1), 0)
                    t_ = np.clip((b * s_ + ff) / np.maximum(e, 1e-9), 0, 1)
                    s_ = np.clip((b * t_ - c) / np.maximum(a, 1e-9), 0, 1)
                    d = p + d1 * s_[:, None] - q_ - d2 * t_[:, None]
                    l = np.sqrt((d * d).sum(1)) + 1e-9
                    hit = np.flatnonzero(l < RR)
                    for i in hit:
                        ws = np.array([1 - s_[i], s_[i], 1 - t_[i], t_[i]])
                        ix = [A0[i], A1[i], B0[i], B1[i]]
                        den_ = (ws * ws * W[ix]).sum()
                        push = d[i] / l[i] * (RR[i] - l[i]) * 0.45 / den_
                        dx = (ws * W[ix] * [1, 1, -1, -1])[:, None] * push
                        x[ix] += dx
                        prev[ix] += dx * 0.8
                        if it == 0:
                            # pads grip a little
                            vr = (ws[:2, None] * (x[ix[:2]] - prev[ix[:2]])).sum(0) - (ws[2:, None] * (x[ix[2:]] - prev[ix[2:]])).sum(0)
                            nn = d[i] / l[i]
                            vt = vr - nn * (vr @ nn)
                            x[ix] -= (ws * W[ix] * [1, 1, -1, -1])[:, None] * vt * 0.1 * body_mu / den_
                low = rad - x[:, 1]
                g = low > 0
                if g.any():
                    x[g, 1] += low[g]
                    tv = (x[g] - prev[g])[:, [0, 2]]
                    m = np.linalg.norm(tv, axis=1) + 1e-9
                    k_ = np.minimum(1, ground_mu * (low[g] + 0.00012) / m)
                    x[np.ix_(np.flatnonzero(g), [0, 2])] -= tv * k_[:, None]
                    # no bouncing off the grass
                    prev[g, 1] += (x[g, 1] - prev[g, 1]) * 0.7
        out.append(x.copy())
    out = np.stack(out).reshape(n, k, NP, 3)
    return [bones(m, out[:, i]) for i, m in enumerate(men)]


def waist(x, prev, o, most=0.85):
    """Shoulders only go so far round from the hips."""
    X0 = x[o : o + NP]
    Rp, Rc = fit(REST[GP], X0[GP], WP)[0], fit(REST[GC], X0[GC], WC)[0]
    r = Rc @ Rp.T
    a = np.arccos(np.clip((np.trace(r) - 1) / 2, -1, 1))
    if a <= most:
        return
    ax = np.array([r[2, 1] - r[1, 2], r[0, 2] - r[2, 0], r[1, 0] - r[0, 1]])
    if np.linalg.norm(ax) < 1e-6:
        return
    ax /= np.linalg.norm(ax)
    d = np.zeros((NP, 3))
    k = min(a - most, 0.5) * 0.3
    for js, t in ((UPPER, -k), (LOWER, k)):
        q = X0[js] - (X0[PI["chest"]] if t < 0 else X0[PI["hips"]])
        d[js] = rot(axis(ax, np.array(t)), q) - q
    d = still(X0, d)
    x[o : o + NP] += d
    prev[o : o + NP] += d * 0.9


def still(p, d):
    """Takes out of a change of shape whatever would move or turn all of him."""
    m = MASS[:, None]
    d = d - (d * m).sum(0) / MASS.sum()
    r = p - (p * m).sum(0) / MASS.sum()
    In = (MASS * (r * r).sum(1)).sum() * np.eye(3) - (r * m).T @ r
    w = np.linalg.solve(In + 1e-6 * np.eye(3), np.cross(r, d * m).sum(0))
    return d - np.cross(w, r)


def matq(R):
    from hoops import quat
    return quat(R)


def bones(m, X):
    """Joint places back to a man's turns, keeping the drawn man's hands, shoulders and feet where physics says nothing."""
    n = len(X)
    X = smooth(X, 0.55)
    q = m.q.copy()
    Rp = np.stack([fit(REST[GP], X[i][GP], WP)[0] for i in range(n)])
    Rc = np.stack([fit(REST[GC], X[i][GC], WC)[0] for i in range(n)])
    qp, qc = same_side(matq(Rp)[:, None])[:, 0], same_side(matq(Rc)[:, None])[:, 0]
    h = X[:, PI["hips"]].copy()
    q[:, 0] = qp
    half = slerp(qp, qc, 0.5)
    q[:, I("spine")] = mul(inv(qp), half)
    q[:, I("chest")] = mul(inv(half), qc)
    # head: where it has been thrown
    up = norm(X[:, PI["top"]] - X[:, PI["neck"]])
    r0 = norm(REST[PI["top"]] - REST[PI["neck"]])
    want = mul(between(rot(qc, r0), up), qc)
    nk = slerp(qc, want, 0.5)
    q[:, I("neck")] = mul(inv(qc), nk)
    q[:, I("head")] = mul(inv(nk), want)
    for s in "pn":
        q = limb(q, h, (I("thigh" + s), I("shin" + s), I("foot" + s)), X[:, PI["foot" + s]], pole_of(X, "thigh" + s, "shin" + s, "foot" + s, rot(qp, [0, 0, 1.0])), keep=False)
        G, W = fk(q, h)
        f, t = I("foot" + s), I("toe" + s)
        d = norm(X[:, PI["toe" + s]] - X[:, PI["foot" + s]])
        g = mul(between(rot(G[:, f], JP[t] - JP[f]), d), G[:, f])
        # sole to the grass if it is flat on it
        q[:, f] = mul(inv(G[:, I("shin" + s)]), g)
        q[:, t] = [0, 0, 0, 1]
        q = limb(q, h, (I("arm" + s), I("fore" + s), I("hand" + s)), X[:, PI["hand" + s]], pole_of(X, "arm" + s, "fore" + s, "hand" + s, rot(qc, [0, -0.3, -1.0])), keep=False)
    o = Man.__new__(Man)
    o.n, o.q, o.h, o.c = n, q, h, np.zeros(n, int)
    o.P, o.yaw = np.zeros((n, 2)), np.zeros(n)
    y = np.stack([X[:, PI["toep"], 1], X[:, PI["toen"], 1]], 1)
    o.X = X
    return o


def pole_of(X, a, b, c, other):
    A, B, C = X[:, PI[a]], X[:, PI[b]], X[:, PI[c]]
    d = norm(C - A)
    s = (B - A) - d * ((B - A) * d).sum(1, keepdims=True)
    l = np.linalg.norm(s, axis=1, keepdims=True)
    k = np.clip((l - 0.01) / 0.03, 0, 1)
    return smooth(norm(s) * k + norm(other) * (1 - k), 0.8)
