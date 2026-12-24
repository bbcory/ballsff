"""Unpacks the shipped football file the way the app does and compares every move with what was made."""
import os, re, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import *

ts = open(DATA, encoding="utf8").read()
b = open(f"{OUT}/football-{re.search(r'FILE = .(\w+)', ts)[1]}.bin", "rb").read()
bad = 0
for k, n, o in re.findall(r"^  (\w+): \[(\d+), (\d+)\],", ts, re.M):
    n, p = int(n), int(o)
    base, i = (k, 0) if k in moves else (k[:-1], " bc".index(k[-1]))
    q0, h0, c0 = bake(moves[base][0][i], moves[base][1])
    now, f, fr, val = np.zeros(len(KEEP) * 3 + 3), 0, [], []
    kept = b[p]; p += 1
    for _ in range(kept):
        f += b[p]; p += 2
        for j in range(len(now)):
            e = struct.unpack_from("b", b, p)[0]; p += 1
            if e == -128:
                e = struct.unpack_from("<h", b, p)[0]; p += 2
            now[j] += e
        fr.append(f); val.append(now.copy())
    val = np.array(val)
    q = np.zeros((n, NB, 4)); q[..., 3] = 1
    h = np.stack([np.interp(np.arange(n), fr, val[:, -3 + a] / 2000) for a in range(3)], 1)
    for j, bone in enumerate(KEEP):
        v = val[:, j * 3 : j * 3 + 3] / 2047
        Q = np.concatenate([v, np.sqrt(np.maximum(0, 1 - (v**2).sum(1)))[:, None]], 1)
        for g in range(n):
            a = max(0, np.searchsorted(fr, g, "right") - 1); z = min(a + 1, len(fr) - 1)
            u = (g - fr[a]) / max(1, fr[z] - fr[a])
            q[g, bone] = norm(Q[a] * (1 - u) + Q[z] * u * (-1 if Q[a] @ Q[z] < 0 else 1))
    q0 = q0.copy(); q0[:, [x for x in range(NB) if x not in KEEP]] = [0, 0, 0, 1]
    _, A = fk(q, h); _, B_ = fk(q0, h0)
    e = np.linalg.norm(A - B_, axis=2)
    if e.max() > 0.03:
        bad += 1
        print(k, "out by", round(e.max(), 3), "at", np.unravel_index(e.argmax(), e.shape)[0], NM[np.unravel_index(e.argmax(), e.shape)[1]])
print("moves off by more than 3% of his height:", bad)
