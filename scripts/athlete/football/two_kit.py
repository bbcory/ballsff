"""Football chat 2's drawing kit: routes, catches, coverage, celebrations and before the game, for the arcade man
(docs/arcade-moves-catalog.md). A move is whole-body poses on a clock, as in act.py, but a man on the run keeps his feet:
they come down where a step says and stay there, and an arm no pose speaks for swings with his legs.

  Pose: everything act.py knows (h t b l r lf rf lp rp le re eye e), and al / ar = how much of that arm is posed (1) and how
  much of it is just running (0). Frames: 30 a second. +x his left, +z ahead. Lengths are heights."""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import quick
from act import *
from kit import flip
from solid import clear

OUT2 = os.path.join(REPO, "../source/football2/work")
EASE.setdefault("set", lambda u: u * u * (3 - 2 * u))
RUN = dict(h=(0, 0.50, 0.02), t=(0.26, 0, 0), b=(0.10, 0, 0), al=(0,), ar=(0,))
XD = dict(al=(1,), ar=(1,))
XS = dict(al=(4.0, 0.9), ar=(4.0, 0.9))


def draw(n, keys, vel=(2.4, 0.0), feet=None, tight=1.0, soft=1.0, knees=0.17, every=9.0, stance=5.4, wide=0.075, lift=None, push=0.8, yaw=0.0, start=(0, 0), swing=1.0, pump=1.0, loop=False, eyes=0.9, solid="big", touch=()):
    """keys = [(frame, pose)...]. feet = None: the poses say where his feet are (as in act.py; he is standing); or a plan of steps
    (side, on, off, out, ahead, turn), and he runs before and after it."""
    m = Man(n, *vel, yaw, start)
    D_ = {**DEF, **XD}
    if feet is not None:
        D_.update(RUN)
    ch, cur = {k: [] for k in D_}, dict(D_)
    for f, p in keys:
        assert set(p) <= set(D_) | {"L", "R", "e"}, set(p) - set(D_)
        # an arm that is given a place is posed
        q = dict(p)
        for a, s in (("l", "al"), ("r", "ar")):
            if a in p and s not in p:
                q[s] = (1,)
        cur = {**cur, **q}
        for k in D_:
            ch[k].append((f, np.array(cur[k], float), cur.get("e", "snap")))
    T = {}
    for k, ks in ch.items():
        if k in "pn":
            continue
        x = np.zeros((n, len(ks[0][1])))
        for i in range(n):
            j = max(0, sum(1 for a in ks if a[0] <= i) - 1)
            a = ks[j]
            if j + 1 == len(ks):
                x[i] = a[1]
            else:
                c = ks[j + 1]
                x[i] = a[1] + (c[1] - a[1]) * EASE[c[2]](np.clip((i - a[0]) / (c[0] - a[0]), 0, 1))
        f, z = {**SPRING, **XS}[k]
        T[k] = spring(x, f * tight, 1 - (1 - z) * soft, loop)
    if feet is None:
        base = act(n, [(f, {k: v for k, v in p.items() if k in ("p", "n", "e")}) for f, p in keys], vel if vel != (0, 0) else None, loop, soft, yaw, knees, tight, start=start)
        m.ank, m.pit, m.fyaw, m.c = base.ank, base.pit, base.fyaw, base.c
        for s in "pn":
            # up on his toes: the heel rises, the toes don't go under
            a = np.maximum(m.pit[s], 0)
            m.ank[s][:, 1] = np.maximum(m.ank[s][:, 1], ANK - TOE[1] * (np.cos(a) - 1) + TOE[2] * np.sin(a))
    else:
        m.steps(feet, stance, every, wide, lift, push)
    # hips turn with the leading leg, the chest against it
    hy = np.zeros(n)
    if feet is not None:
        L = {s: m.loc(m.ank[s]) for s in "pn"}
        dz = smooth((L["p"][:, 2] - L["n"][:, 2])[:, None], 0.7)[:, 0]
        hy = -np.clip(dz * 0.55, -0.32, 0.32) * swing
        low = smooth(np.clip((np.minimum(L["p"][:, 1], L["n"][:, 1]) - 0.055) / 0.05, 0, 1)[:, None], 1.0)[:, 0]
        T["h"][:, 1] += (low * 2 - 0.6) * 0.016 * swing
    m.h = T["h"].copy()
    m.q[:, 0] = mul(axis(Y, T["t"][:, 2] + hy), mul(axis(Z, T["t"][:, 1]), axis(X, T["t"][:, 0])))
    for b in ("spine", "chest"):
        m.q[:, I(b)] = mul(axis(Y, (T["b"][:, 2] - hy * 1.7) * 0.5), mul(axis(Z, T["b"][:, 1] * 0.5), axis(X, T["b"][:, 0] * 0.5)))
    m.legs(knees, 0.992)
    for s, a, f, q, o, w in (("p", "l", "lf", "lp", "le", "al"), ("n", "r", "rf", "rp", "re", "ar")):
        x = np.array([SGN[s], 1, 1])
        k = np.clip(T[w][:, 0], 0, 1)
        if k.min() < 0.999:
            runs_arm(m, s, pump)
        was = m.q.copy()
        m.arm(s, T[a] * x, norm(T[f] * x), norm(T[q] * x), T[o] * x)
        for c in ("clav", "arm", "fore", "twist", "hand"):
            i = I(c + s)
            m.q[:, i] = slerp(was[:, i], m.q[:, i], k)
    for f_, p in keys:
        for K_, s in (("L", "p"), ("R", "n")):
            if K_ in p:
                at_, fi, pa, el, a, b = p[K_]
                x = np.array([SGN[s], 1, 1])
                w = [(a - 4, 0), (a, 1), (b, 1), (b + 5, 0)] if a > 0 else ([(0, 1), (b, 1), (b + 5, 0)] if b < n else [(0, 1)])
                m.hand(s, [(0, tuple(np.array(at_) * x))], [(0, tuple(np.array(fi, float) * x))], [(0, tuple(np.array(pa, float) * x))], [(0, tuple(np.array(el, float) * x))], w)
    m.head([(i, tuple(T["eye"][i])) for i in range(n)], eyes)
    for j in range(6):
        calm(m, loop, 0.140 - 0.006 * j)
        if solid and j < 5:
            clear(m, solid, touch=touch)
    return m


HANDS = [[I(b + s) for b in ("clav", "arm", "fore", "twist", "hand")] for s in "pn"]


def calm(m, loop=False, most=0.140, tries=24):
    """No hand quicker than the eye can follow: where one is, that arm is eased over the frames round it (heights a frame at 60 a
    second; the game calls 0.16 a jump)."""
    n = m.n
    for c, s in zip(HANDS, "pn"):
        for _ in range(tries):
            _, W = fk(m.q, m.h)
            v = np.linalg.norm(np.diff(W[:, [I("hand" + s), I("fore" + s)]], axis=0), axis=2).max(1) / 2
            if v.max() <= most:
                break
            w = np.zeros(n)
            for i in np.flatnonzero(v > most):
                w = np.maximum(w, np.exp(-0.5 * ((np.arange(n) - i - 0.5) / 2.2) ** 2))
            q = m.q[:, c]
            a = np.concatenate([q[-1:] if loop else q[:1], q[:-1]])
            b = np.concatenate([q[1:], q[:1] if loop else q[-1:]])
            m.q[:, c] = slerp(q, slerp(a, b, 0.5), np.repeat((w * 0.55)[:, None], len(c), 1))
    return m


def runs_arm(m, s, big=1.0):
    """The arcade arm swing: elbow bent square, hand from his hip pocket to his chin, clear of pads and helmet."""
    x, n = SGN[s], m.n
    L = m.loc(m.ank[s])
    u = np.clip(-smooth(L[:, 2:3], 0.9)[:, 0] / 0.24 * big, -1.05, 1.05)
    f = (u + 1.05) / 2.1
    pos = np.stack([x * (0.262 - 0.055 * f), 0.60 + 0.27 * f**1.4 + 0.05 * (1 - f), -0.17 + 0.375 * f], 1)
    return m.arm(s, pos, np.stack([-x * 0.12 * np.ones(n), -0.30 + 1.15 * f, 0.9 - 0.4 * f], 1), [(0, (-x * 0.95, -0.1, 0.1))], [(0, (x * 0.8, -0.1, -0.75))])


# ── hands ───────────────────────────────────────────────────────────────────
def two(**k):
    """The same for the left arm as for the right (r, rf, rp, re, ar given)."""
    return {**k, **{("al" if a == "ar" else "l" + a[1:]): v for a, v in k.items() if a in ("r", "rf", "rp", "re", "ar")}}


FIST = dict(rf=(-0.1, 1, 0.1), rp=(-0.4, 0, 0.9), re=(1, 0, 0.1))
READY = two(r=(0.17, 0.70, 0.22), rf=(-0.05, 0.55, 0.85), rp=(-0.8, -0.35, 0.3), re=(1, -0.35, -0.35))
EASY = two(r=(0.29, 0.57, 0.08), rf=(0.15, -0.75, 0.6), rp=(-0.9, -0.3, 0), re=(1, 0.05, -0.5))
STAND = dict(h=(0, 0.485, 0), t=(0.12, 0, 0), b=(0.06, 0, 0), p=(0.165, ANK, 0.02, 0, 0.28), n=(0.165, ANK, -0.02, 0, 0.28), **EASY, eye=(0, 0.9, 5))


def P(base, **k):
    return {**base, **k}


# ── what comes out ──────────────────────────────────────────────────────────
def keep(clips, name):
    """For the bench and the checker (outside the repo): {name: man}."""
    os.makedirs(OUT2, exist_ok=True)
    r = lambda a, k=4: np.round(a, k).ravel().tolist()
    o = {}
    for k, m in clips.items():
        men = m if isinstance(m, list) else [m]
        assert all(np.isfinite(x["q"]).all() and np.isfinite(x["h"]).all() for x in men), k + " has two keys on one frame"
        o[k] = dict(n=len(men[0]["q"]), loop=bool(men[0].get("loop")), men=[dict(q=r(x["q"]), h=r(x["h"]), path=r(x["path"]), c=np.asarray(x["c"]).astype(int).tolist(), **({"ball": r(x["ball"])} if "ball" in x else {})) for x in men])
    json.dump(o, open(os.path.join(OUT2, name + ".json"), "w"))
    print("saved", name, len(o))
