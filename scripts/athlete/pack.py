"""The catalogue's packs (docs/arcade-packs.md). Every owner's source file ends with

    import pack
    pack.write("nba-dribble", {"m_snatch": move, ...})

which makes public/rebuild-data/athlete/pack-nba-dribble-<hash>.bin and src/components/rebuild/athlete/packs/nba-dribble.ts.
Nobody writes either by hand, and nothing else is touched. (sys.path needs scripts/athlete in it. Runs in Blender's Python.)

A move is a dict, 30 frames a second, lengths in heights:
  q  frames x 25 joints x 4 (x y z w)     h  frames x 3, his hips      c  frames, 1 = left foot down + 2 = right foot down
  like   the core move shown until this pack has come (its marks, if it has any, mean the same as this one's)
  name   what the catalogue calls it, in plain words
  loop   goes round (default no)          v  how fast it carries him, (left, ahead) heights a second (loops for getting about)
  marks  the frames the game steers by    ball, grip  frames x 3 and frames x 2: the ball, and how much each hand has it
  hands  a hand shape (athlete.ts SHAPES)  tags  words for whoever picks: ["big", "guard", ...]
  go     frames x 2 (left, ahead) or x 3 (and how far the game has turned him): how the game carries him while he does it, if it
         does, so the bar can judge his feet. Football's comes from path by itself, unless ground. (Kept in scripts/athlete/go/:
         phones don't get it.) If the game turns him, the turn goes here and not into path, or he turns twice.
  path, ground   as football has them: path (left, ahead, turn) goes into his hips; ground = he moves over the grass by himself
Two or three men on the same ground: a list of them, the first with like and name. The others become <id>b and <id>c.
"""
import hashlib, json, os, re, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "anim"))
import numpy as np
from bodymath import NB, REPO, axis, mul, norm, rot, same_side

OUT = os.path.join(REPO, "public/rebuild-data/athlete")
SRC = os.path.join(REPO, "src/components/rebuild/athlete")
ROUND, FAR, BALL = 2047, 2000, 2000


def core(sport):
    """The sport's core moves: name -> how many marks it has (None: no marks)."""
    out = {}
    for f in ("arcade-moves-data.ts",) if sport == "nba" else ("football-arcade-data.ts", "football-arcade-data.ts"):
        p = os.path.join(SRC, f)
        if os.path.exists(p):
            for m in re.finditer(r"^  (\w+): [{\[](.*)$", open(p, encoding="utf8").read(), re.M):
                k = re.search(r"marks: \[([^\]]*)\]", m[2])
                out[m[1]] = len(k[1].split(",")) if k else None
    return out


def bake(m, ground):
    q, h = np.array(m["q"], float), np.array(m["h"], float)
    if "path" in m:
        y = axis([0, 1, 0], np.asarray(m["path"])[:, 2])
        q[:, 0] = mul(y, q[:, 0])
        h = rot(y, h)
        if ground:
            h[:, [0, 2]] += np.asarray(m["path"])[:, :2]
    return same_side(norm(q)), h, np.asarray(m["c"]).astype(int) & 3


def thin(q, h, c, a=0.026, d=0.003):
    """The fewest frames that still say it: no joint more than 1.5 degrees out, no hip more than a third of a percent."""
    n, keep, i = len(q), [0], 0
    while i < n - 1:
        j = i + 1
        while j + 1 < n and j + 1 - i <= 6:
            k = j + 1
            u = (np.arange(i + 1, k) - i) / (k - i)
            to = q[k] * np.where((q[i] * q[k]).sum(-1, keepdims=True) < 0, -1, 1)
            m = norm(q[i][None] * (1 - u[:, None, None]) + to[None] * u[:, None, None])
            e = 2 * np.arccos(np.clip(np.abs((m * q[i + 1 : k]).sum(-1)), 0, 1)).max()
            p = np.abs(h[i][None] * (1 - u[:, None]) + h[k][None] * u[:, None] - h[i + 1 : k]).max()
            if e > a or p > d or (c[i + 1 : k + 1] != c[i]).any():
                break
            j = k
        keep.append(j)
        i = j
    return keep


def steps(x):
    """Whole numbers as how far each row is from the last: a byte, or 128 and two."""
    a, was = [], np.zeros(x.shape[1], int)
    for row in x:
        a.append(b"".join(struct.pack("b", e) if -128 < e < 128 else struct.pack("<bh", -128, e) for e in (row - was).tolist()))
        was = row
    return a


def write(pack, moves):
    sport, group = pack.split("-", 1)
    ts = os.path.join(SRC, "packs", pack + ".ts")
    assert os.path.exists(ts), f"no such pack: {pack}. The names are in src/components/rebuild/athlete/packs/"
    have, bad, men = core(sport), [], []
    for other in os.listdir(os.path.dirname(ts)):
        if other.startswith(sport + "-") and other != pack + ".ts":
            for k in re.findall(r"^    (\w+): \"", open(os.path.join(os.path.dirname(ts), other), encoding="utf8").read(), re.M):
                have.setdefault(k, None)
                if k in moves:
                    bad.append(f"{k}: already in {other[:-3]}")
    base = core(sport)
    for k, m in moves.items():
        g = m if isinstance(m, (list, tuple)) else [m]
        f = g[0]
        if not re.fullmatch(r"[a-z]\w*", k):
            bad.append(f"{k}: a name is letters and numbers")
        if k in base:
            bad.append(f"{k}: a core move has that name")
        if f.get("like") not in base:
            bad.append(f"{k}: like = {f.get('like')!r} is not a core move")
        elif base[f["like"]] is not None and len(f.get("marks", ())) != base[f["like"]]:
            bad.append(f"{k}: {f['like']} has {base[f['like']]} marks, this has {len(f.get('marks', ()))}")
        elif any(f"{f['like']}{x}" not in base for x in "bc"[: len(g) - 1]):
            bad.append(f"{k}: {f['like']} has fewer men in it")
        if not f.get("name"):
            bad.append(f"{k}: needs a name for the catalogue")
        for i, x in enumerate(g):
            n = len(x["q"])
            if not 2 <= n <= 600 or len(x["h"]) != n or len(x["c"]) != n or not np.isfinite(np.asarray(x["q"])).all():
                bad.append(f"{k}: q, h and c must be whole and as long as each other (2 to 600 frames)")
            if any(not 0 <= y < n for y in x.get("marks", ())) or list(x.get("marks", ())) != sorted(x.get("marks", ())):
                bad.append(f"{k}: marks are frames of the move, in order")
            if np.abs(bake(x, f.get("ground", False))[1]).max() > 3.27:
                bad.append(f"{k}: he goes further than 3.27 heights, which is as far as the file can say")
            men.append((k + ("" if i == 0 else "bc"[i - 1]), f, x, bake(x, f.get("ground", False))))
    if bad:
        raise SystemExit("pack " + pack + ": not written\n  " + "\n  ".join(bad))
    # Joints nobody in the pack moves (football's fingers) are left out.
    keep = [j for j in range(NB) if any((1 - np.abs(b[0][:, j, 3]) > 1e-7).any() for *_, b in men)]
    data, head, like, ways = bytearray(), {}, [], {}
    for k, f, m, (q, h, c) in men:
        fr = thin(q, h, c)
        v = q[fr][:, keep]
        v = v * np.where(v[..., 3:] < 0, -1, 1)
        x = np.concatenate([np.round(v[..., :3] * ROUND).reshape(len(fr), -1), np.round(h[fr] * FAR)], 1).astype(int)
        r = dict(n=len(q), at=len(data), k=len(fr), name=f["name"] if m is f else "")
        at = 0
        for g, s in zip(fr, steps(x)):
            data += bytes([g - at, int(c[g])]) + s
            at = g
        if "ball" in m:
            r["ball"] = len(data)
            b = np.concatenate([np.round(np.clip(m["ball"], -1, 3) * BALL), np.round(np.asarray(m["grip"]) * 100)], 1).astype(int)
            data += b"".join(steps(b))
        go = m.get("go", np.asarray(m["path"])[:, :2] if "path" in m and not f.get("ground") else None)
        if go is not None and np.abs(go).max() > 0.02:
            go = np.asarray(go, float)
            ways[k] = np.round(go if go.shape[1] > 2 else np.c_[go, 0 * go[:, 0]], 4).tolist()
        if m.get("loop"):
            r["loop"] = 1
        if "v" in m:
            r["v"] = [round(float(y), 3) for y in m["v"]]
        for y in ("marks", "hands", "tags"):
            if y in m:
                r[y] = [int(e) for e in m[y]] if y == "marks" else m[y]
        head[k] = r
        like.append((k, f["like"] + k[len(k) - 1 :] if m is not f else f["like"]))
    j = json.dumps(dict(keep=keep, moves=head), separators=(",", ":"), ensure_ascii=False).encode()
    raw = struct.pack("<I", len(j)) + j + bytes(data)
    name = hashlib.sha1(raw).hexdigest()[:8]
    for f in os.listdir(OUT):
        if re.fullmatch(rf"pack-{pack}-\w+\.bin", f):
            os.remove(os.path.join(OUT, f))
    open(f"{OUT}/pack-{pack}-{name}.bin", "wb").write(raw)
    open(ts, "w", encoding="utf8", newline="\n").write(
        "// Written by scripts/athlete/pack.py. Each move, and the core move shown until this pack has come.\n"
        f'export default {{\n  file: "{name}",\n  bytes: {len(raw)},\n  like: {{\n' + "".join(f'    {k}: "{v}",\n' for k, v in like) + "  },\n};\n")
    d = os.path.join(HERE, "go")
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, pack + ".json"), "w", newline="\n").write("{\n" + ",\n".join(f'"{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in ways.items()) + "\n}\n")
    print(f"pack {pack}: {len(moves)} moves, {len(raw)} bytes ({len(raw) // max(1, len(moves))} each), {name}")
