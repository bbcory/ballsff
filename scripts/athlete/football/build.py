"""Makes football's own moves file (public/rebuild-data/athlete/football-<hash>.bin) and football-data.ts from carry.py,
tackle.py, receive.py, stand.py and line.py. Basketball's and the shared files are not touched. blender -b --python scripts/athlete/football/build.py
In the file each move is: how many frames are kept, then for each how many frames on it is, its planted feet, and how far the
turns of 23 joints and the hips have changed since the last one (a byte each, or 128 and two bytes). A frame that the ones
round it already say is left out; the app fills it in again (athlete.ts footballMoves)."""
import hashlib, os, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import carry, line, receive, stand, tackle

OUT = os.path.join(REPO, "public/rebuild-data/athlete")
DATA = os.path.join(REPO, "src/components/rebuild/athlete/football-data.ts")
KEEP = [i for i in range(NB) if not NM[i].startswith("fing")]


def bake(m, ground):
    """Which way he turns goes into his hips; for a move with its own ground, where he goes too."""
    q, h = m["q"].copy(), m["h"].copy()
    y = axis(Y, m["path"][:, 2])
    q[:, 0] = mul(y, q[:, 0])
    h = rot(y, h)
    if ground:
        h[:, [0, 2]] += m["path"][:, :2]
    # (The app keeps these in a number that turns over at 3.27: he would be thrown to the other side of the field.)
    assert np.abs(h).max() < 3.2, f"goes too far: {np.abs(h).max():.2f} heights"
    return same_side(norm(q)), h, m["c"]


def thin(q, h, c, a=0.045, d=0.005):
    """The fewest frames that still say it: no joint more than 2.6 degrees out, no hip more than half a percent."""
    n, keep, i = len(q), [0], 0
    while i < n - 1:
        j = i + 1
        while j + 1 < n and j + 1 - i <= 6:
            k = j + 1
            u = (np.arange(i + 1, k) - i) / (k - i)
            m = np.stack([norm(q[i] * (1 - x) + q[k] * np.where((q[i] * q[k]).sum(-1, keepdims=True) < 0, -1, 1) * x) for x in u])
            e = 2 * np.arccos(np.clip(np.abs((m * q[i + 1 : k]).sum(-1)), 0, 1)).max()
            p = np.abs(h[i][None] * (1 - u[:, None]) + h[k][None] * u[:, None] - h[i + 1 : k]).max()
            if e > a or p > d or (c[i + 1 : k + 1] != c[i]).any():
                break
            j = k
        keep.append(j)
        i = j
    return keep


def ordinary():
    moves = {k: ([v], False) for k, v in carry.make().items() if k != "run"}
    moves.update({k: (v, True) for k, v in tackle.make().items()})
    moves.update({k: (v, k in receive.GROUND) for k, v in receive.make().items()})
    moves.update({k: (v, False) for k, v in stand.make().items()})
    moves.update({k: (v, k in line.GROUND) for k, v in line.make().items()})
    return moves


def write(moves, kind="football", data_ts=DATA, more=""):
    buf, rows, o, full, kept = [], [], 0, 0, 0
    for k, (men, ground) in moves.items():
        for i, m in enumerate(men):
            q, h, c = bake(m, ground)
            f = thin(q, h, c)
            v = q[f][:, KEEP]
            v = v * np.where(v[..., 3:] < 0, -1, 1)
            x = np.concatenate([np.round(v[..., :3] * 2047).reshape(len(f), -1), np.round(h[f] * 2000)], 1).astype(int)
            a, was, at = bytearray([len(f)]), np.zeros(x.shape[1], int), 0
            for j, g in enumerate(f):
                a += bytes([g - at, int(c[g])])
                at = g
                for e in x[j] - was:
                    a += struct.pack("b", e) if -128 < e < 128 else struct.pack("<bh", -128, e)
                was = x[j]
            rows.append(f"  {k}{'' if i == 0 else 'bcd'[i - 1]}: [{len(q)}, {o}{', 1' if m.get('loop') else ''}],")
            kept += len(f)
            buf.append(a)
            o += len(a)
            full += len(q)
    data = b"".join(buf)
    name = hashlib.sha1(data).hexdigest()[:8]
    for f in os.listdir(OUT):
        if f.startswith(kind + "-"):
            os.remove(os.path.join(OUT, f))
    open(f"{OUT}/{kind}-{name}.bin", "wb").write(data)
    up = "FOOTBALL" if kind == "football" else "ARCADE"
    head = "Football's own moves" if kind == "football" else "Football's arcade moves"
    by = "build.py" if kind == "football" else "build_arcade.py"
    open(data_ts, "w", encoding="utf8", newline="\n").write(
        f"// Written by scripts/athlete/football/{by}. {head}: [frames, where in the file, 1 = goes round].\n"
        "// A two-man move is two of them on the same ground: the runner, then the tackler (b), then a second one (c).\n"
        f'export const {up}_FILE = "{name}";\n'
        + (f"/** Which joints the file holds. */\nexport const FOOTBALL_KEEP: readonly number[] = {KEEP};\n" if kind == "football" else "")
        + more
        + f"export const {up} = {{\n" + "\n".join(rows) + "\n} as const satisfies Record<string, readonly [number, number, 1?]>;\n"
        + ("export type FootballMove = keyof typeof FOOTBALL;\n" if kind == "football" else "export type ArcadeMove = keyof typeof ARCADE;\n"))
    print("moves", len(rows), "frames", full, "kept", kept, "bytes", len(data), name)


if __name__ == "__main__":
    write(ordinary())
