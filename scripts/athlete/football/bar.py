"""The bar (docs/arcade-moves-catalog.md), measured. two_make.py runs it on every move it makes.
For each move: how fast the quickest joint goes (heights a frame at 60 a second: the game's own check calls 0.16 a jump),
how far a planted foot slides (heights a second), the deepest a hand or forearm goes into his trunk or helmet on a slight,
a big and a lineman's body, legs through each other, feet under the grass, the ball in his hands, the frames each part of
him stands dead still, and the move of the same group whose strongest pose is most like it."""
from solid import *

GAME = [0, 2, 4, 7, 9, 13, 15, 18, 19, 22, 23]  # the joints the game's own check follows
FAST, SLIDE, IN, LEGS, UNDER, ALIKE = 0.155, 0.25, 0.016, 0.050, -0.012, 0.045


def measure(m, two_hands=True):
    q, h, n = norm(m["q"]), m["h"], m["n"]
    G, W = fk(q, h)
    way = np.asarray(m.get("drawn", m["path"]))  # (where he goes and turns, though the game does it and not the move)
    w = rot(axis(Y, way[:, 2])[:, None], W) + np.stack([way[:, 0], 0 * h[:, 0], way[:, 1]], 1)[:, None]
    r = {}
    v = np.linalg.norm(np.diff(w[:, GAME], axis=0), axis=2) / 2
    i, j = np.unravel_index(v.argmax(), v.shape)
    r["fast"], r["fast_at"] = v.max(), f"{NM[GAME[j]]}@{i}"
    a = np.linalg.norm(np.diff(W[:, GAME], n=2, axis=0), axis=2) / 4 * 3600
    i, j = np.unravel_index(a.argmax(), a.shape)
    r["jerk"], r["jerk_at"] = a.max(), f"{NM[GAME[j]]}@{i + 1}"
    s = []
    for k, sd in enumerate("pn"):
        t = w[:, I("toe" + sd)]
        on = (m["c"] >> k & 1 > 0)
        on = on[1:] & on[:-1]
        d = np.linalg.norm(np.diff(t, axis=0)[:, [0, 2]], axis=1) * 30
        s += list(d[on])
    r["slide"] = float(np.mean(s)) if s else 0.0
    for b in ("slight", "big", "line"):
        deep, where = 0, ""
        for sd in "pn":
            for a, (p, rad) in enumerate(limb_points(G, W, sd)):
                e = np.linalg.norm(push(G, W, p, rad, b), axis=1)
                if e.max() > deep:
                    deep, where = e.max(), f"{'LR'[sd == 'n']}{a}@{e.argmax()}"
        r["in_" + b], r["at_" + b] = deep, where
    leg = lambda a, b: seg_gap(W[:, I(a + "p")], W[:, I(b + "p")], W[:, I(a + "n")], W[:, I(b + "n")])
    r["legs"] = min(leg("shin", "foot").min(), leg("foot", "toe").min() + 0.0)
    r["cross"] = min(seg_gap(W[:, I("foot" + a)], W[:, I("toe" + a)], W[:, I("shin" + b)], W[:, I("foot" + b)]).min() for a, b in ("pn", "np"))
    r["under"] = min((w[:, I("toe" + s), 1] - 0.014).min() for s in "pn")
    # stiff parts: longest run of frames each of hips, chest, head, hands hardly moves
    still = 0
    for b in ("hips", "chest", "head", "handp", "handn"):
        run = 0
        for x in np.linalg.norm(np.diff(W[:, I(b)], axis=0), axis=1) < 0.0007:
            run = run + 1 if x else 0
            still = max(still, run)
    r["still"] = still
    if m["ball"] is not None:
        B = m["ball"]
        on = B[:, 1] > -5
        gap = []
        for sd in "pn":
            c = W[:, I("hand" + sd)] * 0.45 + W[:, I("fing" + sd)] * 0.55
            gap.append(np.linalg.norm(c - B, axis=1))
        r["ball"] = np.minimum(*gap)[on].max() if on.any() else 0
        r["ball_in"] = max((np.linalg.norm(push(G, W, B, 0.036, "slight"), axis=1)[on]).max(), 0) if on.any() else 0
    J = [I(b) for b in ("chest", "head", "forep", "foren", "handp", "handn", "shinp", "shinn", "footp", "footn")]
    r["pose"] = (W[:, J] - W[:, [0]] + [0, 1, 0] * h[:, None, 1:2]).reshape(n, -1)
    return r


def fails(r):
    f = []
    if r["fast"] > FAST: f.append(f"fast {r['fast']:.3f} {r['fast_at']}")
    if r["jerk"] > 300: f.append(f"jerk {r['jerk']:.0f} {r['jerk_at']}")
    if r["slide"] > SLIDE: f.append(f"slide {r['slide']:.2f}")
    for b in ("slight", "big"):
        if r["in_" + b] > IN: f.append(f"in {b} {r['in_' + b]:.3f} {r['at_' + b]}")
    if r["in_line"] > IN * 2.2: f.append(f"in line {r['in_line']:.3f} {r['at_line']}")
    if min(r["legs"], r["cross"]) < LEGS: f.append(f"legs {r['legs']:.3f}/{r['cross']:.3f}")
    if r["under"] < UNDER: f.append(f"under {r['under']:.3f}")
    if r["still"] > 12: f.append(f"still {r['still']}")
    if r.get("ball", 0) > 0.095: f.append(f"ball off hand {r['ball']:.3f}")
    if r.get("ball_in", 0) > 0.02: f.append(f"ball in him {r['ball_in']:.3f}")
    return f


def report(M, group):
    """Every move of a group: its own numbers, and whether any frame of it is like no other move's (either way round)."""
    R = {k + ("" if i == 0 else "bcd"[i - 1]): m["r"] for k, v in M.items() for i, m in enumerate(v if isinstance(v, list) else [v])}
    S, SW = np.array([-1, 1, 1]), [0, 1, 3, 2, 5, 4, 7, 6, 9, 8]
    X = {k: r["pose"].reshape(-1, 10, 3).astype(np.float32) for k, r in R.items()}
    who = np.concatenate([[k] * len(x) * 2 for k, x in X.items()])
    every = np.concatenate([np.concatenate([x, (x * S)[:, SW].astype(np.float32)]) for x in X.values()])
    bad = 0
    for k, r in R.items():
        rest = np.flatnonzero(who != k)
        # (a frame at a time: all at once would not fit in the processor's own memory and be slower)
        others = every[rest]
        d = [np.sqrt(((others - x) ** 2).sum(2)).mean(1) for x in X[k]] if len(rest) else [np.array([9.0])] * len(X[k])
        own = np.array([e.min() for e in d])
        pk = int(own.argmax())
        near = who[rest[d[pk].argmin()]] if len(rest) else "-"
        f = fails(r)
        if own[pk] < ALIKE:
            f.append(f"like {near} {own[pk]:.3f}")
        bad += bool(f)
        ball = f" ball {r['ball']:.3f}/{r['ball_in']:.3f}" if "ball" in r else ""
        print(f"{k:10s} n{len(X[k]):3d} fast {r['fast']:.3f} jerk {r['jerk']:3.0f} slide {r['slide']:.2f} in {r['in_slight']:.3f}/{r['in_big']:.3f}/{r['in_line']:.3f} legs {min(r['legs'], r['cross']):.3f}{ball} still {r['still']:2d} best {pk:2d} own {own[pk]:.3f} {near:9s} {'OK' if not f else 'FAIL ' + '; '.join(f)}")
    print(f"{group}: {len(R) - bad} of {len(R)} pass")
