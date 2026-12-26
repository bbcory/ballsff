"""Pack nfl-wild: what only happens at the Lot, once a night. Up the fence and a flip off it, after a score beside it.
Few and rare on purpose. The fence is in front of him, FENCE heights from where he starts; the ball is in his right arm all along."""
from two_kit import P, draw, two
from act import *
from two_park import BALLR, UPR

MOVES = {}
FENCE = 1.10
SOLE = 0.045


def move(f):
    MOVES[f.__name__] = f
    return f


def turned(th, h, d, f, x=0.12, rel=0.25):
    """In the air, turned right round by `th`: his feet are `d` under his hips and `f` ahead of them as HE sees it, and he looks where his chest looks."""
    c, s = np.cos(th), np.sin(th)
    at_ = lambda y, z: (h[1] + y * c - z * s, h[2] + y * s + z * c)
    foot = lambda sx, dd, ff: (x, *at_(-dd, ff), th + rel, 0.1)
    e = at_(0.42, 2.2)
    return dict(h=h, t=(th, 0, 0), p=foot(1, d, f), n=foot(-1, d - 0.02, f - 0.05), eye=(0, *e))


@move
def clFence():
    # two steps up it, a push, and all the way over backwards; down on both feet in front of it, and there you are
    W, T = FENCE - SOLE, -2 * np.pi
    wall = lambda y, x=0.10: (x, y, W, -1.5, 0.05)
    L = lambda l, lf=(0.3, 0.3, 0.9), lp=(-0.5, -0.8, 0.2), le=(0.8, -0.3, -0.5): dict(l=l, lf=lf, lp=lp, le=le)
    m = act(76, [
        (0, dict(h=(0, 0.475, 0.0), t=(0.22, 0, 0.05), b=(0.10, 0, 0), p=(0.10, ANK, 0.18, 0, 0.1), n=(0.10, ANK + 0.05, -0.16, 0.8, 0), eye=(0, 1.2, 3), **BALLR, **L((0.20, 0.62, -0.02)))),
        (6, dict(e="io", h=(0, 0.46, 0.26), t=(0.16, 0, -0.05), n=(0.10, ANK, 0.46, 0, 0.1), p=(0.10, ANK, 0.18, 0.75, 0.1), eye=(0, 1.5, 2.4), **L((0.16, 0.74, 0.26)))),
        (17, dict(e="io", h=(0, 0.64, 0.62), t=(0.0, 0, 0.06), b=(0.06, 0, 0), p=wall(0.52), n=(0.10, ANK, 0.46, 0.85, 0.05), eye=(0, 2.0, 1.9), **L((0.26, 0.95, 0.22), (0, 0.9, 0.4), (0.1, -0.3, 0.95)))),
        (28, dict(e="io", h=(0, 0.95, 0.58), t=(-0.36, 0, -0.05), n=wall(0.86, 0.17), p=wall(0.52), eye=(0, 2.7, 0.9), **L((0.31, 1.03, 0.10), (0.2, 0.95, 0.1), (0.1, -0.1, 1)))),
        (33, dict(e="io", h=(0, 1.08, 0.46), t=(-1.0, 0, 0), b=(-0.06, 0, 0), n=wall(0.86, 0.17), p=wall(0.80, 0.14), eye=(0, 2.3, -1.6), **L((0.31, 1.02, 0.02), (0.4, 0.9, 0.0), (0.1, -0.1, 1)))),
        (43, dict(e="io", b=(0.12, 0, 0), **turned(-2.35, (0, 1.19, 0.22), 0.32, 0.13, 0.16), **L((0.385, 0.66, 0.16), (0.3, -0.3, 0.9), (-0.8, -0.5, -0.1), (0.9, 0.1, -0.4)))),
        (50, dict(e="io", b=(0.14, 0, 0), **turned(-3.95, (0, 1.14, 0.06), 0.29, 0.13, 0.15))),
        (56, dict(e="io", b=(0.14, 0, 0), **turned(-5.30, (0, 0.88, -0.06), 0.36, 0.10, 0.16), **L((0.32, 0.70, 0.12), (0.5, 0.0, 0.85), (-0.1, -0.98, 0)))),
        (61, dict(e="io", h=(0, 0.52, -0.12), t=(T + 0.36, 0, 0), b=(0.16, 0, 0), p=(0.17, ANK, -0.06, T, 0.25), n=(0.17, ANK, -0.11, T, 0.25), eye=(0, 0.6, 2.5), **L((0.36, 0.78, 0.08), (0.6, 0.2, 0.75), (-0.1, -0.95, 0.2)))),
        (65, dict(e="io", h=(0, 0.395, -0.13), t=(T + 0.48, 0, 0), b=(0.18, 0, 0))),
        (72, dict(e="io", h=(0, 0.485, -0.09), t=(T + 0.0, 0, 0), b=(0.0, 0, 0), eye=(0, 1.05, 4), l=UPR["l"], lf=UPR["lf"], lp=UPR["lp"], le=UPR["le"])),
        (75, dict(e="io", h=(0, 0.485, -0.09)))], tight=1.5)
    return m.out()


GROUND = ("clFence",)
INFO = dict(clFence=("clFlex", "Lot: up the fence and a flip off it"))
