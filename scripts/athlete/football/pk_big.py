"""Pack nfl-big: what a man does after a big moment on defense, each moment with its own, and a loose ball. Every one is under three seconds.
Nothing at anybody's throat, nothing like a weapon, and nobody's own signature move. Which man does which: big-moments.ts.
In those after a pick the ball is in his right arm, so only his left does anything."""
from act import *
from amoves import STAND

MOVES = {}
UPR = dict(STAND, h=(0, 0.468, 0), p=(0.20, ANK, 0.05, 0, 0.35), n=(0.20, ANK, -0.04, 0, 0.35))
OUT_ = dict(l=(0.32, 0.70, 0.27), r=(0.32, 0.70, 0.27), lf=(0, -0.2, 0.95), rf=(0, -0.2, 0.95))
WIDE_ = dict(p=(0.25, ANK, 0.06, 0, 0.45), n=(0.25, ANK, -0.04, 0, 0.45))
IN = dict(lf=(-0.5, 0.5, 0.7), rf=(-0.5, 0.5, 0.7), lp=(-0.8, 0, -0.5), rp=(-0.8, 0, -0.5), le=(0.9, -0.5, -0.1), re=(0.9, -0.5, -0.1))
FLATP = dict(lf=(0, 0.95, 0.3), lp=(0, -0.3, 0.95), le=(0.7, -0.7, 0))


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def show(n, keys, tight=1.0):
    """Standing there: his weight goes from foot to foot under whatever he is doing, and he never stops dead."""
    m = act(n, keys, tight=tight)
    w = 2 * np.pi * np.arange(n) / 26
    on = k1([(0, 0), (6, 1), (n - 7, 1), (n - 1, 0)], n)
    m.h[:, 0] += 0.014 * np.sin(w) * on
    m.h[:, 1] += 0.006 * np.cos(2 * w) * on
    m.legs(0.16, 0.992)
    for b, ax, by in (("spine", Y, 0.05), ("chest", Z, 0.04), ("armp", X, 0.05), ("armn", X, -0.05)):
        m.q[:, I(b)] = mul(axis(ax, by * np.sin(w) * on), m.q[:, I(b)])
    return m.out()


def end(n, **more):
    return (n - 1, dict(UPR, **{"e": "io", **more}))


# ── a sack ──────────────────────────────────────────────────────────────────
@one("clStomp", "Sack: heaves a sack of potatoes over his shoulder, and what a weight it is")
def bmSack():
    low = dict(l=(0.13, 0.52, 0.34), r=(0.13, 0.52, 0.34), lf=(-0.2, -0.8, 0.5), rf=(-0.2, -0.8, 0.5), lp=(-0.9, 0, 0.2), rp=(-0.9, 0, 0.2))
    up = dict(l=(0.10, 0.95, 0.20), r=(0.15, 0.98, 0.10), lf=(-0.7, 0.5, -0.4), rf=(0.1, 0.5, -0.85), lp=(-0.4, -0.2, -0.9), rp=(-0.8, -0.5, 0), le=(0.8, -0.4, 0.4), re=(0.9, 0.1, 0.4))
    return show(78, [(0, UPR), (4, dict(OUT_, e="io", h=(0, 0.43, -0.02), t=(0.45, 0, 0.04))), (10, dict(low, **WIDE_, e="io", h=(0, 0.375, -0.05), t=(0.78, 0, 0.10), b=(0.20, 0, 0), eye=(0, 0.1, 1.2))), (15, dict(e="io", h=(0, 0.365, -0.05))), (25, dict(up, e="io", h=(-0.02, 0.45, 0), t=(0.20, 0.10, -0.22), b=(0.02, 0.05, -0.15), eye=(0.8, 0.95, 4))),
                     (33, dict(e="io", h=(-0.03, 0.43, 0), t=(0.30, 0.12, -0.20))), (41, dict(e="io", h=(0.02, 0.45, 0), t=(0.22, 0.02, -0.18), eye=(-0.6, 0.95, 4))), (50, dict(e="io", h=(-0.03, 0.435, 0), t=(0.28, 0.12, -0.20), eye=(1.0, 0.95, 4))), (62, dict(e="io", l=(0.34, 0.62, 0.20), r=(0.34, 0.62, 0.20), h=(0, 0.455, 0), t=(0.20, 0, 0), b=(0.05, 0, 0))), end(78)])


@one("clFlex", "Sack: dusts off his hands, one, two, three. That's that")
def bmDust():
    a = lambda s: dict(e="io", l=(0.035, 0.93 + 0.085 * s, 0.33), r=(0.035, 0.93 - 0.085 * s, 0.33), lf=(-0.1, 0.75, 0.65), rf=(-0.1, 0.75, 0.65), lp=(-1, 0, 0), rp=(-1, 0, 0), le=(0.9, -0.4, 0), re=(0.9, -0.4, 0))
    return show(66, [(0, UPR), (8, dict(a(1), **WIDE_, h=(0, 0.455, -0.02), t=(-0.04, 0, 0.12), b=(-0.10, 0, 0.12), eye=(1.2, 0.95, 3))), (14, a(-1)), (20, a(1)), (26, a(-1)), (32, a(1)), (38, a(-1)),
                     (47, dict(e="io", l=(0.42, 0.72, 0.12), r=(0.42, 0.72, 0.12), lf=(0.6, 0.1, 0.75), rf=(0.6, 0.1, 0.75), lp=(0, 0.9, 0.35), rp=(0, 0.9, 0.35), le=(0.3, -0.85, -0.4), re=(0.3, -0.85, -0.4), h=(0, 0.474, 0), t=(-0.02, 0, 0), b=(-0.08, 0, 0), eye=(0.8, 1.0, 4))), (54, dict(e="io", eye=(-0.8, 1.0, 4))), end(66)])


@one("clHammer", "Sack: crumples it up and drops it in the bin")
def bmBin():
    ball = lambda s: dict(e="io", l=(0.055 + 0.012 * s, 0.79, 0.28), r=(0.055 + 0.012 * s, 0.79 + 0.02 * s, 0.28), lf=(-0.6, 0.5 + 0.3 * s, 0.6), rf=(-0.6, 0.5 - 0.3 * s, 0.6), lp=(-0.9, 0, -0.2), rp=(-0.9, 0, -0.2), le=(0.9, -0.4, 0), re=(0.9, -0.4, 0))
    return show(72, [(0, UPR), (8, dict(ball(1), h=(0, 0.455, 0), t=(0.18, 0, 0), b=(0.08, 0, 0), eye=(0, 0.7, 1.3))), (13, ball(-1)), (18, ball(1)), (23, ball(-1)),
                     (31, dict(e="io", r=(0.24, 1.02, 0.10), rf=(0, 0.6, -0.7), rp=(0, 0.75, 0.6), re=(1, 0.1, 0.2), l=(0.24, 0.72, 0.22), h=(0, 0.475, 0), t=(-0.02, 0, -0.25), b=(-0.04, 0, -0.12), eye=(-0.8, 0.8, 3))),
                     (39, dict(e="io", r=(0.13, 1.06, 0.33), rf=(0, -0.2, 0.95), rp=(0, -0.95, -0.2), re=(1, 0, 0.2), t=(0.12, 0, 0.10), b=(0.06, 0, 0.06))), (50, dict(e="io", r=(0.13, 1.03, 0.34), rf=(0, -0.7, 0.7), rp=(0, -0.7, -0.7))), end(72)])


# ── a pass knocked down ─────────────────────────────────────────────────────
@one("clPump", "Broken up: shuts the door, and turns the key")
def bmDoor():
    open_ = dict(l=(0.40, 0.82, 0.24), r=(0.40, 0.82, 0.24), lf=(0.1, 0.7, 0.7), rf=(0.1, 0.7, 0.7), lp=(-0.75, 0, 0.65), rp=(-0.75, 0, 0.65), le=(0.8, -0.6, 0), re=(0.8, -0.6, 0))
    shut = dict(l=(0.085, 0.82, 0.37), r=(0.085, 0.82, 0.37), lf=(0, 0.95, 0.25), rf=(0, 0.95, 0.25), lp=(-0.1, -0.2, 0.95), rp=(-0.1, -0.2, 0.95))
    return show(74, [(0, UPR), (9, dict(open_, **WIDE_, e="io", h=(0, 0.46, -0.03), t=(0.02, 0, 0), b=(-0.08, 0, 0), eye=(0, 0.9, 3))), (17, dict(shut, e="io", h=(0, 0.45, 0.04), t=(0.24, 0, 0), b=(0.08, 0, 0))), (24, dict(e="io")),
                     (32, dict(e="io", l=(0.28, 0.62, 0.12), lf=(0.2, -0.7, 0.6), lp=(-0.9, -0.3, 0), r=(0.10, 0.72, 0.36), rf=(-0.1, 0.1, 0.98), rp=(-0.95, 0, 0), re=(0.9, -0.5, -0.1), eye=(-0.3, 0.7, 1.5))), (39, dict(e="io", rp=(0, 0.95, 0.1))), (45, dict(e="io", rp=(-0.95, 0, 0))), (51, dict(e="io", rp=(0, 0.95, 0.1))),
                     (60, dict(e="io", r=(0.30, 0.66, 0.14), rf=(0.2, -0.5, 0.7), rp=(-0.9, -0.3, 0), eye=(0, 0.95, 4))), end(74)])


@one("clPump", "Broken up: breathes on the window and wipes it clean")
def bmWipe():
    c = lambda a: dict(e="io", l=(0.17 + 0.15 * np.cos(a), 0.97 + 0.12 * np.sin(a), 0.33), **FLATP)
    return show(70, [(0, UPR), (8, dict(c(0), **WIDE_, h=(0, 0.44, 0.03), t=(0.24, 0.05, -0.16), b=(0.06, 0, -0.06), eye=(0.5, 0.95, 1.2)))] + [(8 + 4 * j, c(np.pi / 2 * j)) for j in range(1, 11)] + [(56, dict(e="io", l=(0.31, 0.68, 0.16), lf=(0.1, -0.4, 0.9), lp=(-0.9, -0.3, 0), t=(0.02, 0, 0), b=(-0.04, 0, 0), eye=(0, 0.95, 3))), end(70)])


@one("clArms", "Broken up: waves it off, arms across and wide, twice")
def bmWave():
    x = dict(l=(-0.06, 0.70, 0.34), r=(-0.02, 0.66, 0.29), lf=(-0.7, -0.3, 0.6), rf=(-0.7, -0.3, 0.6), lp=(-0.2, -0.9, -0.2), rp=(-0.2, -0.9, -0.2), le=(1, 0.1, 0), re=(1, 0.1, 0))
    o = dict(l=(0.47, 0.90, 0.02), r=(0.47, 0.90, 0.02), lf=(0.9, 0.15, 0.1), rf=(0.9, 0, 0.3), lp=(0, -0.95, 0.1), rp=(0, -0.95, 0.1), le=(0.1, -0.5, -0.8), re=(0.1, -0.5, -0.8))
    return show(60, [(0, UPR), (4, dict(OUT_, e="io")), (9, dict(x, **WIDE_, e="io", h=(0, 0.43, 0), t=(0.30, 0, 0), b=(0.10, 0, 0), eye=(0, 0.8, 4))), (16, dict(o, e="io", h=(0, 0.445, 0), t=(0.14, 0, 0), b=(-0.04, 0, 0))), (23, dict(e="io")), (30, dict(x, e="io", h=(0, 0.43, 0), t=(0.30, 0, 0), b=(0.10, 0, 0))), (38, dict(o, e="io", h=(0, 0.445, 0), t=(0.12, 0, 0), b=(-0.06, 0, 0))), (46, dict(e="io")), end(60)])


# ── stopped on fourth down ──────────────────────────────────────────────────
@one("clFirst", "Fourth-down stop: winds his arm right round and points the other way. Our ball")
def bmTurn():
    # (The arm goes over the top from in front of him to behind him, his whole body after it, and there it stays: high, and shaken twice.)
    pt = lambda o: dict(e="io", r=(0.39, 0.98 + 0.03 * o, 0.12), rf=(0.80, 0.42, 0.05), rp=(0, -0.9, -0.3), re=(0.3, -0.5, 0.6), h=(-0.03, 0.455 + 0.008 * o, 0), t=(0.04, 0.05, -0.55), b=(-0.05, 0.04, -0.36), l=(0.30, 0.66, 0.02), eye=(-3, 1.0, -0.8))
    return show(80, [(0, UPR), (8, dict(WIDE_, e="io", r=(0.18, 0.88, 0.38), rf=(0, 0.2, 0.95), rp=(-0.9, 0, 0), re=(0.8, -0.6, 0), h=(0.02, 0.43, 0.02), t=(0.22, 0, 0.30), b=(0.04, 0, 0.15), eye=(0, 0.9, 4))), (18, dict(e="io", r=(0.21, 1.14, 0.16), rf=(0, 1, 0), re=(0.9, 0, 0.2), t=(0.06, 0, -0.10), b=(-0.04, 0, -0.10))),
                     (28, pt(1)), (35, pt(-1)), (42, pt(1)), (49, pt(-1)), (56, pt(1)), (63, dict(pt(0), e="io")), end(80)])


@one("clPump", "Fourth-down stop: waves the offense goodbye, off you go")
def bmBye():
    # (Slow and wide, the whole arm from the shoulder, above his helmet: it has to be seen from the stands.)
    w = lambda s: dict(e="io", l=(0.27 + 0.17 * s, 1.19 - 0.05 * abs(s), 0.12), lf=(0.55 * s, 0.85, 0.1), lp=(0, 0.05, 1), le=(0.8, -0.2, -0.1), h=(0.035 * s, 0.468, 0), t=(-0.02, -0.10 * s, 0.06), b=(-0.08, -0.12 * s, 0.05))
    return show(80, [(0, UPR), (10, dict(w(1), **WIDE_, eye=(0.4, 1.0, 4)))] + [(10 + 10 * j, w((-1) ** j)) for j in range(1, 6)] + [(69, dict(e="io", l=(0.33, 0.64, 0.14), lf=(0.2, -0.5, 0.8), lp=(-0.9, -0.3, 0), h=(0, 0.468, 0), t=(0.1, 0, 0), b=(0, 0, 0))), end(80)])


@one("clHammer", "Fourth-down stop: digs in and shovels them out, twice")
def bmDig():
    dig = dict(l=(0.02, 0.60, 0.40), r=(0.16, 0.66, 0.22), lf=(-0.2, -0.6, 0.75), rf=(-0.6, -0.4, 0.7), lp=(-0.9, 0.2, 0), rp=(-0.6, -0.6, -0.2), le=(0.9, -0.2, 0), re=(1, 0, -0.2))
    fling = dict(l=(0.32, 0.98, 0.18), r=(-0.02, 0.84, 0.26), lf=(0.4, 0.8, 0.1), rf=(-0.7, 0.6, 0.3), lp=(-0.7, 0, 0.6), rp=(-0.5, -0.3, -0.7), le=(0.9, -0.3, -0.2), re=(0.9, -0.4, 0.2))
    d = dict(dig, **WIDE_, e="io", h=(0, 0.385, -0.03), t=(0.66, 0, -0.10), b=(0.18, 0, -0.05), eye=(0, 0.1, 1.2))
    f = dict(fling, e="io", h=(0.02, 0.46, 0), t=(0.08, -0.05, 0.40), b=(-0.02, 0, 0.25), eye=(2.0, 0.9, 1.5))
    return show(80, [(0, UPR), (10, d), (15, dict(e="io", h=(0, 0.375, -0.02))), (25, f), (31, dict(e="io")), (42, d), (46, dict(e="io", h=(0, 0.375, -0.02))), (56, f), (62, dict(e="io")), end(80)])


# ── the ball knocked out ────────────────────────────────────────────────────
@one("clShimmy", "Forced fumble: butterfingers. It slips from hand to hand, and he can't hold it")
def bmButter():
    j = lambda s, y: dict(e="io", l=(0.09 - 0.05 * s, y + 0.035 * s, 0.32), r=(0.09 + 0.05 * s, y - 0.035 * s, 0.32), h=(0.015 * s, 0.445, 0), t=(0.20, 0.06 * s, 0.08 * s))
    up = dict(lf=(-0.2, 0.3, 0.9), rf=(-0.2, 0.3, 0.9), lp=(-0.2, 0.9, -0.2), rp=(-0.2, 0.9, -0.2), le=(0.9, -0.5, 0), re=(0.9, -0.5, 0))
    return show(72, [(0, UPR), (8, dict(up, **WIDE_, **j(1, 0.76), b=(0.06, 0, 0), eye=(0, 0.75, 1.1))), (13, j(-1, 0.80)), (18, j(1, 0.76)), (23, j(-1, 0.82)), (28, j(1, 0.76)),
                     (36, dict(e="io", l=(0.20, 0.56, 0.32), r=(0.20, 0.56, 0.32), lf=(0.1, -0.7, 0.7), rf=(0.1, -0.7, 0.7), lp=(0, 0.6, 0.8), rp=(0, 0.6, 0.8), h=(0, 0.42, 0), t=(0.42, 0, 0), b=(0.14, 0, 0), eye=(0, 0.0, 1.0))),
                     (48, dict(e="io", l=(0.42, 0.74, 0.12), r=(0.42, 0.74, 0.12), lf=(0.6, 0.1, 0.75), rf=(0.6, 0.1, 0.75), lp=(0, 0.9, 0.35), rp=(0, 0.9, 0.35), le=(0.3, -0.85, -0.4), re=(0.3, -0.85, -0.4), h=(0, 0.465, 0), t=(0.0, 0, 0), b=(-0.06, 0, 0), eye=(0, 1.0, 4))), (56, dict(e="io")), end(72)])


@one("clBow", "Forced fumble: two fingers in somebody's pocket, and into his own with it")
def bmPocket():
    return show(74, [(0, UPR), (10, dict(e="io", l=(0.15, 0.66, 0.40), lf=(-0.1, -0.5, 0.85), lp=(-0.8, -0.4, 0), le=(0.8, -0.5, 0), h=(0.02, 0.43, 0.04), t=(0.34, 0, -0.22), b=(0.10, 0, -0.08), eye=(-1.5, 0.95, 2.5))), (17, dict(e="io", eye=(1.5, 0.95, 2.5))), (25, dict(e="io", l=(0.17, 0.84, 0.34), lf=(-0.1, 0.2, 0.95), h=(0.01, 0.455, 0.01), t=(0.12, 0, -0.06), b=(0.02, 0, 0), eye=(0.2, 0.85, 1.2))), (32, dict(e="io")),
                     (43, dict(e="io", l=(0.225, 0.52, 0.04), lf=(-0.1, -0.95, 0.1), lp=(-0.95, 0, 0), le=(0.8, 0.2, -0.6), t=(0.12, 0.08, 0.10), eye=(1.0, 0.4, 1.2))), (49, dict(e="io", l=(0.225, 0.50, 0.04))), (54, dict(e="io", l=(0.225, 0.53, 0.04))), (61, dict(e="io", h=(0, 0.468, 0), t=(0.02, 0, 0), b=(-0.05, 0, 0), eye=(0, 1.0, 4))), end(74)])


# ── an interception (the ball in his right arm) ─────────────────────────────
TUCKED = dict(r=(0.128, 0.735, 0.15), rf=(-0.62, 0.62, 0.48), rp=(-0.35, 0.35, -0.87), re=(0.5, -0.8, -0.45))


@one("gsPoint", "Pick: reads him like a book, a finger down the page, and turns it")
def bmRead():
    pg = lambda y, x=0.10: dict(e="io", l=(x, y, 0.30), lf=(-0.55, 0.25, 0.8), lp=(-0.3, -0.9, -0.2), le=(0.9, -0.5, 0))
    return show(74, [(0, dict(UPR, **TUCKED)), (9, dict(pg(0.88), h=(0, 0.46, 0), t=(0.12, 0, -0.05), b=(0.08, 0, 0), eye=(0, 0.72, 1.0))), (17, pg(0.83, 0.03)), (22, pg(0.84, 0.13)), (30, pg(0.79, 0.04)), (37, dict(pg(0.80, 0.02), lf=(-0.7, 0.4, 0.6))), (46, dict(e="io", l=(0.27, 0.90, 0.28), lf=(0.5, 0.6, 0.6), lp=(0.2, 0.3, 0.9))), (53, dict(e="io", l=(0.32, 0.80, 0.24), lf=(0.6, 0.2, 0.75), lp=(0, 0.95, 0.2), eye=(0.5, 0.95, 4), t=(0.02, 0, 0), b=(-0.04, 0, 0))), end(74, **TUCKED)])


@one("gsPoint", "Pick: a hand over his eyes, looking for whoever threw it, left and right")
def bmLook():
    o = dict(l=(0.075, 1.045, 0.205), lf=(-0.95, 0.1, 0.2), lp=(0, -0.95, -0.2), le=(0.9, 0.1, 0.3))
    return show(72, [(0, dict(UPR, **TUCKED)), (9, dict(o, e="io", h=(0, 0.45, 0.02), t=(0.20, 0, 0.10), b=(0.04, 0, 0.10), eye=(0.5, 0.95, 4))), (20, dict(e="io", t=(0.20, 0, 0.35), b=(0.04, 0, 0.35), eye=(3, 0.95, 2.5))), (27, dict(e="io")), (41, dict(e="io", t=(0.20, 0, -0.32), b=(0.04, 0, -0.35), eye=(-3, 0.95, 2.5))), (48, dict(e="io")), (58, dict(e="io", l=(0.32, 0.70, 0.18), lf=(0.2, -0.2, 0.95), lp=(-0.9, -0.3, 0), le=(0.9, -0.3, -0.4), t=(0.06, 0, 0), b=(0, 0, 0), eye=(0, 0.95, 4))), end(72, **TUCKED)])


# ── a loose ball ────────────────────────────────────────────────────────────
@one("clFirst", "Loose ball: that way! One arm out as far as it goes, stamping, and again")
def lbPoint():
    pt = lambda o: dict(e="io", r=(0.44, 0.86 + 0.035 * o, 0.16 + 0.02 * o), rf=(0.95, 0.1, 0.25), rp=(0, -0.95, 0.1), re=(0.2, -0.6, -0.7), h=(-0.03, 0.44 + 0.012 * o, 0), t=(0.14, 0.10, -0.20))
    return show(64, [(0, UPR), (7, dict(pt(1), **WIDE_, b=(0.02, 0.05, -0.15), l=(0.30, 0.66, 0.16), eye=(0.6, 1.0, 4))), (13, pt(-1)), (19, pt(1)), (25, pt(-1)), (31, dict(pt(1), eye=(-2.5, 0.95, 2.5))), (38, pt(0)), (46, pt(1)), end(64)])


def pile(n, high, across, first):
    """On to a heap of men: he goes up and over, comes down on his chest on whoever is there already, and stays."""
    m = act(n, [(0, dict(UPR, h=(0, 0.44, 0), t=(0.55, 0, 0), l=(0.27, 0.72, 0.24), r=(0.27, 0.72, 0.24), p=(0.13, ANK, 0.10, 0, 0.1), n=(0.13, 0.12, -0.28, 0.8, 0.1), eye=(0, 0.3, 2))), (5, dict(e="io", h=(0, 0.47, 0.02), t=(0.95, 0, 0), l=(0.24, 0.90, 0.24), r=(0.24, 0.90, 0.24), p=(0.13, 0.12, -0.20, 0.8, 0.1), n=(0.13, 0.22, -0.36, 1.1, 0.1))),
                (12, dict(e="io", h=(0, high + 0.06, 0), t=(1.36, 0, across), b=(0.04, 0, 0), p=(0.15, high - 0.02, -0.44, 1.3, 0.2), n=(0.15, high + 0.05, -0.42, 1.3, 0.2), l=(0.28, 0.86, 0.16), r=(0.28, 0.86, 0.16))), (17, dict(e="io", h=(0, high, 0), t=(1.44, 0, across), b=(0.12, 0, 0), p=(0.16, high - 0.10, -0.43, 1.35, 0.2), n=(0.16, high - 0.06, -0.41, 1.35, 0.2), l=(0.27, 0.86, 0.22), r=(0.27, 0.86, 0.22))),
                (26, dict(e="io", h=(0.01, high - 0.012, 0), b=(0.14, 0.04, 0.06), p=(0.16, high - 0.04, -0.40, 1.1, 0.2))), (36, dict(e="io", h=(-0.01, high - 0.006, 0), b=(0.12, -0.04, -0.06), n=(0.16, high - 0.02, -0.38, 1.0, 0.2), p=(0.16, high - 0.10, -0.43, 1.35, 0.2))), (n - 1, dict(e="io", h=(0, high - 0.012, 0), b=(0.12, 0, 0), n=(0.16, high - 0.08, -0.41, 1.35, 0.2)))],
             vel=([(0, first), (8, first * 0.7), (13, 0), (n - 1, 0)], 0.0), tight=1.1)
    o = m.out()
    o["h"] = o["h"] + np.stack([m.P[:, 0], 0 * m.yaw, m.P[:, 1]], 1)
    o["path"] = o["path"] * 0
    return o


# How far on he comes down from where he starts (heights): big-moments.ts.
@one("dive1", "Loose ball: throws himself on the heap", ground=True)
def lbPile():
    return pile(48, 0.24, 0.35, 1.5)


@one("dive1", "Loose ball: and one more on top, across the others", ground=True)
def lbPile2():
    return pile(48, 0.33, -0.40, 1.5)
