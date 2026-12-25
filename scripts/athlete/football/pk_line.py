"""Pack nfl-line: the fight up front beyond the core (astand.py, line.py). The ones that go round keep the core's time (BEAT), so any
blocker fits any rusher; each has his head outside the other's, to his own right."""
from act import *
from amoves import BASE, PADS, two
from astand import BEAT, PAD, bump, c_, lock, pocket_, s_, up

MOVES = {}
OPENP = {k: v for k, v in PAD.items() if k not in "lr"}


def one(like, name, loop=False):
    def add(f):
        g = (lambda: {**f(), "loop": True}) if loop else f
        MOVES[f.__name__] = (g, like, name)
        return f
    return add


def fight_(n, f, **k):
    return loops(n, f, **{"tight": 2.0, "soft": 0.7, **k}).out()


chop = lambda a, k, w, z=0.03, l=0.10: dict(p=(w, ANK + l * up(a, k), z, 0.1 + 0.6 * up(a, k), 0.3), n=(w, ANK + l * up(a, k, np.pi), -z, 0.15 + 0.6 * up(a, k, np.pi), 0.3))


# ── holding him off ─────────────────────────────────────────────────────────
@one("blSet", "Pass set: hand fight, one hand after the other", True)
def blHands():
    def f(a):
        L, R = bump(a, 1.0, 0.30) + bump(a, 4.1, 0.30), bump(a, 2.0, 0.30) + bump(a, 5.1, 0.30)
        x = L - R
        return dict(OPENP, h=(-0.05 + 0.05 * x, 0.475 + 0.014 * abs(s_(4 * a)), 0.0), t=(0.28, -0.22 * x, -0.42 * x), b=(0.05, -0.10 * x, -0.26 * x), l=(0.22 - 0.06 * L, 0.70 + 0.20 * L, 0.18 + 0.20 * L), r=(0.22 - 0.06 * R, 0.70 + 0.20 * R, 0.18 + 0.20 * R), **chop(a, 4, 0.235), eye=(0.35, 0.85, 2))
    return fight_(2 * BEAT, f)


@one("blAnchor", "Pass set: sinks under him and lifts", True)
def blSink():
    def f(a):
        D, U = bump(a, 1.8, 0.75), bump(a, 3.5, 0.55)
        return dict(OPENP, h=(-0.055 + 0.03 * s_(a), 0.40 - 0.05 * D + 0.09 * U + 0.012 * abs(s_(3 * a)), -0.03 * D + 0.06 * U), t=(0.42 + 0.26 * D - 0.36 * U, 0.09 * s_(a), 0.08 * c_(a)), b=(0.08 + 0.10 * D - 0.20 * U, 0, 0.10 * s_(a)), l=(0.22, 0.80 - 0.06 * D + 0.14 * U + 0.015 * s_(3 * a), 0.28 + 0.05 * U), r=(0.22, 0.80 - 0.06 * D + 0.14 * U - 0.015 * s_(3 * a), 0.28 + 0.05 * U), **chop(a, 3, 0.26, 0.05), eye=(0.35, 0.85, 2))
    return fight_(2 * BEAT, f)


@one("blSet", "Pass set: turns and rides him past", True)
def blRide():
    def f(a):
        T = 0.5 - 0.5 * c_(a)
        return dict(OPENP, h=(-0.05 + 0.10 * T, 0.455 + 0.014 * abs(s_(5 * a)), -0.04 * T), t=(0.32 + 0.10 * T, -0.34 * T, 0.75 * T), b=(0.06, -0.16 * T, 0.28 * T), l=(0.26 + 0.10 * T, 0.80, 0.24 - 0.06 * T), r=(0.16, 0.80 + 0.06 * T, 0.30), **chop(a, 5, 0.235, 0.03, 0.12), eye=(0.35 + 1.4 * T, 0.85, 2))
    return fight_(2 * BEAT, f)


@one("blAnchor", "Pass set: snatches him down", True)
def blSnatch():
    def f(a):
        Y, S = bump(a, 2.2, 0.42), bump(a, 3.6, 0.60)
        return dict(OPENP, h=(-0.055 + 0.03 * s_(2 * a), 0.385 - 0.03 * Y + 0.05 * S + 0.014 * abs(s_(4 * a)), 0.03 - 0.13 * Y), t=(0.40 + 0.34 * Y - 0.18 * S, 0.12 * s_(2 * a), 0.18 * s_(a)), b=(0.06 + 0.16 * Y - 0.1 * S, 0.06 * s_(2 * a), 0.12 * c_(a)), l=(0.21 + 0.012 * s_(3 * a), 0.82 - 0.24 * Y, 0.31 - 0.08 * Y), r=(0.21 - 0.012 * s_(3 * a), 0.82 - 0.24 * Y, 0.31 - 0.08 * Y), **chop(a, 4, 0.245, 0.04), eye=(0.35, 0.85 - 0.3 * Y, 2))
    return fight_(2 * BEAT, f)


# ── moving him ──────────────────────────────────────────────────────────────
@one("blDrive", "Run block: down block, shoulder in his ribs", True)
def blDown():
    f = lambda a: dict(OPENP, h=(0.02, 0.40 + 0.022 * abs(s_(2 * a)), 0.04 + 0.05 * s_(a)), t=(0.78 + 0.14 * s_(a), -0.50, 0.62 + 0.10 * s_(a)), b=(0.10, -0.16, 0.2), l=(0.33, 0.76, 0.20), r=(0.20, 0.84, 0.30), **chop(a, 2, 0.20, 0.10, 0.13), eye=(1.6, 0.8, 2))
    return fight_(BEAT, f)


@one("blDrive", "Run block: climbs him, knees high", True)
def blClimb():
    f = lambda a: dict(OPENP, h=(-0.055 + 0.03 * s_(2 * a), 0.45 + 0.03 * abs(s_(2 * a)), 0.05 + 0.03 * s_(a)), t=(0.62 + 0.14 * s_(a), 0.10 * s_(2 * a), 0.16 * s_(2 * a)), b=(-0.06, -0.08 * s_(2 * a), -0.1 * s_(2 * a)), l=(0.19, 0.90 + 0.03 * s_(a), 0.31), r=(0.19, 0.90 + 0.03 * s_(a), 0.31), **chop(a, 2, 0.19, 0.12, 0.22), eye=(0.35, 1.0, 2))
    return fight_(BEAT, f)


# ── getting at the quarterback ──────────────────────────────────────────────
@one("ruFight", "Rush: one long arm", True)
def ruLong():
    def f(a):
        P = bump(a, 1.6, 0.6) + bump(a, 4.7, 0.6)
        return dict(OPENP, h=(-0.02, 0.42 + 0.02 * abs(s_(2 * a)), 0.02 + 0.05 * P), t=(0.62 + 0.12 * P, 0.24, -0.62 - 0.12 * P), b=(0.04, 0.10, -0.2), r=(0.36, 0.72, 0.02), rf=(0.3, 0.2, 0.9), l=(0.10, 0.86, 0.38 + 0.03 * P), **chop(a, 4, 0.20, 0.10, 0.11), eye=(0.6, 0.9, 2))
    return fight_(2 * BEAT, f)


@one("ruBull", "Rush: bench press", True)
def ruPush():
    def f(a):
        P, W = bump(a, 1.5, 0.45) + bump(a, 4.6, 0.45), bump(a, 0.75, 0.35) + bump(a, 3.85, 0.35)
        return dict(OPENP, h=(-0.055, 0.42 - 0.035 * W + 0.03 * P, 0.02 + 0.07 * P - 0.05 * W), t=(0.68 + 0.14 * W - 0.10 * P, 0.05 * s_(a), 0), b=(0.10 * W - 0.14 * P, 0, 0), l=(0.22, 0.78 + 0.08 * P, 0.24 + 0.12 * P), r=(0.22, 0.78 + 0.08 * P, 0.24 + 0.12 * P), **chop(a, 4, 0.21, 0.09, 0.12), eye=(0.35, 0.9, 2))
    return fight_(2 * BEAT, f)


@one("ruEdge", "Rush: bends the corner, shoulder to the grass", True)
def ruDip():
    f = lambda a: dict(OPENP, h=(-0.02, 0.385 + 0.018 * abs(s_(2 * a)), 0.02), t=(0.66 + 0.06 * s_(a), 0.56 + 0.08 * s_(a), 0.40), b=(0.10, 0.18, 0.2), l=(0.34, 0.92, 0.12), lf=(0.2, 0.9, 0.4), r=(0.36, 0.60, 0.18), rf=(0.2, 0, 1), **chop(a, 2, 0.20, 0.12, 0.11), eye=(1.2, 0.7, 2))
    return fight_(BEAT, f)


@one("ruFight", "Rush: slaps at his hands", True)
def ruSlap():
    def f(a):
        L, R = bump(a, 1.2, 0.34) + bump(a, 3.4, 0.34), bump(a, 2.2, 0.34) + bump(a, 5.2, 0.34)
        x = L - R
        return dict(OPENP, h=(-0.03 - 0.06 * x, 0.425 + 0.018 * abs(s_(3 * a)), 0.0), t=(0.46, 0.20 * x, 0.36 * -x), b=(0.05, 0.12 * x, -0.2 * x), l=(0.34 - 0.20 * L, 0.90 - 0.14 * L, 0.10 + 0.22 * L), r=(0.34 - 0.20 * R, 0.90 - 0.14 * R, 0.10 + 0.22 * R), **chop(a, 3, 0.225, 0.04), eye=(0.35, 0.85, 2))
    return fight_(2 * BEAT, f)


# ── past him, and what is left of him ───────────────────────────────────────
GO = dict(h=(0, 0.46, 0), t=(0.36, 0, 0), b=(0.10, 0, 0), l=(0.24, 0.66, 0.08), r=(0.24, 0.66, 0.08), lf=(0, 0.3, 0.9), rf=(0, 0.3, 0.9), lp=(-0.95, -0.1, 0.1), rp=(-0.95, -0.1, 0.1), le=(0.8, -0.1, -0.7), re=(0.8, -0.1, -0.7), eye=(0, 0.88, 5))
RUSH = dict(vel=([(0, 0.6), (6, 1.3), (14, 2.0), (25, 2.2)], [(0, 0.3), (5, 1.2), (11, 0.6), (16, 0), (25, 0)]), plan=[("n", 0, 4.5, 0.16, 0.02), ("p", 6, 10.5, 0.14, 0.05), ("n", 13, 17, 0.08, 0.05), ("p", 19.5, 24, 0.08, 0.05)], every=8.5, tight=1.2)


@one("rxClub", "Off the block: hump, thrown off with one arm")
def rxHump():
    # sets him up outside, then his whole body goes into one arm and the man goes the other way
    return act(26, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.55, 0, 0)}), (5, dict(e="snap", h=(-0.06, 0.38, 0.0), t=(0.50, 0.26, -0.34), b=(0.08, 0.10, -0.2), r=(0.36, 0.62, 0.06), l=(0.24, 0.80, 0.28))), (12, dict(e="snap", h=(0.05, 0.45, 0.05), t=(0.18, -0.22, 0.38), b=(-0.06, -0.10, 0.25), r=(0.34, 0.98, 0.26), l=(0.38, 0.70, 0.0))), (15, dict(e="io")), (23, {**GO, "e": "io"}), (25, {})], **RUSH).out()


@one("rxRip", "Off the block: ghost, under him untouched")
def rxGhost():
    # shows him a chest to hit and isn't there: right down under the arms and round
    return act(26, [(0, {**GO, "h": (0, 0.46, 0), "t": (0.20, 0, 0)}), (3, dict(e="hit", h=(-0.03, 0.49, 0), t=(0.02, 0.10, 0), l=(0.32, 0.84, 0.16), r=(0.32, 0.84, 0.16))), (9, dict(e="hit", h=(0.03, 0.365, 0.03), t=(0.86, -0.46, 0.12), b=(0.20, -0.14, 0), l=(0.36, 0.66, 0.12), r=(0.38, 0.86, 0.02), eye=(1, 0.5, 3))), (14, dict(e="io")), (23, {**GO, "e": "io"}), (25, {})], **RUSH).out()


BACK = dict(vel=([(0, 0.2), (6, -0.5), (16, -0.4), (29, -0.1)], [(0, 0), (6, 0.3), (14, 0.1), (29, 0)]), every=8, tight=1.2)


@one("bxBack", "Beaten: knocked down to a knee, and up")
def bxKnee():
    return act(34, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.4, 0, 0)}), (5, dict(e="hit", h=(0, 0.45, -0.06), t=(-0.12, 0.20, 0.2), b=(-0.12, 0.10, 0), l=(0.38, 0.92, 0.10), r=(0.40, 0.78, 0.04), eye=(0, 1.1, 3))), (12, dict(e="inn", h=(-0.02, 0.27, 0.0), t=(0.44, 0.16, 0.25), b=(0.14, 0, 0), l=(0.34, 0.62, 0.18), r=(0.38, 0.52, 0.14), eye=(1.5, 0.6, 2))), (18, dict(e="io")), (27, dict(e="snap", h=(0, 0.42, 0.04), t=(0.5, 0, 0))), (33, {**GO, "e": "io"})],
               vel=([(0, 0.0), (33, 0.0)], 0.0), plan=[("p", -9, 45, 0.20, 0.10, 0.2), ("n", -9, 4, 0.17, -0.02), ("n", 9, 45, 0.18, -0.16)], every=8, tight=1.2).out()


@one("bxTurned", "Beaten: lunges, and stumbles over his own feet")
def bxLunge():
    return act(32, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.45, 0, 0)}), (6, dict(e="hit", h=(0.04, 0.40, 0.06), t=(0.94, -0.16, 0.40), b=(0.20, -0.08, 0.2), l=(0.36, 0.80, 0.30), r=(0.26, 0.86, 0.34), eye=(2, 0.5, 2))), (12, dict(e="snap", h=(0, 0.37, 0.06), t=(1.05, 0.14, 0.1), l=(0.40, 0.66, 0.16), r=(0.40, 0.78, 0.06), eye=(0, 0.3, 2))), (20, dict(e="snap", h=(0, 0.43, 0.02), t=(0.66, -0.06, 0.2), l=(0.38, 0.62, 0.10))), (31, {**GO, "e": "io"})],
               vel=([(0, 0.5), (8, 1.4), (16, 1.0), (31, 0.3)], [(0, 0.2), (8, 0.3), (18, 0), (31, 0)]), plan=[("n", -2, 4, 0.18, 0.0), ("p", 5, 9, 0.12, 0.16), ("n", 10.5, 14.5, 0.12, 0.18), ("p", 16.5, 22, 0.14, 0.14), ("n", 24, 34, 0.17, 0.02)], every=7, tight=1.2).out()


# (The second lot: pk_line_more.py puts its own in with these.)
import pk_line_more
