"""Puts some arcade moves, made again, in the place of the old ones; every other move in the file stays byte for byte as it was
(build_arcade.py makes all of them again, an hour's work). blender -b --python swap.py -- tkGang2 …"""
import hashlib, inspect, os, re, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import astand, build, arcade, acore, atackle, grass, hits, settle, tackle
import numpy as np
from build import KEEP, bake

names = sys.argv[sys.argv.index("--") + 1 :]
ts = os.path.join(build.REPO, "src/components/rebuild/athlete/football-arcade-data.ts")
text = open(ts, encoding="utf8").read()
was = re.search(r'ARCADE_FILE = "(\w+)"', text)[1]
old = open(f"{build.OUT}/arcade-football-{was}.bin", "rb").read()
rows = [(m[1], int(m[2]), int(m[3]), m[4] or "") for m in re.finditer(r"^  (\w+): \[(\d+), (\d+)(, 1)?\],", text, re.M)]
ends = [r[2] for r in rows[1:]] + [len(old)]
assert all(a[2] < b for a, b in zip(rows, ends))


def packed(m, ground):
    q, h, c = bake(m, ground)
    f = build.thin(q, h, c, 0.052, 0.0055)
    v = q[f][:, KEEP]
    v = v * np.where(v[..., 3:] < 0, -1, 1)
    x = np.concatenate([np.round(v[..., :3] * 2047).reshape(len(f), -1), np.round(h[f] * 2000)], 1).astype(int)
    a, last, at = bytearray([len(f)]), np.zeros(x.shape[1], int), 0
    for j, g in enumerate(f):
        a += bytes([g - at, int(c[g])])
        at = g
        for e in x[j] - last:
            a += struct.pack("b", e) if -128 < e < 128 else struct.pack("<bh", -128, e)
        last = x[j]
    return len(q), bytes(a)


new = {}
for k in names:
    men = tackle.men(*hits.CORE[k]()) if k in hits.CORE else atackle.stop(k, tackle.men(*{**tackle.ALL, **atackle.ALL, **acore.ALL}[k]()))
    men = hits.reel(men, hits.LOOSE.get(k, hits.FAR)) if k[:2] == "tk" or k == "sack1" else men
    for i, m in enumerate(men):
        new[k + ("" if i == 0 else "bcd"[i - 1])] = packed(grass.clear(settle.kept(m, 1e9)), k in arcade.GR)
assert set(new) <= {r[0] for r in rows}, new.keys()
buf, out = b"", []
for (k, n, o, loop), e in zip(rows, ends):
    n, b = new.get(k, (n, old[o:e]))
    out.append(f"  {k}: [{n}, {len(buf)}{loop}],")
    buf += b
name = hashlib.sha1(buf).hexdigest()[:8]
os.remove(f"{build.OUT}/arcade-football-{was}.bin")
open(f"{build.OUT}/arcade-football-{name}.bin", "wb").write(buf)
body = iter(out)
text = re.sub(r"^  \w+: \[\d+, \d+(?:, 1)?\],", lambda _: next(body), text, flags=re.M).replace(was, name)
open(ts, "w", encoding="utf8", newline="\n").write(text)
print("swapped", *new, "bytes", len(old), "->", len(buf), name)
