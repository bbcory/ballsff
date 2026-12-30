"""Pack nfl-kicks: field goals from far and from close, a punt that hangs, an onside kick, how a kicker and a holder wait, a fair catch
and a man going up to block one. The ball leaves a foot at frame 7, from the spot on the grass the core kicks have (stand.py).
  python scripts/athlete/football/pk_kicks.py      (Blender's own Python is enough; nothing here needs Blender)"""
import os, sys

HERE_K = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE_K, os.path.join(HERE_K, "..")]
import astand
from astand import *
from pk_qb import on

PACK = {}


def kk(id_, like, title, **more):
    def keep(f):
        PACK[id_] = (f, like, title, more)
        return f

    return keep


ARM = dict(lf=(0.6, 0.1, 0.6), rf=(0.3, -0.3, 0.9), lp=(-0.1, -1, 0), rp=(-0.8, -0.3, 0), le=(0.8, -0.2, -0.6), re=(0.8, 0, -0.6))
WAIT = dict(l=(0.265, 0.585, 0.08), r=(0.265, 0.585, 0.08), lf=(0.1, -0.5, 0.85), rf=(0.1, -0.5, 0.85), lp=(-0.95, -0.1, 0), rp=(-0.95, -0.1, 0), le=(0.8, 0.1, -0.55), re=(0.8, 0.1, -0.55))


def boot(n, coil, top, bow, tip, turn, punt=False, hop=0.0, high=0.0, eye=(0, 1.5, 5), over=0.0):
    """coil: how far the leg is drawn back. top: how high the foot goes. hop: he comes right off the grass after it. over: how far
    the leg swings across him. The standing foot is by the ball from frame 2."""
    v = 1.2 if punt else 1.7
    vel = ([(0, v), (7, 0.9), (13, 0.45), (24, 0.0), (n - 1, 0.0)], 0.0)
    P = Man(n, *vel, 0.0).P[:, 1]
    hit = (-0.055, 0.195, 0.435) if punt else (-0.055, 0.075, 0.49)
    W = lambda f, x, y, z, pitch, yaw: (x, y, P[f] + z, pitch, yaw)
    L = (0.055 if not punt else 0.075, ANK, P[9] + 0.02, 0.0, 0.05)
    end = 28
    m = on(n, vel, [
        (0, dict(h=(0, 0.465, 0), t=(0.10, 0.0, -0.40), b=(0.06, 0, 0.0), p=(0.07, ANK + 0.05, P[0] + 0.16, -0.1, 0.05), n=W(0, -0.10, ANK + 0.10, -0.24, 0.8, 0.1), l=(0.30, 0.78, 0.12), r=(0.25, 0.64, 0.10), eye=(-0.1, 0.0, 1.0), **ARM)),
        (3, dict(e="io", h=(-0.02, 0.445, -0.03), t=(-0.10 * coil, tip, -0.55 * coil), b=(-0.05, 0.05, -0.12), p=L, n=W(3, -0.12, ANK + 0.19 * coil, -0.19 * coil, 1.1, 0.25), l=(0.37, 0.92, 0.04), r=(0.30, 0.64, -0.12))),
        (7, dict(e="io", h=(-0.01, 0.46, 0.0), t=(-0.02, tip * 1.1, 0.0), b=(0.10, 0, 0.0), p=L, n=(*hit, 1.05, 0.12), l=(0.35, 0.86, 0.12), r=(0.32, 0.66, -0.16), eye=(-0.05, 0.05, 1.0))),
        (10, dict(e="lin", h=(0.0, 0.485 + hop * 0.5, 0.0), t=(bow * 0.6, tip, 0.18), b=(0.14, 0, 0.0), p=(L[0], ANK + hop * 0.4, L[2], 0.3, 0.05), n=W(10, -0.03 + over * 0.5, 0.15 + top * 0.42, 0.40, 0.95, 0.05), l=(0.27, 0.82, 0.24), r=(0.33, 0.70, -0.14), eye=(0, 0.6, 3))),
        (15, dict(e="io", h=(0.0, 0.50 + hop + high, 0.0), t=(bow, tip * 0.5, turn), b=(0.18, 0, -0.05), p=(L[0], ANK + hop + high * 0.5, L[2] + hop, 0.75 if hop or high else 0.35, 0.05), n=W(15, 0.0 + over, 0.15 + top, 0.38, 0.75, 0.0), l=(0.15, 0.80, 0.33), r=(0.34, 0.74, -0.10), eye=eye)),
        (21, dict(e="io", h=(0, 0.475, 0.0), t=(0.14, 0, turn * 0.8), b=(0.10, 0, 0), p=(L[0], ANK, L[2] + hop, 0.15, 0.05), n=W(21, -0.03, 0.12 + top * 0.42, 0.19, 0.5, 0.05), l=(0.24, 0.76, 0.22), r=(0.33, 0.76, 0.04))),
        (end, dict(e="io", h=(0, 0.465, 0.02), t=(0.10, 0, 0.0), b=(0.04, 0, 0), p=(L[0], ANK, L[2] + hop, 0.45, 0.05), n=(-0.12, ANK, P[-1] + 0.10, 0.0, 0.15), **WAIT)),
        (end + 8, dict(e="io", h=(0, 0.475, 0.0), p=(0.13, ANK, P[-1] - 0.06, 0.0, 0.15))), (n - 1, dict(e="io"))], tight=1.25)
    # (Down only once he has really got there: he comes into this from standing, and turns on his toes as the leg goes by.)
    f = np.arange(n)
    m.c = np.where(((f > 5) & (f < 9)) | ((f > 22) & (f < end)) | (f > n - 2), 1, 0) | np.where(f > end + 4, 2, 0)
    return m.out()


@kk("kkLong", "kkGoal", "A long one, everything in it", tags=["far"])
def _():
    return boot(42, 1.10, 0.49, 0.34, -0.26, 0.42, hop=0.075, over=0.07)


@kk("kkChip", "kkGoal2", "A short one, nice and easy", tags=["near"])
def _():
    # half a swing, head down, and he watches it from where he stands
    return boot(38, 0.70, 0.16, 0.10, -0.10, 0.15, eye=(0, 0.35, 2))


@kk("kkPuntHang", "kkPunt", "A punt that hangs up there", tags=["punt"])
def _():
    # up on his toes, the foot above his own helmet, leaning back from it
    return boot(44, 0.85, 0.72, -0.10, -0.12, 0.20, punt=True, high=0.045, eye=(0, 3.0, 5))


@kk("kkOnside", "kkGoal2", "An onside kick, off the top of the ball", tags=["onside"])
def _():
    # low and across: bent over it, the foot stays by the grass and swings to his left
    return boot(38, 0.60, 0.05, 0.42, -0.16, 0.55, eye=(1.2, 0.2, 2.2), over=0.16)


@kk("kkAim", "kkReady", "Kicker, sizes it up", tags=["ready"])
def _():
    # one foot back, shaking his arms loose, eyes from the spot to the posts and back
    return loops(76, lambda a: dict(h=(0.022 * s_(a), 0.47 + 0.008 * s_(2 * a), 0.02), t=(0.24, 0.05 * s_(a), -0.22), b=(0.08, -0.05 * s_(a), 0), p=(0.11, ANK, 0.13, 0, 0.1), n=(0.12, ANK, -0.12, 0.55, 0.25), eye=(0.25, 0.55 + 0.55 * s_(a), 3.5),
        l=(0.285, 0.60 + 0.018 * s_(3 * a), 0.09), r=(0.285, 0.60 - 0.018 * s_(3 * a), 0.05), lf=(0.15, -0.6, 0.75), rf=(0.15, -0.6, 0.75), lp=(-0.95, -0.15, 0), rp=(-0.95, -0.15, 0), le=(0.85, 0.1, -0.5), re=(0.85, 0.1, -0.5))).out()


@kk("fcWave", "gsSignal", "Fair catch: waves for it", tags=["catch"])
def _():
    n = 46
    a = np.arange(n)
    keys = [(0, dict(h=(0, 0.455, 0), t=(0.10, 0, 0), b=(0.02, 0, 0), p=(0.16, ANK, 0.06, 0, 0.2), n=(0.16, ANK, -0.07, 0.1, 0.2), eye=(0, 2.2, 3), **WAIT)),
            (6, dict(e="snap", h=(0.02, 0.465, -0.01), t=(-0.04, 0.05, 0.0), b=(-0.06, 0.04, 0), r=(0.20, 1.12, 0.08), rf=(0.25, 0.95, 0.1), rp=(0, -0.1, 1), re=(1, 0.1, -0.1), l=(0.22, 0.70, 0.20), lf=(0, 0.2, 1), lp=(-0.6, -0.6, 0.4)))]
    for i, f in enumerate((11, 16, 21, 26, 31)):
        o = i % 2 == 0
        keys.append((f, dict(e="io", h=(0.02 if o else -0.015, 0.455, -0.01), r=(0.31, 1.07, 0.09) if o else (0.12, 1.13, 0.10), rf=(0.6, 0.8, 0.1) if o else (-0.15, 1, 0.1), b=(-0.06, 0.09 if o else -0.02, 0))))
    # (and under it, hands ready)
    keys += [(39, dict(e="io", h=(0, 0.44, 0), t=(0.10, 0, 0), b=(0.04, 0, 0), l=(0.11, 0.80, 0.27), r=(0.11, 0.80, 0.27), lf=(0, 0.6, 0.8), rf=(0, 0.6, 0.8), lp=(-0.45, 0.6, -0.6), rp=(-0.45, 0.6, -0.6), le=(0.8, -0.6, 0), re=(0.8, -0.6, 0))), (45, dict(e="io"))]
    return act(n, keys, tight=1.2).out()


@kk("kkBlock", "swTwo", "Goes up to block a kick", tags=["block"])
def _():
    U = dict(lf=(0.1, 0.98, 0.1), rf=(0.1, 0.98, 0.1), lp=(-0.1, -0.1, 1), rp=(-0.1, -0.1, 1), le=(1, 0.1, -0.1), re=(1, 0.1, -0.1))
    return act(34, [(0, dict(h=(0, 0.44, 0), t=(0.26, 0, 0), b=(0.08, 0, 0), p=(0.17, ANK, 0.04, 0, 0.2), n=(0.17, ANK, -0.04, 0, 0.2), eye=(0, 1.0, 4), l=(0.27, 0.68, 0.12), r=(0.27, 0.68, 0.12), lf=(0, 0, 1), rf=(0, 0, 1), lp=(-0.9, -0.2, 0), rp=(-0.9, -0.2, 0))),
        (4, dict(e="io", h=(0, 0.395, -0.02), t=(0.44, 0, 0), b=(0.12, 0, 0), l=(0.29, 0.66, 0.02), r=(0.29, 0.66, 0.02))),
        (13, dict(e="io", h=(0, 0.565, 0.02), t=(0.0, 0.05, 0), b=(-0.05, 0.05, 0), p=(0.15, ANK + 0.13, 0.10, 0.8, 0.1), n=(0.14, ANK + 0.09, -0.12, 1.0, 0.1), l=(0.18, 1.10, 0.12), r=(0.20, 1.06, 0.12), eye=(0, 1.5, 3), **U)),
        (17, dict(e="io", h=(0, 0.56, 0.02))),
        (23, dict(e="io", h=(0, 0.42, 0.02), t=(0.22, 0, 0), b=(0.08, 0, 0), p=(0.18, ANK, 0.07, 0, 0.2), n=(0.18, ANK, -0.05, 0.1, 0.2), l=(0.28, 0.93, 0.18), r=(0.29, 0.90, 0.18))),
        (30, dict(e="io", h=(0, 0.46, 0.0), t=(0.12, 0, 0), **WAIT)), (33, dict(e="io"))], tight=1.05).out()


@kk("kkSpot", "kkHold", "Holder, a hand out for the snap", tags=["hold"])
def _():
    # down on his right knee, looking back up the line; one hand marks the spot, the other is where he wants it
    m = loops(64, lambda a: dict(h=(0.014 * s_(a), 0.288 + 0.008 * s_(2 * a), -0.02 + 0.01 * c_(a)), t=(0.34, 0.04 * s_(a), 0.42), b=(0.12, 0, 0.20 + 0.05 * s_(a)), p=(0.13, ANK, 0.18, 0, 0.25), n=(0.10, 0.075, -0.24, 1.25, 0.0), eye=(2.4, 0.62 + 0.06 * s_(a), 1.6)))
    t = np.arange(64) / 64 * 2 * np.pi
    w = (m.h - m.h.mean(0))
    m.hand("p", w + [0.27, 0.40, 0.27] + np.stack([0.012 * np.sin(t), 0.018 * np.sin(2 * t), 0 * t], 1), [(0, (0.55, 0.45, 0.70))], [(0, (0.55, -0.55, 0.3))], [(0, (0.8, -0.4, -0.2))])
    m.hand("n", w + [0.05, 0.14, 0.33] + np.stack([0.010 * np.sin(t + 1), 0.008 * np.sin(2 * t), 0 * t], 1), [(0, (0.45, -0.85, 0.25))], [(0, (0.35, -0.1, -0.9))], [(0, (-0.85, 0.2, -0.2))])
    return m.out()


if __name__ == "__main__":
    import pack
    import pk_kicking

    # (With a run-up, the snap and the hold: a file of their own.)
    PACK.update(pk_kicking.KICKING)

    out = {}
    for k, (f, like, title, more) in PACK.items():
        r = dict(f())
        out[k] = dict(q=r["q"], h=r["h"], c=r["c"], like=like, name=title, **more)
        if k in ("kkAim", "kkSpot", "ptTrack"):
            out[k]["loop"] = True
        elif np.abs(r["path"]).max() > 1e-6:
            out[k].update(path=r["path"], ground=True)
    pack.write("nfl-kicks", out)
