"""How far each arm joint has to turn between a move and the ones he goes into it from and out of it to. Past about 150 degrees two turns
mix the long way round, through his body, and flip: the bar only ever cuts to one stance, so it does not see it.
turns.py offball defense …   lists the moves with a joint past the limit, worst first."""
import importlib, sys
from kit import *
import arcade

LIMIT = 150


def core():
    L = arcade.loops()
    S = arcade.stands()
    return {k: v for k, v in {**L, **S}.items() if k in ("a_walk", "a_jog", "a_run", "a_back", "a_side", "g_side", "guard", "idle")}


def apart(q, r):
    """The worst angle between any frame of one and any of the other, for each arm joint."""
    out = {}
    for s in "pn":
        for b in ARMS:
            i = ID[b + s]
            d = np.abs(np.asarray(q)[::2, i] @ np.asarray(r)[::3, i].T)
            out[b + s] = np.degrees(2 * np.arccos(np.clip(d, 0, 1))).max()
    return out


if __name__ == "__main__":
    C = core()
    for name in sys.argv[1:]:
        for k, (f, m) in importlib.import_module(name).P.moves.items():
            c = f()
            w = max(((v, b, o) for o, r in C.items() for b, v in apart(c["q"], r["q"]).items()), key=lambda x: x[0])
            if w[0] > LIMIT:
                print(f"{k:10s} {w[0]:4.0f} {w[1]:6s} against {w[2]}")
    w = max(((v, b, o, p) for o, r in C.items() for p, t in C.items() for b, v in apart(t["q"], r["q"]).items()), key=lambda x: x[0])
    print("(the core among itself:", *w, ")")
