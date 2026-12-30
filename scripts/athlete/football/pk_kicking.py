"""Kicks with a run-up, and the two men before them: the long snap, the holder who sets it down, the kicker who comes from the side.
Everything is on one clock: frame 0 is when the thumb's pull is real, and every kicker has his foot on the ball at FOOT (1.1 s).
Places are on the grass, in heights, from where the man stands at frame 0; ahead is up the field. The ball for a field goal lies
at SPOT from the kicker. Belongs to pack nfl-kicks (pk_kicks.py takes these in).
The kicking foot is never led by act()'s poses: those stop at every pose, and a foot that stops on the ball pushes it."""
from astand import *
from pk_qb import on

FOOT = 33
#: from the kicker's start to the ball: to his right and ahead (heights)
SPOT = (-0.60, 1.20)
KICKING = {}


def kk(id_, like, title, **more):
    def keep(f):
        KICKING[id_] = (f, like, title, more)
        return f

    return keep


OUT = dict(lf=(0.7, 0.1, 0.5), rf=(0.3, -0.4, 0.85), lp=(-0.1, -1, 0), rp=(-0.8, -0.3, 0), le=(0.8, -0.2, -0.6), re=(0.8, 0, -0.6))
LOOSE_ = dict(l=(0.265, 0.585, 0.08), r=(0.265, 0.585, 0.08), lf=(0.1, -0.5, 0.85), rf=(0.1, -0.5, 0.85), lp=(-0.95, -0.1, 0), rp=(-0.95, -0.1, 0), le=(0.8, 0.1, -0.55), re=(0.8, 0.1, -0.55))


def run_up(n, start=9, high=0.42, across=0.10, hop=0.05, coil=1.0, nod=0.0, end="stand"):
    """A right-footed kicker: a short step with his left, a long one with his right, the left down beside the ball, and through it.
    start: when he goes. high / across: how high and how far across him the foot ends. hop: he comes off the grass behind it.
    nod: a small nod to the holder before he goes."""
    bx, bz = SPOT
    s, k = start, FOOT
    a, b, c = s + 5, s + 12, k - 4  # left down, right down, left down beside the ball
    vf = [(0, 0.0), (s, 0.0), (a, 0.85), (b, 1.80), (c, 1.80), (k, 1.15), (k + 6, 0.62), (k + 15, 0.18), (n - 2, 0.0), (n - 1, 0.0)]
    vl = [(0, 0.0), (s, 0.0), (a, -0.75), (b, -0.90), (c, -0.35), (k, -0.12), (k + 6, 0.0), (n - 1, 0.0)]
    # (So that he gets exactly to the ball, however long he waits.)
    P = Man(n, vf, vl, 0.0).P[k]
    vf = [(f, v * (bz - 0.13) / P[1]) for f, v in vf]
    vl = [(f, v * (bx + 0.13) / P[0]) for f, v in vl]
    P = Man(n, vf, vl, 0.0).P
    L0, R0 = (0.10, ANK, 0.05, 0.0, -0.1), (-0.10, ANK, -0.10, 0.35, 0.3)
    L1 = (P[a + 2][0] + 0.03, ANK, P[a + 2][1] + 0.04, 0.0, -0.45)
    R1 = (P[b + 2][0] - 0.05, ANK, P[b + 2][1] + 0.05, 0.0, 0.40)
    L2 = (bx + 0.165, ANK, bz - 0.02, 0.0, 0.0)
    land = (L2[0] - 0.02, L2[2] + 0.10 + hop)
    keys = [
        (0, dict(h=(0, 0.475, 0), t=(0.16, 0, -0.42), b=(0.06, 0, 0), p=L0, n=R0, eye=(-0.9, 0.05, 1.9), **LOOSE_)),
        (max(1, s - 4), dict(e="io", h=(0, 0.468, 0.0), b=(0.06 + nod, 0, 0), p=L0, n=R0)),
        (s, dict(e="io", h=(0, 0.462, 0.02), t=(0.22, 0, -0.46), b=(0.08, 0, 0), p=L0, n=R0)),
        (a, dict(e="io", h=(0, 0.455, 0.0), t=(0.24, 0.02, -0.48), p=L1, n=(R0[0], ANK, R0[2], 0.8, 0.3), l=(0.25, 0.60, -0.06), r=(0.24, 0.66, 0.20))),
        (a + 2, dict(e="io", p=L1)),
        (b, dict(e="io", h=(0, 0.450, 0.0), t=(0.20, 0.0, -0.44), b=(0.04, 0, 0.10), p=(L1[0], ANK, L1[2], 0.9, -0.45), n=R1, l=(0.33, 0.78, 0.12), r=(0.26, 0.62, -0.10), **OUT)),
        (b + 3, dict(e="io", n=R1, l=(0.37, 0.90, 0.08))),
        # (The left is down beside the ball, everything else still behind it.)
        (c, dict(e="io", h=(0.03, 0.435, -0.05), t=(-0.10 * coil, -0.20, -0.52), b=(-0.06, 0.04, -0.14 * coil), p=L2, n=(R1[0], ANK, R1[2], 0.9, 0.4), l=(0.37, 0.93, 0.02), r=(0.30, 0.66, -0.14), eye=(-0.12, 0.02, 0.75))),
        (k, dict(e="lin", h=(0.02, 0.452, -0.02), t=(0.00, -0.24, 0.04), b=(0.12, 0.05, 0.0), p=L2, l=(0.33, 0.84, 0.16), r=(0.33, 0.66, -0.16), eye=(-0.10, 0.02, 0.5))),
        (k + 5, dict(e="lin", h=(0.0, 0.485 + hop, 0.02), t=(0.10, -0.16, 0.34), b=(0.20, 0.03, 0.06), p=(L2[0], ANK + hop, L2[2] + 0.02 + hop, 0.55, 0.0), l=(0.20, 0.74, 0.32), r=(0.35, 0.74, -0.16), eye=(-0.05, 0.10, 1.0))),
        (k + 9, dict(e="io", h=(0.0, 0.490 + hop * 0.6, 0.0), t=(0.10, -0.06, 0.42), b=(0.16, 0, 0.0), p=(land[0], ANK, land[1], 0.25, 0.0), eye=(0, 0.9, 4))),
        (k + 17, dict(e="io", h=(0, 0.470, 0.01), t=(0.12, 0, 0.10), b=(0.06, 0, 0), p=(land[0], ANK, land[1], 0.10, 0.1), eye=(0, 2.0, 6), **LOOSE_)),
    ]
    if end == "up":
        U = dict(lf=(0.1, 0.98, 0.1), rf=(0.1, 0.98, 0.1), lp=(-0.9, 0, 0.3), rp=(-0.9, 0, 0.3), le=(1, 0.1, -0.1), re=(1, 0.1, -0.1))
        keys += [(k + 30, dict(e="io", h=(0, 0.475, 0.0), t=(0.04, 0, 0.0))), (k + 36, dict(e="snap", h=(0, 0.50, 0.0), t=(-0.06, 0, 0), b=(-0.05, 0, 0), l=(0.22, 1.12, 0.06), r=(0.22, 1.12, 0.06), **U)), (n - 1, dict(e="io"))]
    else:
        keys += [(n - 1, dict(e="io", h=(0, 0.473, 0.0), t=(0.10, 0, 0.0)))]
    # The kicking leg: from the grass behind him right through the ball and up. Speed is what this is about: never still on the way.
    f0, w = c - 4, lambda f, x, y, z: (f, (x - P[f][0], y, z - P[f][1]))
    foot = [w(f0, R1[0], ANK + 0.012, R1[2]), w(c - 1, R1[0] - 0.02, ANK + 0.19 * coil, R1[2] + 0.02), w(c + 1, bx - 0.10, ANK + 0.22 * coil, bz - 0.56),
            w(k - 1, bx - 0.035, 0.092, bz - 0.29), w(k, bx - 0.005, 0.072, bz - 0.045), w(k + 1, bx + 0.02, 0.108, bz + 0.17), w(k + 3, bx + 0.05, 0.26, bz + 0.37),
            w(k + 6, bx + 0.07 + across, 0.12 + high * 0.86, bz + 0.52), w(k + 9, bx + 0.07 + across, 0.12 + high, bz + 0.52), w(k + 13, bx + 0.06 + across * 0.5, 0.12 + high * 0.45, bz + 0.45),
            w(k + 19, land[0] - 0.20, ANK, land[1] + 0.12), w(n - 1, land[0] - 0.20, ANK, land[1] + 0.12)]
    pit = [(f0, 0.8), (c, 1.25), (k - 1, 1.05), (k, 1.0), (k + 4, 0.9), (k + 9, 0.6), (k + 19, 0.0), (n - 1, 0.0)]
    m = on(n, (vf, vl), keys, tight=1.35, feet=[("n", foot, pit, [(f0, -0.4), (k, -0.30), (k + 9, 0.05), (k + 19, -0.15)], [(0, 0), (f0 - 1, 0), (f0, 1), (n - 1, 1)])])
    f = np.arange(n)
    lift = np.array([m.ank["p"][i][1] for i in f])
    m.c = np.where((lift < ANK + 0.02) & ~((f > s) & (f < a)) & ~((f > b) & (f < c)), 1, 0) | np.where((f <= a + 2) | ((f >= b) & (f < f0)) | (f >= k + 19), 2, 0)
    return m.out()


@kk("kkRun", "kkGoal", "Field goal with a run-up, plain and sure", tags=["fg", "run"])
def _():
    return run_up(58)


@kk("kkRunFar", "kkGoal", "Field goal with a run-up, all of it", tags=["fg", "run", "far"])
def _():
    return run_up(58, start=7, high=0.56, across=0.15, hop=0.09, coil=1.25)


@kk("kkRunShort", "kkGoal2", "Extra point: short swing, head down", tags=["xp", "run", "near"])
def _():
    return run_up(56, start=11, high=0.24, across=0.05, hop=0.0, coil=0.75, nod=0.10)


# ── the two before him ───────────────────────────────────────────────────────────────────────────────────────────────────
@kk("kkSnap", "stOlC", "Long snap: back between his legs, then he holds his ground", tags=["snap"])
def _():
    # The ball leaves his hands at frame 2; it is one yard before his own feet, his head upside down between his knees until then.
    n = 44
    G = dict(lf=(0, -0.8, 0.5), rf=(0, -0.8, 0.5), lp=(-0.9, 0, -0.1), rp=(-0.9, 0, -0.1), le=(0.9, 0.2, -0.3), re=(0.9, 0.2, -0.3))
    m = act(n, [
        (0, dict(h=(0, 0.445, -0.05), t=(1.30, 0, 0), b=(0.14, 0, 0), p=(0.225, ANK, -0.05, 0.1, 0.35), n=(0.225, ANK, -0.05, 0.1, 0.35), eye=(0, -0.4, -1.5), l=(0.05, 0.42, 0.40), r=(0.05, 0.42, 0.40), **G)),
        (3, dict(e="hit", h=(0, 0.42, -0.02), t=(1.36, 0, 0), b=(0.22, 0, 0), l=(0.10, 0.20, -0.16), r=(0.10, 0.20, -0.16), lf=(0, -0.3, -0.95), rf=(0, -0.3, -0.95))),
        (6, dict(e="io", h=(0, 0.41, -0.03), t=(1.10, 0, 0))),
        # (and up into the man on his nose: he has been waiting for just this)
        (12, dict(e="snap", h=(0, 0.42, -0.03), t=(0.36, 0, 0), b=(0.10, 0, 0), eye=(0, 0.8, 4), p=(0.23, ANK, 0.05, 0, 0.3), n=(0.22, ANK, -0.10, 0.3, 0.3), l=(0.19, 0.74, 0.27), r=(0.19, 0.74, 0.27), lf=(0, 0.8, 0.5), rf=(0, 0.8, 0.5), lp=(-0.3, 0, 0.95), rp=(-0.3, 0, 0.95), le=(0.8, -0.5, -0.2), re=(0.8, -0.5, -0.2))),
        (20, dict(e="io", h=(0.012, 0.405, 0.0), t=(0.40, 0.03, 0.04))), (28, dict(e="io", h=(-0.012, 0.415, -0.02), t=(0.34, -0.03, -0.04))),
        (36, dict(e="io", h=(0.0, 0.44, -0.01), t=(0.24, 0, 0))), (n - 1, dict(e="io", h=(0, 0.47, 0), t=(0.14, 0, 0), b=(0.05, 0, 0), **LOOSE_))], tight=1.5)
    # (Both hands on it before him, then low between his knees and out behind.)
    for d, x in (("p", 1), ("n", -1)):
        m.hand(d, [(0, (x * 0.065, 0.085, 0.33)), (1, (x * 0.060, 0.11, 0.22)), (3, (x * 0.055, 0.27, -0.17)), (5, (x * 0.09, 0.30, -0.12))], [(0, (0, -0.8, 0.5)), (3, (0, 0.1, -1))], [(0, (-x * 0.9, 0, -0.1))], [(0, (x * 0.9, 0.2, -0.3))], [(0, 1), (4, 1), (9, 0)])
    return m.out()


#: when the ball is in the holder's hands, and when it stands on the grass
CAUGHT, DOWN_ = 12, 20


@kk("kkPlace", "kkHold", "Holder: takes the snap, sets it down, one finger on top", tags=["hold"])
def _():
    # On his left knee beside the ball and facing across the field (the game turns him that way), the ball at his left front, a little back from him: so the kicking leg, knee and all, goes by behind his
    # arm. The line is at his right hand. Hands out to the snap, round with it and down in one go, the far hand away, a finger on top until the foot is there, and out of its way at once.
    n = 54
    P_, N_ = (0.10, 0.075, -0.24, 1.25, 0.0), (0.15, ANK, 0.13, 0, 0.35)
    m = act(n, [
        (0, dict(h=(0, 0.290, -0.03), t=(0.26, 0.02, -0.30), b=(0.08, 0, -0.28), p=P_, n=N_, eye=(-3.2, 0.42, 1.2))),
        (CAUGHT - 3, dict(e="io", h=(0.0, 0.298, -0.02), t=(0.24, 0.0, -0.32), b=(0.08, 0, -0.28))),
        (CAUGHT, dict(e="hit", h=(0.0, 0.292, -0.03), t=(0.30, 0.02, -0.10), b=(0.14, 0, -0.10), eye=(-0.9, 0.42, 0.7))),
        (DOWN_, dict(e="io", h=(0.01, 0.284, 0.0), t=(0.48, -0.10, 0.26), b=(0.24, -0.06, 0.14), eye=(0.20, 0.0, 0.42))),
        (FOOT - 2, dict(e="io", h=(0.01, 0.284, 0.0), t=(0.46, -0.10, 0.26))),
        # (Gone: he leans back out of the way and his head goes round after it.)
        (FOOT + 3, dict(e="snap", h=(-0.02, 0.294, -0.05), t=(0.10, 0.06, -0.05), b=(-0.02, 0.02, -0.08), eye=(-1.6, 0.8, 1.2))),
        (FOOT + 14, dict(e="io", h=(0, 0.296, -0.04), t=(0.10, 0.02, -0.35), b=(0.0, 0, -0.30), eye=(-4, 2.2, 1.4))), (n - 1, dict(e="io"))], tight=1.2)
    B = np.array([0.17, 0.0, 0.31])  # the spot, from him
    c1, c2 = B + [-0.030, 0.225, -0.005], B + [-0.055, 0.12, 0.0]
    m.hand("p", [(0, (-0.02, 0.46, 0.27)), (CAUGHT - 4, (-0.03, 0.50, 0.29)), (CAUGHT, (-0.045, 0.44, 0.275)), (DOWN_, tuple(c1)), (FOOT - 4, tuple(c1)), (FOOT - 1, (0.02, 0.38, 0.24)), (FOOT + 3, (0.02, 0.45, 0.18)), (FOOT + 12, (0.04, 0.42, 0.17)), (n - 1, (0.17, 0.33, 0.15))],
           [(0, (-0.6, 0.5, 0.6)), (CAUGHT, (-0.5, 0.2, 0.8)), (DOWN_, (0.25, -0.95, 0.1)), (FOOT - 2, (0.25, -0.95, 0.1)), (n - 1, (0.0, -0.7, 0.7))],
           [(0, (-0.6, 0.3, -0.7)), (CAUGHT, (-0.7, 0.2, -0.6)), (DOWN_, (-0.9, -0.2, -0.2)), (n - 1, (-0.6, -0.4, 0.2))], [(0, (0.6, -0.6, -0.2)), (CAUGHT, (0.6, -0.6, -0.2)), (DOWN_, (-0.2, 0.3, 0.9)), (FOOT - 4, (-0.2, 0.3, 0.9)), (FOOT, (0.3, -0.9, -0.2)), (FOOT + 14, (0.7, -0.6, -0.2))])
    m.hand("n", [(0, (-0.14, 0.42, 0.25)), (CAUGHT - 4, (-0.15, 0.43, 0.27)), (CAUGHT, (-0.13, 0.39, 0.265)), (DOWN_ - 1, tuple(c2)), (DOWN_ + 3, tuple(c2)), (DOWN_ + 8, (-0.12, 0.31, 0.24)), (n - 1, (-0.16, 0.33, 0.14))],
           [(0, (-0.3, 0.1, 0.95)), (CAUGHT, (-0.2, 0.1, 0.95)), (DOWN_, (0.7, -0.6, 0.3)), (DOWN_ + 8, (0.1, -0.6, 0.8)), (n - 1, (0.0, -0.8, 0.5))],
           [(0, (0.3, 0.8, -0.4)), (CAUGHT, (0.4, 0.8, -0.3)), (DOWN_, (0.5, 0.4, -0.7)), (n - 1, (0.6, -0.4, 0.2))], [(0, (-0.8, -0.5, -0.2))])
    m.c[:] = 3
    return m.out()


# ── punts: he has the ball when the clock starts. A step with his right, a long one with his left, and it falls on to his foot ─
#: from the punter's start to where his foot meets the ball, and when he lets it go
PUNT_AT, DROP = (-0.075, 0.31, 1.50), 24


def punt(n, high=0.72, across=0.12, lean=0.10, up=0.05, yaw=0.0, side=0.0, coil=1.0):
    """high / across: how high and how far across him the foot ends. lean: how far back he is from it. up: on his toes, or right off
    the grass. yaw, side: turned and swung towards the corner he wants (to his right = less than nothing)."""
    bx, by, bz = PUNT_AT
    bx += side
    k, r, c = FOOT, 13, 26
    vf = [(0, 0.35), (6, 0.95), (r, 1.60), (c, 1.70), (k, 0.95), (k + 7, 0.45), (k + 16, 0.12), (n - 2, 0.0), (n - 1, 0.0)]
    P = Man(n, vf, 0.0, 0.0).P[k]
    vf = [(f, v * (bz - 0.36) / P[1]) for f, v in vf]
    P = Man(n, vf, 0.0, 0.0).P
    L0, R0 = (0.09, ANK, 0.08, 0.0, 0.05), (-0.09, ANK, -0.08, 0.3, 0.1)
    R1, L2 = (-0.075, ANK, P[r + 2][1] + 0.05, 0.0, 0.05), (0.075, ANK, P[k][1] + 0.05, 0.0, 0.0)
    B = dict(lf=(-0.2, 0.3, 0.95), rf=(-0.2, 0.3, 0.95), lp=(-0.85, 0.5, 0), rp=(-0.6, 0.8, 0), le=(0.8, -0.6, -0.1), re=(0.8, -0.6, -0.2))
    keys = [
        (0, dict(h=(0, 0.460, 0), t=(0.22, 0, 0.0), b=(0.12, 0, 0), p=L0, n=R0, l=(0.075, 0.66, 0.25), r=(0.075, 0.66, 0.25), eye=(-0.05, 0.62, 1.0), **B)),
        (4, dict(e="io", p=L0, n=(R0[0], ANK, R0[2], 0.7, 0.1))),
        (r, dict(e="io", h=(0, 0.452, 0.0), t=(0.18, 0, 0.10), b=(0.08, 0, 0.06), p=(L0[0], ANK, L0[2], 0.85, 0.05), n=R1, l=(0.03, 0.68, 0.28), r=(0.085, 0.63, 0.32))),
        (r + 3, dict(e="io", n=R1)),
        # (Held out over the foot it is meant for, the left hand off it and out to the side.)
        (DROP, dict(e="io", h=(0, 0.440, -0.02), t=(0.05, -0.04, -0.12), b=(0.08, 0, -0.08), l=(0.33, 0.80, 0.16), lf=(0.8, 0.1, 0.4), lp=(-0.1, -1, 0), r=(0.095, 0.57, 0.40))),
        (c, dict(e="io", h=(0, 0.440, -0.03), t=(-0.04, -0.06, -0.16), p=L2, n=(R1[0], ANK, R1[2], 0.95, 0.2), l=(0.37, 0.88, 0.08))),
        (k, dict(e="lin", h=(0, 0.462, -0.02), t=(-lean, -0.08, 0.06 + yaw), b=(0.14, 0.03, 0), p=L2, l=(0.36, 0.86, 0.16), r=(0.30, 0.62, -0.10), rf=(0.4, -0.4, 0.8), rp=(-0.8, -0.3, 0), re=(0.8, 0, -0.6), eye=(-0.05, 0.12, 0.9))),
        (k + 5, dict(e="lin", h=(0, 0.492 + up, 0.0), t=(-lean * 1.5, -0.04, 0.16 + yaw), b=(0.20, 0, 0.04), p=(L2[0], ANK + up * 0.9, L2[2] + 0.02, 0.75, 0.0), l=(0.27, 0.86, 0.32), r=(0.35, 0.74, -0.14), eye=(0, 1.0, 3))),
        (k + 10, dict(e="io", h=(0, 0.488 + up * 0.4, 0.0), t=(-lean, 0, 0.20 + yaw), b=(0.14, 0, 0), p=(L2[0], ANK, L2[2] + 0.05, 0.25, 0.0), eye=(yaw * 4, 2.6, 5))),
        (k + 19, dict(e="io", h=(0, 0.470, 0.01), t=(0.10, 0, 0.05 + yaw * 0.5), b=(0.04, 0, 0), p=(L2[0], ANK, L2[2] + 0.05, 0.15, 0.1), **LOOSE_)), (n - 1, dict(e="io"))]
    f0, w = c - 3, lambda f, x, y, z: (f, (x - P[f][0], y, z - P[f][1]))
    foot = [w(f0, R1[0], ANK + 0.02, R1[2]), w(c - 1, -0.10, ANK + 0.17 * coil, R1[2] + 0.05), w(c + 1, -0.10, ANK + 0.20 * coil, bz - 0.62), w(k - 1, bx - 0.02, by - 0.13, bz - 0.33), w(k, bx - 0.005, by - 0.055, bz - 0.06),
            w(k + 1, bx + 0.02, by + 0.06, bz + 0.09), w(k + 3, bx + 0.05, by + 0.28, bz + 0.15), w(k + 6, bx + 0.07 + across, 0.12 + high * 0.88, bz + 0.13), w(k + 9, bx + 0.07 + across, 0.12 + high, bz + 0.10),
            w(k + 14, bx + 0.05 + across * 0.4, 0.12 + high * 0.40, bz + 0.12), w(k + 20, -0.11, ANK, L2[2] + 0.17), w(n - 1, -0.11, ANK, L2[2] + 0.17)]
    pit = [(f0, 0.9), (c, 1.25), (k - 1, 1.15), (k, 1.15), (k + 5, 1.0), (k + 9, 0.7), (k + 20, 0.0), (n - 1, 0.0)]
    m = on(n, (vf, 0.0), keys, tight=1.35, feet=[("n", foot, pit, [(f0, -0.1), (k, -0.10 + yaw * 0.5), (k + 20, -0.1)], [(0, 0), (f0 - 1, 0), (f0, 1), (n - 1, 1)])])
    f = np.arange(n)
    lift = np.array([m.ank["p"][i][1] for i in f])
    m.c = np.where((lift < ANK + 0.02) & ~((f > r - 1) & (f < c)), 1, 0) | np.where((f <= 4) | ((f >= r) & (f < f0)) | (f >= k + 20), 2, 0)
    return m.out()


@kk("kkBoom", "kkPunt", "Punt, far: right through it", tags=["punt", "far"])
def _():
    return punt(58)


@kk("kkSky", "kkPunt", "Punt, high: leaning back, up on his toes", tags=["punt", "high"])
def _():
    return punt(58, high=0.86, across=0.07, lean=0.20, up=0.09, coil=1.1)


@kk("kkCorner", "kkPunt", "Punt, pinned: turned to the corner, half a swing", tags=["punt", "pin"])
def _():
    return punt(56, high=0.48, across=-0.04, lean=0.03, up=0.0, yaw=-0.30, side=-0.03, coil=0.85)


# ── kickoffs: a real run at it, off a tee ────────────────────────────────────────────────────────────────────────────────
#: from the kicker's start to the ball on its tee
TEE = (-0.75, 2.55)


def kickoff(n, high=0.60, across=0.14, hop=0.10, speed=1.0, low=False, slow=False):
    """Five steps, faster and faster. low: bent over it, the foot stays down (squib). slow: jogs up to it (onside)."""
    bx, bz = TEE
    k = FOOT
    vf = [(0, 0.9), (6, 1.9), (18, 2.9), (28, 2.9), (k, 1.9), (k + 6, 1.05), (k + 16, 0.45), (n - 2, 0.0), (n - 1, 0.0)] if not slow else [(0, 0.5), (8, 1.5), (18, 2.1), (28, 2.2), (k, 1.3), (k + 6, 0.6), (k + 14, 0.1), (n - 2, 0.0), (n - 1, 0.0)]
    vl = [(0, -0.35), (6, -0.85), (18, -0.95), (28, -0.35), (k, -0.10), (k + 6, 0.0), (n - 1, 0.0)]
    P = Man(n, vf, vl, 0.0).P[k]
    vf, vl = [(f, v * (bz - 0.13) / P[1]) for f, v in vf], [(f, v * (bx + 0.13) / P[0]) for f, v in vl]
    P = Man(n, vf, vl, 0.0).P
    yw = -0.32
    step = lambda sd, f, x=0.05: (sd, f, f + (4 if f < 26 else 10), 0, 0, (yw * (1 if f < 24 else 0.2), P[min(n - 1, f + 2)][0] + SGN[sd] * x, P[min(n - 1, f + 2)][1] + 0.04))
    c = 29
    land = (bx + 0.13, bz + 0.13 + hop * 1.5)
    plan = [step("n", -1), step("p", 5), step("n", 11), step("p", 17), step("n", 23), ("p", c, k + 2, 0, 0, (0.0, bx + 0.165, bz - 0.02)), ("p", k + 8, n + 9, 0, 0, (0.0, *land))]
    bow, eye = (0.34, (-0.05, 0.05, 0.8)) if low else (0.02, (-0.05, 0.10, 0.9))
    A, B = dict(l=(0.22, 0.62, -0.10), r=(0.20, 0.68, 0.18)), dict(l=(0.20, 0.68, 0.18), r=(0.22, 0.62, -0.10))
    keys = [(0, dict(h=(0, 0.475, 0), t=(0.24, 0, -0.30), b=(0.08, 0, 0.05), eye=(-0.3, 0.1, 2.2), **{**LOOSE_, **B})), (5, dict(e="io", h=(0, 0.468, 0), **A)), (11, dict(e="io", **B)), (17, dict(e="io", t=(0.26, 0, -0.34), **A)),
        (23, dict(e="io", h=(0, 0.462, 0), t=(0.20, 0, -0.38), b=(0.06, 0, 0.12), l=(0.33, 0.80, 0.10), r=(0.26, 0.62, -0.10), **OUT)),
        (c, dict(e="io", h=(0.03, 0.440, -0.05), t=(-0.08 if not low else 0.10, -0.22, -0.52), b=(-0.05, 0.04, -0.14), l=(0.37, 0.94, 0.02), r=(0.30, 0.66, -0.16), eye=(-0.12, 0.05, 0.8))),
        (k, dict(e="lin", h=(0.02, 0.455, -0.02), t=(bow * 0.6, -0.24, 0.04), b=(0.12 + bow * 0.3, 0.05, 0), l=(0.33, 0.84, 0.16), r=(0.33, 0.66, -0.16), eye=eye)),
        (k + 5, dict(e="lin", h=(0, 0.485 + hop, 0.02), t=(0.10 + bow, -0.14, 0.36), b=(0.20, 0.03, 0.06), l=(0.20, 0.74, 0.32), r=(0.35, 0.74, -0.16))),
        (k + 10, dict(e="io", h=(0, 0.478, 0.0), t=(0.14 + bow * 0.5, -0.04, 0.36), b=(0.14, 0, 0), eye=(0, 1.0 if low else 1.8, 5))),
        (k + 20, dict(e="io", h=(0, 0.468, 0.01), t=(0.18, 0, 0.05), b=(0.06, 0, 0), eye=(0, 1.0, 6), **LOOSE_)), (n - 1, dict(e="io"))]
    R = [q for q in plan if q[0] == "n"][-1][5]
    f0, w = 27, lambda f, x, y, z: (f, (x - P[f][0], y, z - P[f][1]))
    foot = [w(f0, R[1], ANK + 0.03, R[2] + 0.02), w(c - 1, R[1], ANK + 0.18, R[2] + 0.08), w(c + 1, bx - 0.10, ANK + 0.24, bz - 0.58), w(k - 1, bx - 0.035, 0.115, bz - 0.32), w(k, bx - 0.005, 0.105 if not slow else 0.15, bz - 0.045), w(k + 1, bx + 0.02, 0.145, bz + 0.18),
            w(k + 3, bx + 0.05, 0.16 + high * 0.24, bz + 0.40), w(k + 6, bx + 0.07 + across, 0.12 + high * 0.86, bz + 0.54), w(k + 9, bx + 0.07 + across, 0.12 + high, bz + 0.54), w(k + 13, bx + 0.05 + across * 0.5, 0.12 + high * 0.4, bz + 0.50),
            w(k + 18, land[0] - 0.19, ANK, land[1] + 0.24), w(n - 1, land[0] - 0.19, ANK, land[1] + 0.24)]
    pit = [(f0, 0.9), (c, 1.25), (k - 1, 1.05), (k, 1.0), (k + 4, 0.9), (k + 9, 0.6), (k + 18, 0.0), (n - 1, 0.0)]
    m = act(n, keys, vel=(vf, vl), plan=plan, every=6, tight=1.4, feet=[("n", foot, pit, [(f0, -0.35), (k, -0.30), (k + 9, 0.05), (k + 18, -0.15)], [(0, 0), (f0 - 1, 0), (f0, 1), (n - 1, 1)])])
    f = np.arange(n)
    m.c = (m.c & 1) | np.where((f < f0) & (m.c & 2 > 0) | (f >= k + 18), 2, 0)
    return m.out()


@kk("kkOff", "kkGoal", "Kickoff, deep: runs through it, right off the grass", tags=["kickoff", "deep"])
def _():
    return kickoff(58)


@kk("kkSquib", "kkGoal2", "Kickoff, squib: over the top of it, low", tags=["kickoff", "squib"])
def _():
    return kickoff(56, high=0.22, across=0.10, hop=0.0, low=True)


@kk("kkDribbler", "kkGoal2", "Onside: jogs up and clips the top of it", tags=["onside"])
def _():
    return kickoff(56, high=0.10, across=0.30, hop=0.0, low=True, slow=True)


# ── the man it comes down to ─────────────────────────────────────────────────────────────────────────────────────────────
READY = dict(lf=(0, 0.25, 0.95), rf=(0, 0.25, 0.95), lp=(-0.5, 0.8, 0), rp=(-0.5, 0.8, 0), le=(0.85, -0.5, -0.2), re=(0.85, -0.5, -0.2))
TUCKED = dict(r=(0.128, 0.735, 0.15), rf=(-0.62, 0.62, 0.48), rp=(-0.35, 0.35, -0.87), re=(0.5, -0.8, -0.45))


@kk("ptTrack", "idHips", "Under a kick: small steps, eyes up, hands low", tags=["return"])
def _():
    # (The game moves him. His feet only patter, so that nothing seems to slide.)
    up_ = lambda a, ph: max(0.0, s_(2 * a + ph)) * 0.035
    return loops(40, lambda a: dict(h=(0.014 * s_(a), 0.448 + 0.010 * s_(4 * a), -0.02), t=(0.02, 0.03 * s_(a), 0.0), b=(-0.10, 0, 0.03 * s_(a)), p=(0.145, ANK + up_(a, 0), 0.03, 0.15, 0.2), n=(0.145, ANK + up_(a, np.pi), -0.03, 0.15, 0.2), eye=(0.10 * s_(a), 3.6, 3.2),
        l=(0.25, 0.62 + 0.012 * s_(2 * a), 0.20), r=(0.25, 0.62 - 0.012 * s_(2 * a), 0.20), **READY)).out()


@kk("ptCatch", "gsSignal", "Takes a kick into his chest, then looks up the field", tags=["return"])
def _():
    # It is in his hands at frame 10, against his chest at 14 and under his arm at 21.
    n = 26
    B = dict(lf=(-0.25, 0.3, 0.9), rf=(-0.25, 0.3, 0.9), lp=(-0.35, 0.9, -0.2), rp=(-0.35, 0.9, -0.2), le=(0.6, -0.8, 0), re=(0.6, -0.8, 0))
    return act(n, [
        (0, dict(h=(0, 0.450, -0.01), t=(0.0, 0, 0), b=(-0.10, 0, 0), p=(0.16, ANK, 0.05, 0, 0.2), n=(0.16, ANK, -0.05, 0.1, 0.2), eye=(0, 3.4, 2.6), l=(0.20, 0.72, 0.26), r=(0.20, 0.72, 0.26), **READY)),
        (6, dict(e="io", h=(0, 0.455, 0.0), l=(0.105, 0.84, 0.29), r=(0.105, 0.84, 0.29), eye=(0, 2.0, 1.4), **B)),
        (10, dict(e="io", h=(0, 0.440, -0.01), eye=(0, 1.05, 0.7), l=(0.085, 0.79, 0.255), r=(0.085, 0.79, 0.255))),
        (14, dict(e="hit", h=(0, 0.415, -0.03), t=(0.20, 0, 0), b=(0.22, 0, 0), l=(0.035, 0.74, 0.20), r=(0.055, 0.70, 0.205), eye=(0, 0.72, 0.8))),
        (21, dict(e="io", h=(0, 0.440, 0.02), t=(0.22, 0, 0.05), b=(0.08, 0, 0), l=(0.24, 0.66, 0.14), lf=(0, 0, 1), lp=(-0.9, -0.2, 0), le=(0.8, -0.2, -0.5), eye=(0, 0.9, 6), n=(0.14, ANK, -0.10, 0.5, 0.2), **TUCKED)),
        (n - 1, dict(e="io"))], tight=1.45).out()


@kk("ptAway", "gsSignal", "Stay away from it: arms low, wiped apart twice", tags=["return"])
def _():
    n = 27
    A = dict(lf=(0.7, -0.6, 0.3), rf=(0.7, -0.6, 0.3), lp=(-0.2, -0.9, 0.2), rp=(-0.2, -0.9, 0.2), le=(0.9, 0.2, -0.3), re=(0.9, 0.2, -0.3))
    wide, near_ = dict(l=(0.42, 0.52, 0.16), r=(0.42, 0.52, 0.16)), dict(l=(-0.02, 0.50, 0.29), r=(-0.02, 0.45, 0.25))
    return act(n, [
        (0, dict(h=(0, 0.450, 0), t=(0.14, 0, 0), b=(0.04, 0, 0), p=(0.17, ANK, 0.04, 0, 0.25), n=(0.17, ANK, -0.05, 0.1, 0.25), eye=(0, 0.6, 2.5), l=(0.25, 0.60, 0.16), r=(0.25, 0.60, 0.16), **A)),
        (5, dict(e="io", h=(0, 0.425, -0.02), t=(0.26, 0, 0), b=(0.12, 0, 0), eye=(0.5, 0.4, 2), **near_)), (10, dict(e="hit", h=(0, 0.440, -0.04), t=(0.16, 0, 0.08), eye=(1.6, 0.8, 2), **wide)),
        (15, dict(e="io", h=(0, 0.425, -0.02), t=(0.26, 0, 0), eye=(0.2, 0.5, 2), **near_)), (20, dict(e="hit", h=(0, 0.440, -0.04), t=(0.16, 0, -0.08), eye=(-1.6, 0.8, 2), p=(0.17, ANK, -0.06, 0, 0.25), **wide)), (n - 1, dict(e="io", h=(0, 0.455, -0.03), l=(0.32, 0.56, 0.12), r=(0.32, 0.56, 0.12)))], tight=1.4).out()


# ── afterwards, and the one who gets a hand on it ────────────────────────────────────────────────────────────────────────
UPR_ = dict(p=(0.145, ANK, 0.04, 0, 0.15), n=(0.145, ANK, -0.04, 0.05, 0.2))


@kk("kkMissed", "frArms", "Missed it: both hands to his helmet, and his head goes down", tags=["after"])
def _():
    n = 54
    H = dict(lf=(-0.5, 0.75, -0.2), rf=(-0.5, 0.75, -0.2), lp=(-0.9, -0.3, 0.1), rp=(-0.9, -0.3, 0.1), le=(1, 0.05, 0.2), re=(1, 0.05, 0.2))
    return act(n, [
        (0, dict(h=(0, 0.473, 0.0), t=(0.10, 0, 0), b=(0.04, 0, 0), eye=(0, 1.8, 6), **UPR_, **LOOSE_)),
        # (He has seen it. One beat of nothing.)
        (6, dict(e="io", eye=(0.3, 1.9, 6))),
        (13, dict(e="snap", h=(0, 0.462, -0.02), t=(-0.04, 0, 0), b=(-0.06, 0, 0), l=(0.125, 0.955, 0.055), r=(0.125, 0.955, 0.055), eye=(0.2, 1.6, 6), **H)),
        (24, dict(e="io", t=(0.02, 0.02, 0.05))),
        (34, dict(e="io", h=(0, 0.440, -0.03), t=(0.34, 0, 0.0), b=(0.22, 0, 0), eye=(0, -0.2, 0.9))),
        (46, dict(e="io", h=(0, 0.436, -0.03), t=(0.36, 0.02, 0.0))), (n - 1, dict(e="io"))], tight=1.2).out()


#: when the holder's hand comes down on the kicker's helmet, twice (frames); he stands as the kicks above leave the two of them
SLAPS = (21, 29)


@kk("kkPatted", "clPump", "Good: a fist, and his helmet gets slapped", tags=["after"])
def _():
    n = 50
    F = dict(lf=(-0.2, 0.9, 0.3), rf=(-0.2, 0.9, 0.3), lp=(-0.7, 0, -0.6), rp=(-0.7, 0, -0.6), le=(0.9, -0.4, 0), re=(0.9, -0.4, 0))
    a, b = SLAPS
    keys = [(0, dict(h=(0, 0.473, 0.0), t=(0.10, 0, 0), b=(0.04, 0, 0), eye=(0, 1.8, 6), **UPR_, **LOOSE_)),
            (5, dict(e="io", h=(0, 0.440, -0.02), t=(0.20, 0, 0), b=(0.10, 0, 0), r=(0.22, 0.60, 0.16), l=(0.24, 0.58, 0.10), **F)),
            (10, dict(e="snap", h=(0, 0.490, 0.0), t=(-0.02, 0, 0.08), b=(-0.06, 0, 0.10), r=(0.21, 0.98, 0.17), l=(0.24, 0.66, 0.14), eye=(0, 1.4, 5))),
            (a - 2, dict(e="io", h=(0, 0.470, 0.0), t=(0.06, 0, 0), b=(0.02, 0, 0), r=(0.22, 0.74, 0.20), eye=(0, 1.0, 5)))]
    for f in (a, b):
        keys += [(f + 1, dict(e="hit", h=(0, 0.450, 0.03), t=(0.20, 0.03, 0), b=(0.16, 0, 0), eye=(0, 0.3, 2.5))), (f + 5, dict(e="io", h=(0, 0.468, 0.01), t=(0.10, 0, 0), b=(0.05, 0, 0), eye=(-0.4, 0.9, 4)))]
    keys += [(42, dict(e="io", t=(0.06, 0, -0.35), b=(0.02, 0, -0.10), l=(0.24, 0.62, 0.12), eye=(-1.6, 0.9, 1.0))), (n - 1, dict(e="io"))]
    return act(n, keys, tight=1.3).out()


@kk("kkPats", "gsClap", "Good: the holder jumps up and slaps the kicker's helmet", tags=["after"])
def _():
    n = 50
    a, b = SLAPS
    m = act(n, [
        (0, dict(h=(0, 0.296, -0.07), t=(0.10, 0.02, -0.40), b=(0.0, 0, -0.30), p=(0.10, 0.075, -0.24, 1.25, 0.0), n=(0.15, ANK, 0.13, 0, 0.35), eye=(-4, 2.2, 1.4), l=(0.22, 0.50, 0.18), r=(0.15, 0.50, 0.16), lf=(0, -0.4, 0.9), rf=(0, -0.4, 0.9))),
        (9, dict(e="io", h=(0.0, 0.390, 0.05), t=(0.36, 0, -0.10), b=(0.08, 0, -0.05), p=(0.12, ANK, 0.00, 0.6, 0.2), n=(0.15, ANK, 0.13, 0.1, 0.25), l=(0.28, 0.66, 0.05), r=(0.28, 0.66, 0.05), eye=(-0.4, 0.9, 1.5))),
        (16, dict(e="snap", h=(0.0, 0.480, 0.07), t=(0.10, 0, -0.18), b=(0.0, 0, -0.12), p=(0.14, ANK, 0.02, 0.35, 0.2), n=(0.15, ANK, 0.13, 0.1, 0.25), r=(0.20, 1.10, 0.10), rf=(0, 0.8, 0.5), re=(1, 0.2, 0), eye=(-0.2, 0.90, 1.0))),
        (a, dict(e="hit", h=(0.0, 0.465, 0.11), t=(0.22, 0, -0.10), b=(0.10, 0, 0.0))),
        (a + 4, dict(e="io", h=(0.0, 0.480, 0.08), t=(0.10, 0, -0.18), r=(0.20, 1.10, 0.14))),
        (b, dict(e="hit", h=(0.0, 0.465, 0.11), t=(0.22, 0, -0.10), b=(0.10, 0, 0.0))),
        (b + 8, dict(e="io", h=(0.0, 0.470, 0.10), t=(0.10, 0, -0.15), b=(0.02, 0, 0), eye=(-0.6, 1.0, 1.5), **LOOSE_)), (n - 1, dict(e="io"))], tight=1.35)
    # (His palm on the back of that helmet, up, and on it again.)
    on_, off = (-0.13, 0.79, 0.485), (-0.17, 1.09, 0.28)
    m.hand("n", [(0, off), (a - 3, off), (a, on_), (a + 1, on_), (a + 4, off), (b - 3, off), (b, on_), (b + 1, on_), (b + 6, (-0.20, 0.92, 0.27)), (n - 1, (-0.24, 0.78, 0.2))],
           [(0, (0.0, 0.85, 0.5)), (a - 3, (0.0, 0.85, 0.5)), (a, (0.05, 0.25, 0.97)), (a + 4, (0.0, 0.8, 0.6)), (b, (0.05, 0.25, 0.97)), (b + 6, (0.1, 0.3, 0.9))],
           [(0, (0, -0.4, 0.9)), (a - 3, (0, -0.5, 0.86)), (a, (0, -0.97, 0.25)), (a + 4, (0, -0.6, 0.8)), (b, (0, -0.97, 0.25))], [(0, (-0.9, 0.1, -0.3))], [(0, 0), (11, 0), (16, 1), (b + 5, 1), (b + 12, 0)])
    return m.out()


#: when his hand is on the ball
GOT = 12


@kk("kkGot", "swOne", "Gets a hand on a kick and looks for the ball", tags=["block"])
def _():
    n = 42
    O = dict(l=(0.30, 0.86, 0.10), lf=(0.3, 0.6, 0.7), lp=(-0.2, -0.9, 0.3), le=(0.9, -0.2, -0.3))
    return act(n, [
        (0, dict(h=(0, 0.44, 0), t=(0.26, 0, 0), b=(0.08, 0, 0), p=(0.17, ANK, 0.04, 0, 0.2), n=(0.17, ANK, -0.04, 0, 0.2), eye=(0, 1.0, 4), l=(0.27, 0.68, 0.12), r=(0.27, 0.68, 0.12), lf=(0, 0, 1), rf=(0, 0, 1), lp=(-0.9, -0.2, 0), rp=(-0.9, -0.2, 0))),
        (4, dict(e="io", h=(0, 0.390, -0.02), t=(0.42, 0, 0), b=(0.12, 0, 0), l=(0.29, 0.66, 0.02), r=(0.29, 0.62, -0.04))),
        (GOT, dict(e="io", h=(0.01, 0.580, 0.03), t=(-0.02, -0.16, 0.12), b=(-0.05, -0.14, 0.12), p=(0.15, ANK + 0.14, 0.12, 0.8, 0.1), n=(0.14, ANK + 0.09, -0.12, 1.0, 0.1), r=(0.12, 1.17, 0.14), rf=(0.0, 0.98, 0.15), rp=(-0.05, -0.1, 1), re=(1, 0.1, -0.1), eye=(-0.2, 1.4, 1.2), **O)),
        (GOT + 3, dict(e="hit", h=(0.01, 0.560, 0.03), b=(0.12, -0.05, 0.25), r=(0.10, 0.98, 0.33), rf=(0, 0.35, 0.93), rp=(0, -0.93, 0.35))),
        (22, dict(e="io", h=(0, 0.410, 0.02), t=(0.26, 0, 0.10), b=(0.10, 0, 0), p=(0.18, ANK, 0.08, 0, 0.2), n=(0.18, ANK, -0.05, 0.1, 0.2), l=(0.32, 0.72, 0.16), r=(0.32, 0.70, 0.18), eye=(0.6, 0.1, 2.2))),
        (31, dict(e="io", h=(0, 0.430, 0.0), t=(0.30, 0, 0.25), b=(0.10, 0, 0.15), eye=(1.6, 0.1, 2.0))), (n - 1, dict(e="io"))], tight=1.15).out()
