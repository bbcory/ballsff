"""Pack nfl-line, the second lot (drawn as pk_line.py's, which writes them all): nine more ways to be locked up with a man, four more
off the block, three more of being beaten."""
from pk_line import *

U = lambda a, t, w: bump(a, t, w)

# ── holding him off ─────────────────────────────────────────────────────────
@one("blSet", "Pass set: slides from side to side with him", True)
def blMirror():
    def f(a):
        x = s_(a)
        return dict(OPENP, h=(0.10 * x, 0.40 + 0.016 * abs(s_(4 * a)), -0.02), t=(0.36, -0.20 * x, 0.16 * x), b=(0.05, 0.10 * x, -0.10 * x), l=(0.24, 0.80 + 0.03 * x, 0.27), r=(0.24, 0.80 - 0.03 * x, 0.27),
                    p=(0.25 + 0.05 * x, ANK + 0.07 * up(a, 2, 0.6), 0.02, 0.1, 0.3), n=(0.25 - 0.05 * x, ANK + 0.07 * up(a, 2, 0.6 + np.pi), -0.02, 0.1, 0.3), eye=(0.35, 0.85, 2))
    return fight_(2 * BEAT, f)


@one("blSet", "Pass set: one long arm on his chest", True)
def blPost():
    def f(a):
        P = U(a, 1.6, 0.7) + U(a, 4.7, 0.7)
        return dict(OPENP, h=(-0.04, 0.415 + 0.014 * abs(s_(3 * a)), -0.05 + 0.03 * P), t=(0.34 + 0.06 * P, 0.10, 0.50), b=(0.04, 0.06, 0.22), l=(0.10, 0.84, 0.39), r=(0.31, 0.70, 0.14), rf=(0.0, 0.5, 0.85), rp=(-0.9, -0.3, 0.2), **chop(a, 3, 0.25, 0.06), eye=(0.35, 0.9, 2))
    return fight_(2 * BEAT, f)


@one("blAnchor", "Pass set: hugs him in tight", True)
def blHug():
    def f(a):
        S = s_(a)
        return dict(OPENP, h=(-0.02 + 0.03 * S, 0.395 + 0.014 * abs(s_(3 * a)), 0.05), t=(0.22, 0.10 * S, 0.22 * S), b=(0.12, 0.05 * S, 0.10 * S), l=(0.30, 0.72 + 0.02 * S, 0.24), r=(0.30, 0.72 - 0.02 * S, 0.24), lf=(-0.6, 0.3, 0.75), rf=(-0.6, 0.3, 0.75), **chop(a, 3, 0.27, 0.05), eye=(0.8, 0.95, 2))
    return fight_(2 * BEAT, f)


# ── moving him ──────────────────────────────────────────────────────────────
@one("blReach", "Run block: gets his hips round and seals him", True)
def blSeal():
    f = lambda a: dict(OPENP, h=(0.03, 0.405 + 0.02 * abs(s_(2 * a)), 0.0), t=(0.44, 0.14, -0.86 + 0.08 * s_(a)), b=(0.08, 0.10, -0.32), l=(0.10, 0.84, 0.34), r=(0.36, 0.76, 0.10), **chop(a, 2, 0.23, 0.10, 0.12), eye=(-1.2, 0.85, 2))
    return fight_(BEAT, f)


@one("blDrive", "Run block: digs him out, low to high", True)
def blShovel():
    def f(a):
        D, L = U(a, 1.4, 0.7), U(a, 3.4, 0.8)
        return dict(OPENP, h=(-0.03, 0.415 - 0.035 * D + 0.05 * L + 0.012 * abs(s_(4 * a)), 0.02 + 0.05 * L), t=(0.78 + 0.10 * D - 0.36 * L, 0.05 * s_(a), 0.10 * s_(a)), b=(0.12 * D - 0.12 * L, 0, 0), l=(0.24, 0.76 + 0.14 * L, 0.35), r=(0.24, 0.76 + 0.14 * L, 0.35), lf=(0, 0.6, 0.8), rf=(0, 0.6, 0.8), le=(1, 0.3, 0), re=(1, 0.3, 0), **chop(a, 4, 0.22, 0.09, 0.09), eye=(0.35, 0.75, 2))
    return fight_(2 * BEAT, f)


# ── getting at the quarterback ──────────────────────────────────────────────
@one("ruFight", "Rush: turned sideways, leaking through", True)
def ruSkinny():
    f = lambda a: dict(OPENP, h=(0.02, 0.44 + 0.012 * abs(s_(2 * a)), 0.04), t=(0.32 + 0.04 * s_(a), 0.14, 0.80), b=(0.04, 0.10, 0.22), l=(0.29, 0.64, 0.08), lf=(0, 0.2, 0.95), r=(0.15, 0.80, 0.29), rf=(0, 0.75, 0.6), **chop(a, 2, 0.18, 0.09, 0.09), eye=(0.6, 0.9, 2))
    return fight_(BEAT, f)


@one("ruBull", "Rush: under his pads, lifting him", True)
def ruLift():
    def f(a):
        P = U(a, 1.8, 0.8) + U(a, 4.9, 0.8)
        return dict(OPENP, h=(0.0, 0.415 + 0.05 * P, 0.02 + 0.04 * P), t=(0.66 - 0.26 * P, 0.12, 0.35), b=(0.08 - 0.18 * P, 0.05, 0.1), l=(0.14, 0.76 + 0.16 * P, 0.36), r=(0.33, 0.74 + 0.06 * P, 0.16), lp=(-0.1, 0.8, 0.6), rf=(0, 0.6, 0.8), le=(1, 0.2, 0.2), **chop(a, 4, 0.215, 0.09, 0.10), eye=(0.35, 0.85 + 0.15 * P, 2))
    return fight_(2 * BEAT, f)


@one("ruEdge", "Rush: feet chattering, picking his side", True)
def ruStutter():
    def f(a):
        x = s_(a)
        return dict(OPENP, h=(0.09 * x, 0.43 + 0.012 * abs(s_(6 * a)), -0.03), t=(0.34, -0.26 * x, -0.40 * x), b=(0.04, 0.16 * x, 0.22 * x), l=(0.29, 0.72 + 0.08 * x, 0.20), r=(0.29, 0.72 - 0.08 * x, 0.20), **chop(a, 6, 0.205, 0.03, 0.10), eye=(0.35 + 0.8 * x, 0.9, 2))
    return fight_(2 * BEAT, f)


@one("ruFight", "Rush: swats up at everything", True)
def ruClimb():
    def f(a):
        L, R = U(a, 1.3, 0.55) + U(a, 4.4, 0.55), U(a, 2.8, 0.55) + U(a, 5.9, 0.55)
        x = L - R
        return dict(OPENP, h=(0.03 * x, 0.45 + 0.02 * abs(s_(3 * a)), 0.0), t=(0.18, 0.12 * x, -0.20 * x), b=(-0.04, 0.10 * x, -0.12 * x), l=(0.24, 0.80 + 0.22 * L, 0.24), r=(0.24, 0.80 + 0.22 * R, 0.24), lf=(-0.1, 0.9, 0.4), rf=(-0.1, 0.9, 0.4), **chop(a, 3, 0.21, 0.06, 0.12), eye=(0.35, 1.05, 2))
    return fight_(2 * BEAT, f)


# ── past him ────────────────────────────────────────────────────────────────
def past(a0, a1, a2, n=26, **k):
    return act(n, [(0, {**GO, "h": (0, 0.43, 0), "t": (0.45, 0, 0)}), (5, dict(e="snap", **a0)), (11, dict(e="snap", **a1)), (15, dict(e="io", **a2)), (n - 3, {**GO, "e": "io"}), (n - 1, {})], **{**RUSH, **k}).out()


@one("rxClub", "Off the block: slaps his hands down and goes")
def rxSlap():
    return past(dict(h=(0, 0.46, 0.0), t=(0.14, 0.05, 0), b=(-0.08, 0, 0), l=(0.27, 0.96, 0.22), r=(0.27, 0.96, 0.22)), dict(h=(0.02, 0.39, 0.05), t=(0.74, -0.14, 0.20), b=(0.18, 0, 0), l=(0.31, 0.52, 0.18), r=(0.31, 0.52, 0.18), eye=(0.5, 0.7, 4)), {})


@one("rxRip", "Off the block: dips a shoulder, a hand near the grass")
def rxDip():
    return past(dict(h=(-0.04, 0.41, 0.0), t=(0.46, 0.18, -0.20), l=(0.28, 0.72, 0.22), r=(0.28, 0.66, 0.16)), dict(h=(0.05, 0.355, 0.04), t=(0.80, -0.62, 0.20), b=(0.16, -0.20, 0.1), l=(0.38, 0.30, 0.14), lf=(0.2, -0.7, 0.6), r=(0.30, 0.92, 0.16), rf=(-0.1, 0.9, 0.4), eye=(1.4, 0.6, 3)), dict(h=(0.04, 0.40, 0.03), t=(0.62, -0.34, 0.1)))


@one("rxSwim", "Off the block: arm over, high and hard")
def rxOver():
    return past(dict(h=(-0.03, 0.45, 0.0), t=(0.20, 0.22, -0.30), b=(-0.05, 0.10, -0.1), r=(0.27, 1.04, 0.10), rf=(0, 0.95, 0.2), l=(0.27, 0.68, 0.24)), dict(h=(0.05, 0.47, 0.05), t=(0.30, -0.24, 0.46), b=(0.05, -0.14, 0.2), r=(0.16, 0.86, 0.34), rf=(-0.3, 0.2, 0.9), l=(0.34, 0.60, 0.06)), {})


@one("rxPull", "Off the block: yanks him forward and steps by")
def rxYank():
    return past(dict(h=(0, 0.41, 0.03), t=(0.52, 0, 0), l=(0.20, 0.82, 0.32), r=(0.20, 0.82, 0.32)), dict(h=(-0.04, 0.42, -0.05), t=(0.06, 0.20, 0.42), b=(-0.10, 0.08, 0.2), l=(0.31, 0.60, 0.10), r=(0.33, 0.62, 0.02), eye=(0.8, 0.8, 4)), dict(h=(0.03, 0.44, 0.04), t=(0.40, -0.12, 0.10)))


# ── beaten ──────────────────────────────────────────────────────────────────
@one("bxBack", "Beaten: shoved off, arms going round to stay up")
def bxReel():
    return act(34, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.4, 0, 0)}), (5, dict(e="hit", h=(0, 0.46, -0.05), t=(-0.26, 0.10, 0), b=(-0.16, 0, 0), l=(0.35, 0.94, 0.08), r=(0.35, 0.84, 0.16), eye=(0, 1.2, 3))), (12, dict(e="io", h=(0, 0.41, -0.04), t=(-0.10, -0.16, 0.15), l=(0.37, 0.70, 0.10), r=(0.35, 0.98, 0.10))), (19, dict(e="io", h=(0, 0.42, 0.0), t=(0.30, 0.08, 0), b=(0.10, 0, 0), l=(0.33, 0.62, 0.18), r=(0.34, 0.70, 0.14), eye=(0, 0.9, 4))), (33, {**GO, "e": "io"})], **BACK).out()


@one("bxTurned", "Beaten: spun half round, looking for him")
def bxSpun():
    return act(32, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.4, 0, 0)}), (6, dict(e="snap", h=(0.02, 0.44, -0.02), t=(0.16, -0.12, -0.75), b=(0, -0.05, -0.35), l=(0.18, 0.80, 0.30), r=(0.35, 0.72, -0.02), eye=(-3, 0.85, 1))), (14, dict(e="io", h=(0, 0.43, 0), t=(0.22, 0.10, -0.55), b=(0.04, 0, -0.30), l=(0.27, 0.68, 0.22), r=(0.34, 0.62, 0.02), eye=(-4, 0.85, -0.5))), (24, dict(e="io", t=(0.28, 0, -0.1), b=(0.06, 0, 0), eye=(-1, 0.88, 4))), (31, {**GO, "e": "io"})],
               vel=([(0, 0.1), (31, 0.1)], 0.0), plan=[("p", -9, 6, 0.18, 0.02), ("n", -9, 10, 0.18, -0.04), ("p", 10.5, 45, 0.18, 0.06), ("n", 14.5, 45, 0.18, -0.02)], every=8, tight=1.2).out()


@one("bxTurned", "Beaten: grabs at him with one hand")
def bxGrab():
    return act(32, [(0, {**GO, "h": (0, 0.42, 0), "t": (0.45, 0, 0)}), (6, dict(e="hit", h=(0.06, 0.41, 0.03), t=(0.40, -0.40, 0.45), b=(0.08, -0.16, 0.25), l=(0.40, 0.84, 0.14), lf=(0.8, 0.2, 0.5), r=(0.27, 0.66, 0.16), eye=(3, 0.8, 1.5))), (13, dict(e="io", h=(0.05, 0.39, 0.03), t=(0.62, -0.30, 0.50), b=(0.14, -0.10, 0.2), l=(0.40, 0.70, 0.12), eye=(3, 0.6, 2))), (22, dict(e="io", h=(0, 0.43, 0), t=(0.44, 0, 0.1), b=(0.10, 0, 0), l=(0.28, 0.62, 0.12))), (31, {**GO, "e": "io"})],
               vel=([(0, 0.3), (8, 0.7), (18, 0.5), (31, 0.2)], [(0, 0.1), (8, 0.5), (16, 0), (31, 0)]), plan=[("n", -2, 5, 0.18, 0.0), ("p", 6.5, 13, 0.19, 0.06), ("n", 14.5, 21, 0.17, 0.05), ("p", 22.5, 40, 0.18, 0.04)], every=8, tight=1.2).out()
