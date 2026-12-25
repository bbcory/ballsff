"""The last thing done to every arcade move, so it stands up to the bar (scripts/athlete/bar.ts):
  feet   a foot counts as down only for as long as it really can stay where it is; then it doesn't move at all, and once it is up it is
         clear of the grass
  arms   wrists and forearms go round his trunk, thighs and helmet, sized for the biggest man, never through them
  snaps  nothing changes speed harder than the bar allows: only the frames that do are eased, the rest is left as drawn
Physics falls (own ground, no footfalls) keep their feet as they fell."""
import hashlib, os, pickle, time

from kit import *

CODE = open(os.path.abspath(__file__), "rb").read()

# (heights) how fast a joint may go in a frame of ours, and how much that may change from one frame to the next
FAST, HARD = 0.175, 0.078
# thickness of a big man in his gear: (joint, middle from it, half sizes across / up / deep)
LUMPS = [("chest", (0, 0.055, 0.0), (0.185, 0.115, 0.140)), ("spine", (0, 0.03, 0.005), (0.155, 0.11, 0.140)), ("hips", (0, -0.005, 0.0), (0.150, 0.10, 0.130)), ("head", (0, 0.055, 0.020), (0.105, 0.125, 0.135))]
THIGH = 0.110


def world(m):
    """Turns and places of his joints on the ground the move is made on."""
    G, W = fk(m["q"], m["h"])
    y = axis(Y, m["path"][:, 2])[:, None]
    return G, W, rot(y, W) + np.stack([m["path"][:, 0], 0 * m["path"][:, 0], m["path"][:, 1]], 1)[:, None]


def back(m, p):
    """A place on that ground, from where he is."""
    return rot(axis(Y, -m["path"][:, 2]), p - np.stack([m["path"][:, 0], 0 * m["path"][:, 0], m["path"][:, 1]], 1))


def pole(W, a, b, e, other):
    d = norm(W[:, e] - W[:, a])
    s = W[:, b] - W[:, a]
    s = s - d * (s * d).sum(1, keepdims=True)
    l = np.linalg.norm(s, axis=1, keepdims=True)
    k = np.clip((l - 0.008) / 0.03, 0, 1)
    return norm(norm(s) * k + other * (1 - k))


def runs(on):
    out, i = [], 0
    while i < len(on):
        if on[i]:
            j = i
            while j + 1 < len(on) and on[j + 1]:
                j += 1
            out.append((i, j))
            i = j
        i += 1
    return out


def feet(m, loop):
    n, c = len(m["q"]), np.asarray(m["c"]).astype(int).copy()
    fell = not c.any()
    for k, s in enumerate("pn"):
        f, t, th, sh = (I(x + s) for x in ("foot", "toe", "thigh", "shin"))
        on = (c >> k & 1) > 0
        # (Already been through here: the frames either side were left out last time.)
        if m.get("settled"):
            on = m["settled"][s]
        for go in range(2):
            G, W, P = world(m)
            to, toe = P[:, f].copy(), P[:, t]
            lift, keep = np.zeros(n), np.zeros(n, bool)
            if go == 0:
                for i, j in runs(on):
                    # the longest stretch in which it hardly moves
                    best = (0, i, i)
                    for a in range(i, j + 1):
                        for b in range(j, a, -1):
                            if b - a <= best[0]:
                                break
                            x = toe[a : b + 1][:, [0, 2]]
                            if np.linalg.norm(x - x.mean(0), axis=1).max() < 0.022:
                                best = (b - a, a, b)
                                break
                    if best[0] >= 2:
                        keep[best[1] : best[2] + 1] = True
                    elif len(runs(on)) == 1 and j - i > n * 0.7:
                        keep[i : j + 1] = True
                    on = keep
                (m.setdefault("down", {}))[s] = keep.copy()
            for i, j in runs(on):
                x = toe[i : j + 1].mean(0)
                to[i : j + 1, 0] += x[0] - toe[i : j + 1, 0]
                to[i : j + 1, 2] += x[2] - toe[i : j + 1, 2]
            # clear of the grass between
            for i in np.flatnonzero(~on) if not fell else ():
                near = min([abs(i - a) for a in np.flatnonzero(on)] or [9])
                lift[i] = max(0.0, min(0.052, 0.034 + 0.010 * near) - toe[i, 1])
            to[:, 1] += lift
            # and never through the other leg: the one in the air goes round it
            o = "n" if s == "p" else "p"
            side = rot(axis(Y, m["path"][:, 2]), rot(G[:, 0], [SGN[s], 0, 0]) * [1, 0, 1])
            gap = np.zeros(n)
            for a_, b_ in ((f, I("foot" + o)), (t, I("toe" + o)), (f, I("toe" + o)), (t, I("foot" + o)), (sh, I("shin" + o)), (f, I("shin" + o))):
                v = P[:, a_] - P[:, b_]
                flat = np.linalg.norm(v, axis=1)
                gap = np.maximum(gap, 0.105 - flat)
            gap = np.where(on, 0, np.maximum(gap, 0))
            if gap.max() > 0:
                g_ = np.convolve(np.pad(gap, 2, "wrap" if loop else "edge"), [0.15, 0.25, 0.3, 0.25, 0.15], "same")[2:-2]
                to += side * np.where(on, 0, np.maximum(gap, g_))[:, None]
            pl = pole(W, th, sh, f, rot(G[:, 0], [0, 0, 1.0]))
            m["q"] = limb(m["q"], m["h"], (th, sh, f), back(m, to), pl)
        # (The app goes by the nearest frame: the half frame before it is down and the one after must not count as down.)
        at_ = np.zeros(n, bool)
        for i, j in runs(on):
            a, b = i + (0 if i == 0 and not loop else 2 if j - i > 3 else 1), j - (0 if j == n - 1 and not loop else 1)
            if loop and i == 0 and j == n - 1:
                a, b = 0, n - 1
            at_[a : b + 1] = True
        c = np.where(at_, c | 1 << k, c & ~(1 << k))
    m["c"], m["settled"] = c, m.pop("down", {"p": np.zeros(n, bool), "n": np.zeros(n, bool)})
    return m


def arms(m, loop, sides="pn"):
    """Out along the shortest way until the skin is clear, and eased in and out of it."""
    n = len(m["q"])
    for go in range(3):
        G, W = fk(m["q"], m["h"])
        for s in sides:
            x, a = SGN[s], I("arm" + s)
            hand, fore = I("hand" + s), I("fore" + s)
            push = np.zeros((n, 3))
            for p, share in ((W[:, hand], 1.0), (W[:, fore] * 0.45 + W[:, hand] * 0.55, 1.5), (W[:, hand] * 0.2 + W[:, I("fing" + s)] * 0.8, 1.0), (W[:, hand] * -0.55 + W[:, I("fing" + s)] * 1.55, 1.0)):
                for b, mid, size in LUMPS:
                    j = I(b)
                    v = rot(inv(G[:, j]), p - W[:, j]) - mid
                    r = np.linalg.norm(v / size, axis=1)
                    into = np.clip(1 - r, 0, None)
                    # (Never through his back: forward or sideways, whichever is nearer.)
                    d = v / np.array(size) ** 2
                    d[:, 2] = np.where(d[:, 2] < 0, d[:, 2] * 0.4, d[:, 2]) + 1e-3
                    d[:, 0] += x * 2.0
                    d = norm(d)
                    out = rot(G[:, j], d) * (into * min(size) * share * 1.05)[:, None]
                    big = np.linalg.norm(out, axis=1) > np.linalg.norm(push, axis=1)
                    push[big] = out[big]
                for l in "pn":
                    A, B = W[:, I("thigh" + l)], W[:, I("shin" + l)]
                    u = np.clip(((p - A) * (B - A)).sum(1) / ((B - A) ** 2).sum(1), 0.12, 1)
                    q_ = A + (B - A) * u[:, None]
                    v = p - q_
                    e = np.linalg.norm(v, axis=1)
                    o_ = norm(v + 0.02 * rot(G[:, 0], [x * 1.0, 0.4, 0.6]))
                    out = o_ * (np.clip(THIGH - 0.02 * u - e, 0, None) * share)[:, None]
                    big = np.linalg.norm(out, axis=1) > np.linalg.norm(push, axis=1)
                    push[big] = out[big]
            # His elbow and the thick of his forearm: the hand stays where it is and the arm swings out about it.
            swing = np.zeros((n, 3))
            S_, E_, H_ = W[:, a], W[:, fore], W[:, hand]
            for p in (E_ * 0.95 + H_ * 0.05, E_ * 0.7 + H_ * 0.3):
                for b, mid, size in LUMPS[:3]:
                    j = I(b)
                    v = rot(inv(G[:, j]), p - W[:, j]) - mid
                    into = np.clip(1.10 - np.linalg.norm(v / size, axis=1), 0, None)
                    d = norm(v / np.array(size) ** 2 + [x * 4.0, 0, 1e-3])
                    out = rot(G[:, j], d) * (into * min(size) * 1.6)[:, None]
                    big = np.linalg.norm(out, axis=1) > np.linalg.norm(swing, axis=1)
                    swing[big] = out[big]
                for l in "pn":
                    A, B = W[:, I("thigh" + l)], W[:, I("shin" + l)]
                    u = np.clip(((p - A) * (B - A)).sum(1) / ((B - A) ** 2).sum(1), 0.12, 1)
                    v = p - A - (B - A) * u[:, None]
                    out = norm(v + 0.02 * rot(G[:, 0], [x * 1.0, 0.4, 0.3])) * np.clip(THIGH - 0.02 * u - np.linalg.norm(v, axis=1), 0, None)[:, None]
                    big = np.linalg.norm(out, axis=1) > np.linalg.norm(swing, axis=1)
                    swing[big] = out[big]
            if max(np.linalg.norm(push, axis=1).max(), np.linalg.norm(swing, axis=1).max()) < 0.004:
                continue
            pad = 6
            k = np.exp(-0.5 * (np.arange(-pad, pad + 1) / 2.2) ** 2)

            def eased(z):
                z = np.pad(z, ((pad, pad), (0, 0)), "wrap" if loop else "edge")
                return np.stack([(z[i : i + 2 * pad + 1] * k[:, None]).sum(0) / k.sum() for i in range(n)])

            soft = eased(push)
            d = norm(H_ - S_)
            r = E_ - S_
            r = r - d * (r * d).sum(1, keepdims=True)
            out = np.maximum(1, 0.03 / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6)) * r + eased(swing) * 1.5
            out = out - d * (out * d).sum(1, keepdims=True)
            # (Where the arm goes, wide enough for it: a straight arm has no elbow to swing.)
            stuck = np.linalg.norm(swing, axis=1, keepdims=True) * 0.5
            soft = soft + eased(swing) * np.clip(stuck / 0.02, 0, 0.5)
            # (Eased, but never less than it takes.)
            l = np.linalg.norm(push, axis=1, keepdims=True)
            ls = (soft * norm(push + 1e-9)).sum(1, keepdims=True)
            soft = soft + norm(push + 1e-9) * np.clip(l - ls, 0, None) * 0.8
            m["q"] = limb(m["q"], m["h"], (a, fore, hand), W[:, hand] + soft, np.where(np.linalg.norm(eased(swing), axis=1, keepdims=True) > 1e-4, norm(out), pole(W, a, fore, hand, rot(G[:, I("chest")], [x * 0.8, -0.3, -0.5]))))
    return m


PARTS = (("hand", 5), ("foot", 17), ("head", 1), ("fore", 5), ("shin", 17), ("fing", 5), ("toe", 17))


def snaps(m, loop, legs=True, trunks=True):
    """Eases only the frames where something is too sudden, and only the joints that make it so."""
    q, h = m["q"], m["h"]
    n = len(q)
    trunk, leg = [0, 1, 2, 3, 4], {s: [I(x + s) for x in ("thigh", "shin", "foot", "toe")] for s in "pn"}
    arm = {s: [I(x + s) for x in ("clav", "arm", "fore", "twist", "hand", "fing")] for s in "pn"}
    for go in range(45):
        _, W = fk(q, h)
        if loop:
            X = np.concatenate([W[-2:], W, W[:2]])
        else:
            X = np.concatenate([W[:1], W[:1], W, W[-1:], W[-1:]])
        v = np.linalg.norm(np.diff(X, axis=0), axis=-1)
        g = np.linalg.norm(np.diff(X, 2, axis=0), axis=-1)
        over = np.maximum(np.maximum(v[1:-2], v[2:-1]) / FAST, g[1:-1] / HARD)[:n]
        w = np.zeros((n, NB))
        for i in range(NB):
            nm = NM[i]
            e = np.clip((over[:, i] - 1) * 1.6, 0, 0.85)
            if e.max() <= 0:
                continue
            group = arm[nm[-1]] + ([2] if nm[:4] in ("hand", "fing") else []) if nm[:-1] in ("hand", "fing", "fore", "twist", "arm") else leg[nm[-1]] if nm[:-1] in ("foot", "toe", "shin") else trunk
            for j in group:
                w[:, j] = np.maximum(w[:, j], e * (0.4 if j == 2 and nm[:-1] in ("hand", "fing", "fore") else 1))
        if w.max() < 0.02:
            break
        if not legs:
            w[:, leg["p"] + leg["n"]] = 0
        if not trunks:
            w[:, trunk] = 0
        w = np.maximum(w, 0.6 * np.maximum(np.roll(w, 1, 0), np.roll(w, -1, 0)))
        if not loop:
            w[0] = w[-1] = 0
        a, b = np.roll(q, 1, 0), np.roll(q, -1, 0)
        q = q.copy()
        for j in np.flatnonzero(w.max(0) > 0):
            q[:, j] = slerp(q[:, j], slerp(a[:, j], b[:, j], np.full(n, 0.5)), w[:, j] * 0.6)
        hw = w[:, 0:1] * 0.6
        h = h * (1 - hw) + (np.roll(h, 1, 0) + np.roll(h, -1, 0)) / 2 * hw
    m["q"], m["h"] = q, h
    return m


HOLD = os.path.join(REPO, "../source/football/cache/settled")
BORN = []


def store(p, o):
    """Whole or not at all: a job stopped half way leaves nothing behind."""
    with open(p + ".part", "wb") as f:
        pickle.dump(o, f)
    os.replace(p + ".part", p)


class Later(Exception):
    """Out of time for one turn in the queue (TEAM.md): run it again and it goes on from here."""


def kept(m, budget=float(os.environ.get("BUDGET", 80))):
    """settle(), worked out once for each move as it is drawn."""
    os.makedirs(HOLD, exist_ok=True)
    BORN or BORN.append(time.time())
    k = hashlib.sha1(CODE + b"".join(np.ascontiguousarray(m[x]).tobytes() for x in ("q", "h", "c", "path"))).hexdigest()[:16]
    p = os.path.join(HOLD, k + ".pkl")
    if not os.path.exists(p):
        if time.time() - BORN[0] > budget:
            raise Later
        store(p, settle(m))
    with open(p, "rb") as f:
        o = pickle.load(f)
    return {**m, **{x: o[x] for x in ("q", "h", "c")}}


def rough(m, joints=("foot", "toe", "shin")):
    """The furthest any joint of his legs goes in one frame."""
    _, W = fk(m["q"], m["h"])
    return max(float(np.linalg.norm(np.diff(W[:, I(j + s)], axis=0), axis=-1).max()) for j in joints for s in "pn")


def settle(m, legs=True):
    m = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in m.items()}
    m["q"] = same_side(norm(m["q"]))
    loop = bool(m.get("loop"))
    was, before = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in m.items()}, rough(m)
    for go in range(3):
        m = arms(m, loop)
        m = snaps(m, loop, legs)
        if legs:
            m = feet(m, loop)
    # (His knees have been moved: round them once more, and only his arms eased after it.)
    for go in range(3):
        m = snaps(arms(m, loop), loop, False, False)
    # (Clear of him has the last word.)
    m = arms(m, loop)
    m["q"] = same_side(norm(m["q"]))
    m.pop("settled", None)
    # (It is there to make him smoother. A man folded up on the grass can come out worse: then his feet are left as they were.)
    if legs and rough(m) > max(before * 1.02, 0.2):
        return settle(was, False)
    return m
