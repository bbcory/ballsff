"""Shared by the movement scripts here: the skeleton, the shipped recordings, and the turning maths (numpy only, so it runs
in Blender's own Python). Rotations are x y z w, lengths in heights, 30 frames a second."""
import json, os, re
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "../../.."))
RIG = json.load(open(os.path.join(HERE, "../make/rig.json")))
NM, PA, JP = RIG["names"], RIG["par"], np.array(RIG["joints"])
ID = {n: i for i, n in enumerate(NM)}
NB = len(NM)
TS = os.path.join(REPO, "src/components/rebuild/athlete/athlete-data.ts")


def norm(q):
    return q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-12)


def mul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def inv(q):
    return np.asarray(q) * [-1, -1, -1, 1]


def rot(q, v):
    q, v = np.asarray(q, float), np.asarray(v, float)
    t = 2 * np.cross(q[..., :3], v)
    return v + q[..., 3:] * t + np.cross(q[..., :3], t)


def axis(ax, a):
    a = np.asarray(a, float)[..., None] / 2
    ax = np.asarray(ax, float)
    ax = ax / np.linalg.norm(ax, axis=-1, keepdims=True)
    return np.concatenate([np.sin(a) * ax, np.cos(a)], -1)


def between(a, b):
    """The shortest turn that takes direction a to direction b."""
    a, b = norm(np.asarray(a, float)), norm(np.asarray(b, float))
    a, b = np.broadcast_arrays(a, b)
    return norm(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))


def slerp(a, b, t):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float))
    t = np.asarray(t, float)[..., None] if np.ndim(t) else t
    d = (a * b).sum(-1, keepdims=True)
    b = np.where(d < 0, -b, b)
    d = np.clip(np.abs(d), 0, 1)
    o = np.arccos(d)
    s = np.sin(o)
    k = s > 1e-4
    w0 = np.where(k, np.sin((1 - t) * o) / np.where(k, s, 1), 1 - t)
    w1 = np.where(k, np.sin(t * o) / np.where(k, s, 1), t)
    return norm(a * w0 + b * w1)


def smooth(x, s):
    """Gaussian along the first axis, ends mirrored."""
    if s <= 0 or len(x) < 3:
        return x
    r = max(1, int(3 * s))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    k /= k.sum()
    p = np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), "symmetric")
    return np.apply_along_axis(lambda c: np.convolve(c, k, "valid"), 0, p)


def fk(q, hip):
    """World turns and places of every joint. q: n × bones × 4, hip: n × 3."""
    n = len(q)
    G, X = np.zeros((n, NB, 4)), np.zeros((n, NB, 3))
    for i in range(NB):
        p = PA[i]
        if p < 0:
            G[:, i], X[:, i] = q[:, i], hip
        else:
            G[:, i] = mul(G[:, p], q[:, i])
            X[:, i] = X[:, p] + rot(G[:, p], JP[i] - JP[p])
    return G, X


def shipped():
    """(clips, library) as they were first shipped, before anything here touched them."""
    first = os.path.abspath(os.path.join(REPO, "../source/first"))
    kept = os.path.exists(first)
    src = open(os.path.join(first, "athlete-data.ts") if kept else TS, encoding="utf8").read()
    ver = re.search(r'version: "(\w+)"', src)[1]
    d = first if kept else os.path.join(REPO, "public/rebuild-data/athlete")
    mv = np.fromfile(f"{d}/moves-{ver}.bin", "<i2")
    clips = {}
    for m in re.finditer(r"^  (\w+): \{ n: (\d+), o: (\d+), v: \[([-\d.]+), ([-\d.]+)\], loop: (\w+)", src, re.M):
        n, o = int(m[2]), int(m[3])
        a = mv[o : o + n * (NB * 4 + 4)].reshape(n, -1).astype(float)
        clips[m[1]] = dict(q=norm(a[:, : NB * 4].reshape(n, NB, 4)), h=a[:, NB * 4 : NB * 4 + 3] / 1e4, c=a[:, -1].astype(int), v=(float(m[4]), float(m[5])), loop=m[6] == "true")
    L = src[src.index("LIBRARY = ") + 10 :].split(" as {")[0]
    L = json.loads(re.sub(r"(\w+):", r'"\1":', L))
    a = np.fromfile(f"{d}/match-{ver}.bin", "<i2").reshape(L["n"], L["size"]).astype(float)
    K = L["keep"]
    v = a[:, : len(K) * 3].reshape(-1, len(K), 3) / 32767
    q = np.zeros((L["n"], NB, 4))
    q[..., 3] = 1
    q[:, K, :3] = v
    q[:, K, 3] = np.sqrt(np.maximum(0, 1 - (v**2).sum(-1)))
    t = a[:, len(K) * 3 :]
    L.update(q=q, h=t[:, :3] / 1e4, vel=t[:, 3:5] / 3000, turn=t[:, 5] / 3000, c=t[:, 6].astype(int), ball=t[:, 7].astype(int), raw=a)
    return clips, L


SOLE = {"heel": np.array([0.0, -0.038, -0.03]), "ball": np.array([0.0, -0.036, 0.075])}


def feet(G, X):
    """For each foot (p, n): how far the sole is pitched (toes up +), rolled, and the height of heel and toe."""
    out = {}
    for s in "pn":
        f, t = ID["foot" + s], ID["toe" + s]
        d = JP[t] - JP[f]
        d = np.array([d[0], 0, d[2]])
        fw = rot(G[:, f], norm(d))
        side = rot(G[:, f], norm(np.cross([0, 1, 0], d)))
        heel = X[:, f] + rot(G[:, f], np.array([0, SOLE["heel"][1], 0]) + norm(d) * SOLE["heel"][2])
        out[s] = dict(pitch=np.degrees(np.arcsin(np.clip(fw[:, 1], -1, 1))), roll=np.degrees(np.arcsin(np.clip(side[:, 1], -1, 1))), yaw=np.degrees(np.arctan2(fw[:, 0], fw[:, 2])), heel=heel[:, 1], toe=X[:, t, 1])
    return out


def limb(q, hip, chain, to, pole=None, w=None, keep=True):
    """Bends a limb (upper, lower, end) so its end is at `to` (n × 3). It bends the way it already does, or towards `pole`
    (a direction, n × 3). `keep`: the end keeps the way it was turned in the world. `w`: how much, per frame."""
    a, b, e = chain
    G, X = fk(q, hip)
    old = q.copy()
    A, B, E = X[:, a], X[:, b], X[:, e]
    l1, l2 = np.linalg.norm(B - A, axis=1), np.linalg.norm(E - B, axis=1)
    d = to - A
    D = np.clip(np.linalg.norm(d, axis=1), np.abs(l1 - l2) * 1.05 + 1e-4, (l1 + l2) * 0.998)
    d = norm(d)
    side = pole if pole is not None else (B - A) - d * ((B - A) * d).sum(1, keepdims=True)
    side = norm(side - d * (side * d).sum(1, keepdims=True))
    c = (l1**2 + D**2 - l2**2) / (2 * l1 * D)
    kn = A + d * (l1 * c)[:, None] + side * (l1 * np.sqrt(np.maximum(0, 1 - c**2)))[:, None]
    end = A + d * D[:, None]
    ga = mul(between(B - A, kn - A), G[:, a])
    gb1 = mul(between(B - A, kn - A), G[:, b])
    gb = mul(between(rot(gb1, JP[e] - JP[b]), end - kn), gb1)
    q = q.copy()
    q[:, a] = mul(inv(G[:, PA[a]]), ga)
    q[:, b] = mul(inv(ga), gb)
    if keep:
        pe = gb if PA[e] == b else mul(gb, q[:, PA[e]])
        q[:, e] = mul(inv(pe), G[:, e])
    if w is not None:
        for i in (a, b, e):
            q[:, i] = slerp(old[:, i], q[:, i], w)
    return norm(q)


def same_side(q):
    q = q.copy()
    for i in range(1, len(q)):
        f = (q[i] * q[i - 1]).sum(-1) < 0
        q[i, f] *= -1
    return q
