"""Pack nfl-jukes2: the runner's moves the game asks for that nfl-jukes doesn't have. What he is about to do, for the man in front of him
to read (cut: tall, shoulders swaying; power: pads down over the ball); two moves run together; a dead leg; a spin knocked out of him; a
stiff arm on a man at his knees; a hurdle with a hand on the man's back; and a dip in under a tackler. Each reads by its third frame:
contact comes at the end of the button's time. The ball is in his right arm, his left is the free one.
  python scripts/athlete/football/pk_jukes2.py [ids]     (Blender's own Python is enough)
  blender -b --python scripts/athlete/football/pk_jukes2.py --        first, for the two dives, which its physics lands"""
import os, sys

HERE_J = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE_J, os.path.join(HERE_J, "..")]
import astand
from act import *
from amoves import G, OPEN, carry_, stiff
import pk_jukes
from pk_jukes import SIDE, TUCK2, W_AIR, over

pk_jukes.MOVES = MOVES = {}
both, one = pk_jukes.both, pk_jukes.one
PUSH = dict(lf=(0.0, 0.95, 0.25), lp=(0.45, -0.25, 0.4), le=(0.7, -0.6, -0.2))
TWO = dict(l=(0.055, 0.745, 0.28), **TUCK2)


# ── what he is about to do ──────────────────────────────────────────────────
@one("juke5L", "About to cut: up tall, shoulders swaying")
def cueCut():
    k = lambda x, e="hit": dict(e=e, h=(0.05 * x, 0.475, -0.01), t=(0.05, -0.30 * x, 0.12 * x), b=(-0.02, -0.26 * x, 0.18 * x), l=(0.42, 0.80 + 0.06 * x, 0.06), eye=(1.6 * x, 0.95, 5))
    return carry_(22, [(0, 2.1), (4, 1.8), (16, 1.9), (21, 2.2)], [(0, 0), (3, 0.5), (8, -0.5), (13, 0.4), (18, 0)], [("n", 0, 4, 0.10, 0.02), ("p", 5, 9, 0.10, 0.02), ("n", 10, 14, 0.10, 0.02), ("p", 15.5, 20, 0.04, 0.0)],
                  [(0, G()), (3, G(**{**k(1), **OPEN})), (8, k(-1, "io")), (13, k(0.8, "io")), (19, G(e="io")), (21, {})], every=5)


@one("truck2", "About to run him over: pads down, both arms on it")
def cuePower():
    k = lambda x: dict(e="io", h=(0.015 * x, 0.40, 0.03), t=(0.74, 0.06 * x, 0.10 * x), b=(0.26, 0, 0.05 * x))
    return carry_(22, [(0, 2.0), (4, 1.6), (15, 1.6), (21, 2.0)], 0.0, [("p", 0, 3.6, 0.12, 0.0), ("n", 5.4, 9, 0.12, 0.0), ("p", 10.8, 14.4, 0.12, 0.0), ("n", 16.2, 20.4, 0.04, 0.0)],
                  [(0, G()), (3, G(**{**k(1), "e": "hit"}, **TWO, eye=(0, 0.72, 4))), (8, k(-1)), (13, k(1)), (19, G(e="io")), (21, {})], every=7)


# ── two at once ─────────────────────────────────────────────────────────────
def turned(n, d, t0, T, keys, plan, v, side, lift=0.07, late=2.0):
    """A whole turn from frame t0 to T, head round last."""
    yaw = np.array([d * 2 * np.pi * ease((i - t0) / (T - t0)) for i in range(n)], float)
    hd = np.clip([d * 2 * np.pi * ease((i - t0 - late) / (T - t0 - late)) - yaw[i] for i in range(n)], -0.9, 0.9)
    return carry_(n, v, side, plan, keys, yaw=yaw, lift=lift, look=[(i, (5 * np.sin(hd[i]), 0.88, 5 * np.cos(hd[i]))) for i in range(n)])


@both("spin1", "Juke into a spin")
def spin6(d, a, b, A, B):
    # sold hard the wrong way, and the whole of him unwinds out of it
    return turned(29, d, 4.8 if d > 0 else 4.8, 19.8 if d > 0 else 20.4, [(0, G()), (4, G(e="io", h=(-0.11 * d, 0.38, 0.01), t=(0.34, 0.46 * d, -0.30 * d), b=(0.06, 0.24 * d, -0.16 * d), l=(0.35, 0.76, 0.18) if d > 0 else (0.31, 0.74, 0.19), **OPEN)), (6.5, dict(e="io", h=(-0.08 * d, 0.38, 0), t=(0.34, 0.38 * d, -0.20 * d))),
        (11.5, dict(e="io", h=(0, 0.405, 0), t=(0.34, -0.06 * d, 0.18 * d), b=(0.12, 0, 0.2 * d), l=(0.27, 0.74, 0.19) if d > 0 else (0.17, 0.66, 0.16), lf=(0.2, 0.3, 0.9), lp=(-0.6, -0.6, 0.2), le=(0.9, -0.3, -0.2) if d > 0 else (0.5, -0.8, -0.3))), (15, dict(e="io", h=(0, 0.43, 0))), (21.5, dict(e="io", t=(0.46, 0, 0), l=(0.33, 0.62, -0.10), **OPEN)), (27, G(e="io")), (28, {})],
        [(a, 0, 5.2, 0.20, 0.04, 0.1 * d), (b, 9.0, 13.2, 0.14, 0.0, 0.5 * d), (a, 15.6, 19.8, 0.08, 0.02, 0.1 * d), (b, 22, 26.4, 0.0, 0.0)], [(0, 1.9), (5, 1.2), (12, 1.4), (19, 1.8), (28, 2.3)], [(0, 0), (3, 1.2 * d), (6, 1.5 * d), (11, 0.7 * d), (19, 0), (28, 0)])


@both("spin1", "Stiff arm into a spin")
def spin7(d, a, b, A, B):
    # a hand on him first, and he rolls off the end of it
    return turned(29, d, 5.4, 19.0, [(0, G()), (3, G(e="hit", h=(-0.05, 0.415, 0.01), t=(0.24, 0.28, 0.12), b=(0.04, 0.12, 0.16), l=(0.47, 0.87, 0.24), **PUSH)), (6, dict(e="io", h=(-0.06, 0.40, 0), t=(0.28, 0.32, 0.12))),
        (10, dict(e="snap", h=(0, 0.405, 0), t=(0.34, -0.10 * d, 0.22 * d), b=(0.12, 0, 0.2 * d), l=(0.25, 0.72, 0.18), lf=(0.2, 0.3, 0.9), lp=(-0.6, -0.6, 0.2), le=(0.9, -0.3, -0.2))), (15, dict(e="io", h=(0, 0.43, 0))), (20, dict(e="snap", t=(0.46, 0, 0), l=(0.33, 0.62, -0.10), **OPEN)), (27, G(e="io")), (28, {})],
        [(a, 0, 5.2, 0.12, 0.03, 0.1 * d), (b, 9.0, 13.2, 0.14, 0.0, 0.5 * d), (a, 15.6, 19.8, 0.08, 0.02, 0.1 * d), (b, 22, 26.4, 0.0, 0.0)], [(0, 1.9), (5, 1.3), (12, 1.4), (19, 1.8), (28, 2.2)], [(0, 0), (6, 0.5 * d), (12, 0.6 * d), (19, 0), (28, 0)])


@both("juke6", "Hesitation, then the cut")
def juke13(d, a, b, A, B):
    # stands right up as if it were over, hand up to stop the world, and slashes across under it
    return carry_(26, [(0, 1.7), (4, 0.8), (8, 0.9), (13, 1.8), (25, 2.5)], [(0, 0), (4, -0.3 * d), (8, 1.6 * d), (11, 2.2 * d), (15, 0.6 * d), (19, 0), (25, 0)], [(b, 0, 3.4, 0.08, 0.05), (a, 5.0, 11.2, 0.24, 0.04, 0.05 * d), (b, 14, 18, 0.06, 0.04, 0.2 * d)],
                  [(0, G()), (3, G(e="hit", h=(0, 0.525, -0.03), t=(-0.10, 0, -0.06 * d), b=(-0.08, 0, 0), l=(0.40, 1.02, 0.12), lf=(0.2, 0.9, 0.35), lp=(0, -0.3, 0.95), le=(0.8, -0.4, -0.2), eye=(0, 1.0, 5))), (6, dict(e="io")),
                   (10, dict(e="hit", h=(0.05 * d, 0.36, 0.02), t=(0.50, -0.52 * d, 0.36 * d), b=(0.14, -0.18 * d, 0.28 * d), l=(0.40, 0.66, 0.02) if d > 0 else (0.40, 0.86, -0.02), **OPEN, eye=(3 * d, 0.75, 4))), (13, dict(e="io")), (17, dict(e="snap", h=(0, 0.42, 0.04), t=(0.60, -0.16 * d, 0.1 * d), l=(0.29, 0.62, -0.20))), (24, G(e="io")), (25, {})])


@both("spin2", "Shoulder into him, and round")
def spin8(d, a, b, A, B):
    # stops him with the pads and goes round him before he has got hold
    return turned(29, d, 5.6, 19.4, [(0, G()), (3, G(e="hit", h=(0, 0.39, 0.05), t=(0.72, -0.06 * d, -0.30 * d), b=(0.24, 0, -0.22 * d), **{**TWO, "l": (0.06, 0.755, 0.28)})), (6, dict(e="io")),
        (10, dict(e="snap", h=(0, 0.39, -0.01), t=(0.55, 0, 0.18 * d), b=(0.22, 0, 0.12 * d))), (20.5, dict(e="io", h=(0, 0.445, 0.02), t=(0.40, 0, 0), b=(0.10, 0, 0), l=(0.33, 0.70, -0.04), **OPEN)), (27, G(e="io")), (28, {})],
        [(a, 0.4, 5.2, 0.14, 0.03, 0.1 * d), (b, 9.0, 13.0, 0.17, 0.0, 0.5 * d), (a, 15.8, 19.8, 0.12, 0.02, 0.1 * d), (b, 22.4, 26.4, 0.02, 0.0)], [(0, 1.8), (4, 1.2), (8, 1.2), (15, 1.6), (28, 2.2)], [(0, 0), (6, 0.2 * d), (12, 0.8 * d), (19, 0), (28, 0)])


# ── and by themselves ───────────────────────────────────────────────────────
@both("juke3", "Dead leg, left behind him")
def juke12(d, a, b, A, B):
    # leans right away over one foot with the other leg dangling out behind it, and whips it through
    f = [(0, (B * 0.08, 0.10, -0.12)), (4, (B * 0.30, 0.13, -0.10)), (8, (B * 0.32, 0.15, -0.06)), (12, (B * 0.12, 0.09, 0.14)), (25, (B * 0.05, 0.1, 0.1))]
    return carry_(26, [(0, 1.7), (3, 0.8), (7, 0.8), (12, 1.5), (25, 2.4)], [(0, 0), (3, 1.0 * d), (7, 1.7 * d), (11, 1.4 * d), (16, 0.1 * d), (25, 0)], [(a, 1.4, 6.4, 0.14, 0.03, 0.05 * d), (b, 13, 17.0, 0.08, 0.05, 0.1 * d)],
                  [(0, G()), (4, G(e="hit", h=(-0.10 * d, 0.40, 0.0), t=(0.18, 0.46 * d, 0.20 * d), b=(0.02, 0.20 * d, 0.22 * d), l=(0.41, 0.90, 0.02), **OPEN, eye=(-1.5 * d, 0.8, 4))), (8, dict(e="io", h=(-0.08 * d, 0.39, 0.0))),
                   (13, dict(e="hit", h=(0.06 * d, 0.385, 0.05), t=(0.68, -0.36 * d, 0.2 * d), b=(0.18, -0.14 * d, 0.2 * d), l=(0.32, 0.58, -0.20), eye=(2 * d, 0.8, 5))), (16, dict(e="io")), (24, G(e="io")), (25, {})], feet=[(b, f, [(0, 0.3), (4, 0.7), (8, 0.7), (12, 0.1)], 0, [(0, 0), (3, 1), (9, 1), (12.5, 0), (25, 0)])])


@both("spin1", "Knocked into a spin, and still up")
def spin5(d, a, b, A, B):
    # hit on one shoulder: it goes back, the rest of him goes round after it, arm flung, and he comes out running
    return turned(29, d, 0.6, 15.8, [(0, G()), (3, G(e="hit", h=(0.07 * d, 0.40, -0.05), t=(-0.02, -0.42 * d, 0.34 * d), b=(-0.10, -0.24 * d, 0.34 * d), l=(0.36, 0.94, 0.06), **OPEN)), (8, dict(e="snap", h=(0.05 * d, 0.365, -0.02), t=(0.40, -0.28 * d, 0.1 * d), b=(0.12, -0.1 * d, 0.1 * d), l=(0.27, 0.68, 0.16))),
        (15, dict(e="snap", h=(-0.04 * d, 0.37, 0.05), t=(0.80, 0.16 * d, 0), b=(0.22, 0.1 * d, 0), l=(0.40, 0.50, 0.12))), (20, dict(e="io")), (27, G(e="io")), (28, {})],
        [(a, -1, 4.0, 0.08, 0.0, 0.5 * d), (b, 5.6, 9.8, 0.18, 0.0, 0.5 * d), (a, 11, 15.4, 0.14, 0.04, 0.1 * d), (b, 16.4, 20.4, 0.12, 0.06), (a, 22, 26, 0.0, 0.0)], [(0, 1.9), (5, 1.0), (12, 1.3), (20, 1.7), (28, 2.2)], [(0, 0), (4, 1.0 * d), (10, 0.5 * d), (16, 0), (28, 0)], late=1.5)


@one("stiff2", "Low stiff arm, on the head of a man at his knees")
def stiff5():
    a = dict(lf=(0.05, -0.45, 0.9), lp=(0.0, -0.9, -0.4), le=(0.8, 0.2, -0.5))
    return carry_(26, [(0, 2.1), (6, 1.6), (13, 1.9), (25, 2.3)], 0.0, [("n", 0, 5, 0.12, 0.0), ("p", 8.5, 13.5, 0.04, 0.03), ("n", 16, 21, 0.10, 0.0)],
                  [(0, G()), (3, G(e="hit", h=(-0.05, 0.40, -0.01), t=(0.52, 0.16, 0.05), b=(0.12, 0.12, 0.10), l=(0.26, 0.50, 0.34), **a, eye=(1.2, 0.35, 2.2))), (7, dict(e="hit", h=(-0.07, 0.43, 0.02), t=(0.46, 0.22, 0.0), l=(0.27, 0.42, 0.38))), (13, dict(e="io")),
                   (17, dict(e="snap", h=(0, 0.45, 0.02), t=(0.34, 0, 0), b=(0.08, 0, 0), l=(0.34, 0.56, 0.0), **OPEN, eye=(0, 0.85, 5))), (24, G(e="io")), (25, {})])


@one("hurdle", "Hurdle, a hand on the man's back")
def hurdle4():
    P = [(0, (0.09, ANK, 0)), (5, (0.24, 0.30, 0.02)), (9, (0.30, 0.52, 0.06)), (13, (0.20, 0.28, 0.12)), (16, (0.11, ANK, 0.10)), (26, (0.08, ANK, 0))]
    N = [(0, (-0.09, ANK, 0)), (5, (-0.24, 0.30, 0.02)), (9, (-0.30, 0.52, 0.06)), (13, (-0.20, 0.28, 0.12)), (16.5, (-0.11, ANK, 0.08)), (26, (-0.08, ANK, 0))]
    return over(27, P, N, W_AIR, [(0, G()), (3, G(e="snap", h=(0, 0.41, 0), t=(0.55, 0, 0), l=(0.18, 0.44, 0.36), lf=(0, -0.3, 0.95), lp=(0, -0.95, -0.3), le=(0.9, 0.1, -0.4), eye=(0, 0.5, 3))), (9, dict(e="io", h=(0, 0.80, 0), t=(0.62, 0, 0), b=(0.22, 0, 0), l=(0.16, 0.30, 0.34))),
                                        (13, dict(e="io", l=(0.36, 0.60, 0.0), **OPEN)), (17, dict(e="inn", h=(0, 0.385, 0.03), t=(0.58, 0, 0), b=(0.18, 0, 0), l=(0.38, 0.60, 0.06), eye=(0, 0.8, 5))), (25, G(e="io")), (26, {})],
                [("p", -1, 3.5, 0.08, 0.0), ("n", -1, 3.7, 0.08, 0.0), ("p", 16, 20.5, 0.08, 0.06), ("n", 16.6, 22, 0.08, 0.0)])


@one("truck3", "Dips in under him and comes up through")
def truck5():
    # one shoulder drops right under the tackler's, and his back lifts him off as he stands up out of it
    return carry_(25, [(0, 2.0), (6, 1.3), (13, 1.7), (24, 2.2)], [(0, 0), (4, 0.7), (9, 0.4), (14, 0), (24, 0)], [("n", 0, 5, 0.18, 0.0), ("p", 7, 12, 0.18, 0.02), ("n", 14, 19, 0.06, 0.0)],
                  [(0, G()), (3, G(e="hit", h=(0.06, 0.335, 0.03), t=(0.78, -0.46, 0.10), b=(0.20, -0.20, 0.15), **TWO, eye=(0.8, 0.5, 3))), (6, dict(e="io")), (10, dict(e="hit", h=(0.02, 0.50, 0.03), t=(0.12, 0.22, -0.25), b=(-0.06, 0.16, -0.25), l=(0.39, 0.98, 0.04), **OPEN, eye=(0, 0.95, 5))), (14, dict(e="io")), (23, G(e="io")), (24, {})])


# ── for the line: these two leave the grass, and Blender lands them ──────────
def out(m, s, on=9, at_=(0.10, 1.05, 0.27)):
    """That hand stretched out past his head."""
    x = SGN[s]
    p0 = (0.128 * x, 0.735, 0.15)
    return m.arm(s, [(0, p0), (3, p0), (on, (at_[0] * x, at_[1], at_[2]))], [(0, (-0.05 * x, 0.9, 0.4))], [(0, (-0.5 * x, -0.3, 0.7))], [(0, (0.7 * x, -0.2, -0.5))], [(0, 0), (3, 0), (on - 1, 1), (60, 1)])


def reach():
    import tackle, atackle
    # falling already, and the ball goes out over the line in both hands
    a = atackle.into(tackle.leap(38, 1.6, "long", 0.42, 0.55), ("long", [(0, 0), (1, 0), (8, 1)]))
    out(a, "n", 8), out(a, "p", 8)
    return atackle.fight([a], [tackle.OFF(3, 1)], [[(0, 0.4), (16, 0.25), (26, 0.06), (36, 0.02)]], shoves=[(0, 2, 6, (0, 5, 5), None), (0, 2, 6, (0, -4, 9), ["chest", "neck", "top", "armp", "armn"])])


def flat():
    import tackle, atackle
    # high over the top of everybody, laid out flat, ball first
    a = atackle.into(tackle.leap(42, 2.1, "long"), ("split", [(0, 0), (1, 0), (4, 0.6), (9, 0)]), ("long", [(0, 0), (4, 0), (10, 1)]))
    out(a, "n", 11, (0.09, 1.04, 0.24))
    return atackle.fight([a], [tackle.OFF(2, 1)], [[(0, 0.4), (20, 0.25), (30, 0.06), (40, 0.02)]], shoves=[(0, 2, 6, (0, 18, 2), None), (0, 2, 7, (0, -3, 9), ["chest", "neck", "top", "armp", "armn"])])


DIVES = dict(dive4=(reach, "dive1", "Stretches the ball over the line in both hands"), dive5=(flat, "dive2", "Over the top of the pile, laid out flat"))
HELD_D = os.path.join(REPO, "../source/football/cache/jukes2-dives.pkl")


if __name__ == "__main__":
    import arcade, pack, settle

    import pickle

    if "--" in sys.argv or "bpy" in sys.modules:
        # blender -b --python pk_jukes2.py -- : the two dives, kept for the next line without Blender
        import tackle

        got = {}
        for k, (f, like, title) in DIVES.items():
            f.__name__ = k
            r = arcade.raw(f)()
            got[k] = tackle.men(*r)[0]
        pickle.dump(got, open(HELD_D, "wb"))
        print("dives", {k: m["q"].shape[0] for k, m in got.items()})
        sys.exit()
    want = sys.argv[1:]
    out = {}
    for k, (f, like, title) in MOVES.items():
        if want and not any(k.startswith(w) for w in want):
            continue
        f.__name__ = k
        m = settle.kept(arcade.raw(f)()) if hasattr(settle, "kept") else settle.settle(arcade.raw(f)())
        m.update(like=like, name=title)
        out[k] = m
        print(k, m["q"].shape[0], "frames", flush=True)
    for k, m in (pickle.load(open(HELD_D, "rb")) if os.path.exists(HELD_D) else {}).items():
        if want and not any(k.startswith(w) for w in want):
            continue
        m = settle.kept(m) if hasattr(settle, "kept") else settle.settle(m)
        m.update(like=DIVES[k][1], name=DIVES[k][2], ground=True)
        out[k] = m
        print(k, m["q"].shape[0], "frames", flush=True)
    if want:
        print("(not written: only some of them)")
    else:
        pack.write("nfl-jukes2", out)
