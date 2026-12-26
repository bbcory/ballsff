"""Makes football's packs (docs/arcade-packs.md): blender -b --python build_packs.py -- jukes tackles (none named = all). The core has to be
built first: a pack names core moves its own stand in for."""
import hashlib, os, pickle, sys

sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")]
import astand

astand.make()
import arcade, atackle, grass, hits, pack, settle, tackle
from kit import *

CACHE = os.path.join(REPO, "../source/football/cache")
F = lambda *n: "".join(open(os.path.join(HERE_F, x), encoding="utf8").read() for x in n)
ground = lambda k: k in arcade.GR


def kept(k, f, src):
    p = os.path.join(CACHE, f"pk-{k}-{hashlib.sha1(src.encode()).hexdigest()[:12]}.pkl")
    if not os.path.exists(p):
        settle.store(p, f())
    return pickle.load(open(p, "rb"))


def make(name):
    M = __import__(f"pk_{name}")
    src = F(f"pk_{name}.py", *[f"pk_{name}_more.py"] * os.path.exists(os.path.join(HERE_F, f"pk_{name}_more.py")), "kit.py", "phys.py", "act.py", "amoves.py", "astand.py", "arcade.py", "atackle.py", "tackle.py", *["acore.py", "hits.py"] * (name == "tackles"))
    out = {}
    for k, (f, like, title) in M.MOVES.items():
        if f is None or getattr(f, "hit", False):
            g = f or {**tackle.ALL, **atackle.ALL}[k]
            men = kept(k, lambda: atackle.stop(k, tackle.men(*g())), src)
            if name == "tackles":
                men = hits.reel(men, hits.LOOSE.get(k, hits.FAR))
            ground_ = True
        elif getattr(f, "plain", False):
            # (Drawn with somebody else's kit, and right as it is.)
            m = kept(k, f, src + F("two_kit.py", "two_catches.py", "pk_runs.py", "pk_stars_runs.py"))
            m = {x: m[x] for x in ("q", "h", "c", "path", "v", "loop") if x in m}
            m.setdefault("path", np.zeros((len(m["q"]), 3)))
            m.update(like=like, name=title)
            out[k] = [m]
            continue
        else:
            f.__name__ = k
            r = kept(k, lambda: arcade.raw(f)(), src)
            men, ground_ = r if isinstance(r, list) else [r], getattr(f, "ground", False)
        men = [grass.clear(settle.kept(m)) for m in men]
        men[0].update(like=like, name=title, **({"ground": True} if ground_ else {}))
        for m in men[1:]:
            m["ground"] = ground_
        out[k] = men
    # (For clips.html, which shows moves by themselves: also those the pack won't take.)
    save(out, f"pk_{name}")
    pack.write(f"nfl-{name}", out)


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    for x in a or ["jukes", "line", "tackles"]:
        try:
            make(x)
        except settle.Later:
            print(f"pack {x}: more to do, run it again")
            break
