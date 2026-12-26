"""Releases off the line, cuts and blocking down the field (32). Each is a real plant: he sinks over the outside foot, the
other way with head and shoulders, then drives out low with the first arm thrown long. Made going to his left; the game turns
them over. The feet carry him the way the game does: cuts start at speed, releases from almost nothing."""
from two_kit import *
import two_kit


def draw(*a, **k):
    """(Nobody runs a route with a hand in front of his eyes.)"""
    return two_kit.draw(*a, **{"mask": True, **k})

MOVES = {}


def move(f):
    MOVES[f.__name__] = f
    return f


# How the game carries him (measured, two-game.html: result.ways): never sideways. It turns him to face the new way in a fifth of
# a second and he keeps his speed; a release is at two heights a second from the start; one who sits down stops in three frames.
def turned(n, turn, k, most):
    """How far round the game has him (measured in real downs, two-game.html result.turns): each sixtieth of a second a share k of what
    is left, but never more than `most` radians."""
    y = [0.0]
    for _ in range(2 * n):
        y.append(y[-1] + min(k * (turn - y[-1]), most))
    return np.array(y[: 2 * n : 2])


def way(n, kind, turn=0.0):
    f = np.arange(n, dtype=float)
    ahead, left, yaw = [(0, 1.9), (4, 2.25), (9, 2.6), (n - 1, 2.65)], 0.0, 0 * f
    if kind == "sit":
        ahead, yaw = [(0, 1.2), (3, 0.12), (6, 0.03), (13, 0.05), (20, 0.35), (n - 1, 0.5)], turned(n, turn, 0.10, 0.122)
    elif kind == "go":
        ahead = 2.95
    elif kind == "cut":
        ahead, left, yaw = [(0, 1.9), (3, 1.4), (6, 1.9), (9, 2.6), (n - 1, 2.75)], [(0, 0.3), (3, 0.4), (7, 0.1), (10, 0)], turned(n, turn, 0.20, 0.18)
    # (kit.py goes by the grass, these by the way he faces.)
    a, l = k1(ahead, n), k1(left, n)
    return dict(vel=(a * np.cos(yaw) - l * np.sin(yaw), a * np.sin(yaw) + l * np.cos(yaw)), yaw=yaw)


FAST = dict(every=7.3, stance=4.3)  # his feet at that speed


def out(m):
    # (The game turns him; what is drawn is seen from the way he faces.)
    o = m.out()
    o["drawn"], o["path"] = o["path"], o["path"] * [1, 1, 0]
    return o


GUARD = two(r=(0.16, 0.73, 0.25), rf=(-0.05, 0.75, 0.65), rp=(-0.5, -0.1, 0.85), re=(1, -0.35, -0.3))  # hands up in front of his chest
UPF = lambda *k: [(0, (0, 0.95, 6)), *k]
DRIVE = dict(h=(0, 0.455, 0.05), t=(0.62, 0, 0), b=(0.10, 0, 0), eye=(0, 0.8, 5))  # first two steps out of anything
GONE = dict(h=(0, 0.50, 0.02), t=(0.28, 0, 0), b=(0.10, 0, 0), al=(0,), ar=(0,), eye=(0, 0.95, 6))


# â”€â”€ off the line â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
@move
def rlBlast():
    # nothing fancy: one long first step, flat back, arms ripping
    n = 24
    return out(draw(n, [(0, P(DRIVE, h=(0, 0.43, 0.02), t=(0.72, 0, 0.15), al=(1,), ar=(1,), l=(0.22, 0.60, -0.20), lf=(0, -0.6, -0.7), lp=(-0.9, 0, 0), le=(0.9, 0.2, -0.4), r=(0.14, 0.80, 0.28), rf=(0, 0.6, 0.8), rp=(-0.9, 0, 0), re=(1, -0.2, 0))),
                        (5, dict(e="hit", h=(0, 0.44, 0.07), t=(0.80, 0, -0.35), b=(0.05, 0, -0.35), l=(0.05, 0.86, 0.32), lf=(0, 0.7, 0.7), r=(0.35, 0.68, -0.13), rf=(0, -0.6, -0.7))),
                        (10, dict(e="hit", h=(0, 0.46, 0.06), t=(0.62, 0, 0.30), b=(0.05, 0, 0.35), l=(0.36, 0.69, -0.12), lf=(0, -0.5, -0.8), r=(0.06, 0.86, 0.30), rf=(0, 0.7, 0.7))),
                        (16, P(GONE, e="io", t=(0.36, 0, 0))), (23, P(GONE, e="io"))],
                    feet=[("n", -3, 2.4, 0.02, -0.04), ("p", 6.2, 10.4, 0.03, 0.02)], **way(n, "off"), **FAST, tight=1.2))


@move
def rlHop():
    # both feet hop out wide at once, hang there a beat with shoulders dancing, then gone off the outside foot
    n = 28
    W = two(r=(0.31, 0.66, 0.16), rf=(0.3, 0.1, 0.9), rp=(-0.3, -0.9, 0), re=(0.8, 0.2, -0.5))
    return out(draw(n, [(0, P(GUARD, h=(0, 0.45, 0), t=(0.34, 0, 0), eye=(0, 0.85, 4))), (3, P(GUARD, e="snap", h=(0, 0.50, 0), t=(0.20, 0, 0))),
                        (7, P(W, e="hit", h=(-0.05, 0.375, 0.02), t=(0.42, 0.14, -0.18), b=(-0.06, 0.16, -0.10), eye=(-1.5, 0.8, 4))), (12, dict(e="hit", h=(-0.07, 0.37, 0.02), t=(0.40, 0.18, -0.10), b=(-0.06, -0.14, 0.2), eye=(1.2, 0.8, 4))),
                        (17, P(DRIVE, e="hit", h=(0.05, 0.42, 0.06), t=(0.58, -0.30, 0.25), al=(1,), ar=(1,), l=(0.25, 0.60, -0.20), lf=(0, -0.6, -0.7), r=(0.02, 0.84, 0.32), rf=(-0.2, 0.7, 0.7))), (22, P(GONE, e="io", t=(0.36, -0.05, 0))), (27, P(GONE, e="io"))],
                    feet=[("n", -3, 1.6, 0.05), ("p", 3.4, 7.4, 0.10, 0.02, 0.2), ("n", 6.6, 11, 0.13, 0.04, -0.2), ("p", 13.8, 18.2, 0.05, 0.02)], **way(n, "off"), **FAST, tight=1.25))


@move
def rlSwipe():
    # chops the man's hands down with both of his, then runs through where they were
    n = 26
    return out(draw(n, [(0, P(GUARD, h=(0, 0.45, 0), t=(0.30, 0, 0))), (4, two(e="snap", h=(0, 0.48, -0.03), t=(0.08, 0, -0.35), b=(-0.05, 0, -0.35), r=(0.20, 1.02, 0.20), rf=(-0.1, 0.9, 0.3), rp=(-0.4, -0.6, 0.6), re=(1, 0, 0))),
                        (8, dict(e="hit", h=(0.03, 0.39, 0.06), t=(0.62, -0.14, 0.45), b=(0.20, -0.05, 0.45), r=(-0.06, 0.70, 0.36), rf=(-0.6, -0.5, 0.6), rp=(-0.3, -0.9, 0), l=(0.33, 0.62, 0.20), lf=(0.4, -0.6, 0.6), lp=(-0.3, -0.9, 0), le=(1, 0.2, -0.2), re=(1, 0.2, 0))), (11, dict(e="io")),
                        (15, P(DRIVE, e="hit", t=(0.56, -0.10, -0.15), al=(0.4,), ar=(0.4,))), (20, P(GONE, e="io", t=(0.34, 0, 0))), (25, P(GONE, e="io"))],
                    feet=[("n", -1.5, 3.2, 0.07, 0.0), ("p", 5.6, 10, 0.05, 0.02)], **way(n, "off"), **FAST, tight=1.25))


@move
def rlOver():
    # swim: a high arm right over the top of him while the other clubs his elbow
    n = 26
    return out(draw(n, [(0, P(GUARD, h=(0, 0.45, 0), t=(0.30, 0.05, -0.1))),
                        (5, dict(e="hit", h=(0.02, 0.45, 0.02), t=(0.18, -0.10, -0.55), b=(-0.05, -0.18, -0.30), r=(0.20, 1.12, 0.02), rf=(0.0, 1, 0.1), rp=(-0.2, 0, 1), re=(1, 0.1, -0.2), l=(0.07, 0.70, 0.30), lf=(-0.6, 0.1, 0.8), lp=(0.2, -0.9, 0.2))), (8, dict(e="io")),
                        (13, dict(e="hit", h=(0.06, 0.41, 0.07), t=(0.52, -0.26, 0.50), b=(0.10, -0.10, 0.40), r=(-0.05, 0.68, 0.36), rf=(-0.2, -0.75, 0.6), rp=(0.1, -0.6, -0.8), re=(1, 0.3, 0.2), l=(0.29, 0.62, -0.17), lf=(0.2, -0.4, -0.9), le=(1, 0.2, -0.3))),
                        (19, P(GONE, e="io", t=(0.40, -0.06, 0))), (25, P(GONE, e="io"))],
                    feet=[("n", -1.5, 3.2, 0.07, 0.0), ("p", 5.6, 10, 0.05, 0.02)], **way(n, "off"), **FAST, tight=1.15))


@move
def rlUnder():
    # rip: shoulder down by his knee, and an uppercut out of it
    n = 26
    return out(draw(n, [(0, P(GUARD, h=(0, 0.44, 0), t=(0.34, 0, 0.1))),
                        (5, dict(e="snap", h=(0.04, 0.37, 0.03), t=(0.86, -0.22, -0.40), b=(0.22, -0.10, -0.35), r=(0.26, 0.56, 0.02), rf=(-0.2, -0.85, 0.4), rp=(-0.9, 0, 0.2), re=(1, 0.2, -0.5), l=(0.23, 0.86, 0.33), eye=(1, 0.6, 3))), (7, dict(e="io")),
                        (12, dict(e="hit", h=(0.05, 0.47, 0.05), t=(0.26, -0.24, 0.55), b=(-0.10, -0.08, 0.45), r=(0.07, 1.08, 0.25), rf=(-0.1, 1, 0.1), rp=(-0.4, 0, -0.9), re=(1, 0, 0.3), l=(0.29, 0.60, -0.16), lf=(0.2, -0.5, -0.8), le=(1, 0.2, -0.4), eye=(0, 0.95, 5))),
                        (15, dict(e="io")), (22, P(GONE, e="io", t=(0.40, -0.04, 0))), (25, P(GONE, e="io"))],
                    feet=[("n", -1.5, 3.2, 0.06, 0.0), ("p", 5.6, 10, 0.04, 0.02)], **way(n, "off"), **FAST, tight=1.2, quick_=0.100))


@move
def rlSell():
    # one huge step and his whole body the wrong way; the man bites, he crosses his face
    n = 28
    return out(draw(n, [(0, P(GUARD, h=(-0.02, 0.45, 0), t=(0.30, 0.05, -0.1))),
                        (6, dict(e="hit", h=(-0.10, 0.375, 0.02), t=(0.40, 0.42, -0.45), b=(0.02, 0.22, -0.25), r=(0.30, 0.69, 0.14), rf=(0.15, 0.1, 0.95), re=(1, 0.1, -0.5), l=(0.12, 0.82, 0.28), lf=(-0.4, 0.4, 0.8), eye=(-3, 0.8, 3))), (9, dict(e="io")),
                        (16, dict(e="snap", h=(0.07, 0.40, 0.06), t=(0.58, -0.36, 0.35), b=(0.08, -0.10, 0.30), l=(0.27, 0.60, -0.18), lf=(0.2, -0.5, -0.8), le=(1, 0.2, -0.4), r=(0.0, 0.84, 0.33), rf=(-0.2, 0.7, 0.7), re=(1, -0.1, 0), eye=(2.5, 0.85, 5))),
                        (21, P(GONE, e="io", t=(0.40, -0.08, 0))), (27, P(GONE, e="io"))],
                    feet=[("p", -4, 0.6, 0.02), ("n", 2.4, 7.4, 0.13, 0.02, -0.3), ("p", 10, 14.4, 0.07, 0.02)], **way(n, "off"), **FAST, tight=1.15, quick_=0.100))


@move
def rlSkip():
    # hesitation: stands up tall as if he's done, then drops and goes
    n = 28
    return out(draw(n, [(0, P(GUARD, h=(0, 0.46, 0), t=(0.30, 0, 0))),
                        (6, two(e="snap", h=(0, 0.535, -0.02), t=(-0.04, 0.05, -0.12), b=(-0.06, 0, 0), r=(0.24, 0.62, 0.10), rf=(0.2, -0.3, 0.9), rp=(-0.6, -0.7, 0), re=(1, 0, -0.5), eye=(-1.5, 1.05, 4))), (11, dict(e="io", h=(0, 0.525, -0.02))),
                        (16, P(DRIVE, e="hit", h=(0.02, 0.41, 0.07), t=(0.74, -0.12, 0.28), al=(1,), ar=(1,), l=(0.26, 0.60, -0.21), lf=(0, -0.6, -0.7), le=(1, 0.2, -0.4), r=(0.05, 0.85, 0.32), rf=(0, 0.7, 0.7), re=(1, -0.2, 0))), (22, P(GONE, e="io", t=(0.42, 0, 0))), (27, P(GONE, e="io"))],
                    feet=[("p", -3, 1.4, 0.02), ("n", 3.6, 8, 0.03, 0.0), ("p", 10.6, 15, 0.03, 0.0)], **way(n, "off"), **FAST, tight=1.2))


@move
def rlStack():
    # past him: a long arm holds the man on his back while he leans in front of him
    n = 30
    return out(draw(n, [(0, P(DRIVE, h=(0, 0.46, 0.03), t=(0.50, 0, 0), al=(0,), ar=(0,))),
                        (6, dict(e="hit", h=(-0.03, 0.44, 0.03), t=(0.40, 0.34, -0.30), b=(0.05, 0.12, -0.25), r=(0.31, 0.72, -0.10), rf=(0.5, -0.1, -0.85), rp=(0.2, -0.5, -0.8), re=(0.9, 0.1, 0.4), eye=(0.5, 0.95, 5))), (17, dict(e="io", h=(-0.04, 0.45, 0.03), t=(0.36, 0.30, -0.20))),
                        (23, P(GONE, e="io", t=(0.34, 0.08, 0))), (29, P(GONE, e="io"))],
                    feet=[("p", -1, 3.4, 0.05), ("n", 6.4, 10.8, 0.04)], **way(n, "off"), **FAST, tight=1.1))


# ── cuts. He comes in at speed; by frame 4 he is down on the outside foot, by 10 he is gone the other way ────────────────
def cut(n, keys, turn, plan, **k):
    """turn = how far round the game brings him (radians)."""
    return out(draw(n, keys + [(n - 5, P(GONE, e="io", t=(0.34, -0.03, 0))), (n - 1, P(GONE, e="io"))], feet=plan, **{"tight": 1.2, **FAST, **way(n, "cut", turn), **k}))


# Coming into a cut his arms may be anywhere in their swing: they start from the middle of it.
MID = two(r=(0.24, 0.69, 0.05), rf=(0, 0.35, 0.95), rp=(-0.95, -0.1, 0.1), re=(0.8, -0.1, -0.7), ar=(0.75,))
INSIDE = lambda on=-1, off=5, o=0.12, a=0.02, t=-0.2: ("n", on, off, o, a, t)  # the foot he goes off
LEAD_ARM = dict(l=(0.31, 0.64, -0.16), lf=(0.2, -0.5, -0.8), lp=(-0.9, 0, 0), le=(1, 0.2, -0.4), r=(-0.02, 0.85, 0.33), rf=(-0.2, 0.7, 0.7), rp=(-0.9, 0, 0), re=(1, -0.1, 0))


@move
def brSlant():
    # one foot in the ground and across: chest low over the new line, far arm torn through
    return cut(23, [(0, P(GONE, **MID, h=(0, 0.47, 0.02), t=(0.34, 0.06, -0.1))), (4, dict(e="hit", h=(-0.04, 0.395, 0.0), t=(0.44, -0.16, -0.35), b=(0.08, 0.10, -0.30), l=(0.07, 0.80, 0.30), lf=(-0.2, 0.7, 0.7), r=(0.30, 0.62, -0.15), rf=(0.2, -0.5, -0.8), re=(1, 0.2, -0.4), eye=(1.5, 0.85, 4))),
                    (10, dict(e="hit", h=(0.05, 0.42, 0.07), t=(0.70, -0.28, 0.20), b=(0.08, -0.05, 0.30), **LEAD_ARM, eye=(2, 0.9, 5)))], 0.75, [("p", -6, -1.6, 0.06, 0.03), INSIDE(), ("p", 7.4, 11.8, 0.08, 0.02)])


@move
def brChop():
    # four fast feet, hands low and wide like a man on ice, then across him
    return out(draw(29, [(0, P(GONE, **MID, h=(0, 0.46, 0.0), t=(0.30, 0, 0))), (4, two(e="snap", h=(0, 0.41, -0.05), t=(0.22, 0, 0), b=(0.02, 0, 0), r=(0.33, 0.62, 0.12), rf=(0.4, -0.2, 0.9), rp=(-0.2, -0.95, 0), re=(0.9, 0.3, -0.4), eye=(0, 0.85, 4))), (8, dict(e="io", h=(0.03, 0.40, -0.04), b=(0.02, 0.10, 0.12))), (12, two(e="io", h=(-0.05, 0.36, -0.02), t=(0.46, 0.14, -0.10), b=(0.02, -0.10, -0.12), r=(0.37, 0.52, 0.10), eye=(-1, 0.85, 4))),
                         (19, dict(e="hit", h=(0.06, 0.42, 0.07), t=(0.66, -0.30, 0.25), b=(0.08, -0.05, 0.3), **LEAD_ARM, eye=(2, 0.9, 5))), (24, P(GONE, e="io", t=(0.36, -0.03, 0))), (28, P(GONE, e="io"))],
                    feet=[("p", -2, 1.4, 0.06), ("n", 1.2, 4, 0.08), ("p", 4.4, 7.2, 0.08), ("n", 7.6, 11.6, 0.12, 0.02, -0.2), ("p", 14, 18.4, 0.04, 0.02)], **way(29, "cut", 0.75), **FAST, tight=1.2, lift=0.05))


@move
def brOut():
    # square: throws his hips down, whips the head and near elbow round
    return cut(25, [(0, P(GONE, **{**MID, "l": (0.20, 0.72, 0.13), "r": (0.20, 0.72, 0.13), "al": (0.9,), "ar": (0.9,)}, h=(0, 0.45, 0.0), t=(0.30, 0, -0.12))), (7, dict(e="snap", h=(-0.07, 0.36, -0.03), t=(0.36, 0.10, -0.45), b=(0.05, 0.18, -0.10), l=(0.10, 0.70, 0.30), lf=(-0.5, 0.2, 0.8), r=(0.34, 0.68, 0.06), rf=(0.6, -0.4, 0.5), re=(0.8, 0.2, -0.6), eye=(1, 0.85, 4))), (8, dict(e="io")),
                    (12, dict(e="hit", h=(0.04, 0.41, 0.06), t=(0.46, -0.30, 0.45), b=(0.02, -0.12, 0.45), l=(0.34, 0.80, -0.14), lf=(0.6, 0.3, -0.7), le=(0.7, 0.3, -0.7), r=(0.02, 0.76, 0.33), rf=(-0.3, 0.5, 0.8), eye=(4, 0.95, 3)))], 1.5, [INSIDE(-1, 5.4, 0.13, 0.02), ("p", 8, 12.4, 0.10, 0.02)])


@move
def brLean():
    # never slows: right over on his side like a motorbike, near hand skimming the grass
    return cut(25, [(0, P(GONE, **{**MID, "l": (0.17, 0.74, 0.17), "r": (0.17, 0.74, 0.17), "al": (1,), "ar": (1,)}, h=(0, 0.48, 0.02), t=(0.30, 0, -0.06))), (8, dict(e="snap", h=(0.05, 0.42, 0.03), t=(0.32, -0.52, 0.05), b=(0.05, -0.14, 0.10), l=(0.36, 0.52, 0.08), lf=(0.5, -0.8, 0.2), lp=(-0.2, -0.3, -0.9), le=(0.6, 0.6, -0.5), r=(0.26, 0.76, -0.12), rf=(0.4, 0.2, -0.8), re=(0.9, 0.3, -0.3), eye=(4, 0.9, 5))), (13, dict(e="io", h=(0.05, 0.43, 0.03), t=(0.32, -0.42, 0.05)))], 1.25, [("n", -2, 3.2, 0.07, 0.02, 0.1), ("p", 6, 10.2, 0.05, 0.02, 0.1)])


@move
def brShake():
    # shoulders say outside, loudly; then he's across the man's face
    return cut(28, [(0, P(GONE, **MID, h=(0, 0.46, 0), t=(0.28, 0, 0))), (6, dict(e="hit", h=(-0.10, 0.385, 0.0), t=(0.30, 0.40, -0.10), b=(0.0, 0.30, -0.35), l=(0.16, 0.92, 0.26), lf=(-0.3, 0.9, 0.3), lp=(-0.4, -0.2, 0.8), le=(1, 0.1, 0), r=(0.36, 0.62, 0.04), rf=(0.6, -0.6, 0.4), re=(0.7, 0.4, -0.6), eye=(-3.5, 0.9, 3))), (9, dict(e="io")),
                    (15, dict(e="hit", h=(0.07, 0.41, 0.06), t=(0.60, -0.34, 0.35), b=(0.08, -0.12, 0.35), **LEAD_ARM, eye=(3, 0.9, 4)))], 1.4, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 6, 0.15, 0.03), ("p", 8.6, 13, 0.10, 0.02)])


@move
def brClub():
    # in, with an arm across the man's hip to throw him by
    return cut(27, [(0, P(GONE, **MID, h=(0, 0.45, 0.0), t=(0.32, 0, -0.1))), (5, dict(e="snap", h=(-0.05, 0.40, -0.02), t=(0.26, -0.05, -0.50), b=(0.0, 0.05, -0.40), r=(0.34, 0.80, -0.04), rf=(0.5, 0.5, -0.4), re=(0.9, 0.3, 0), l=(0.14, 0.74, 0.27), eye=(1, 0.85, 3))),
                    (12, dict(e="snap", h=(0.06, 0.40, 0.07), t=(0.50, -0.26, 0.60), b=(0.06, -0.08, 0.50), r=(-0.13, 0.75, 0.34), rf=(-0.85, 0.0, 0.5), rp=(-0.4, -0.3, -0.8), re=(0.8, 0.5, 0.4), l=(0.32, 0.66, -0.16), lf=(0.4, -0.3, -0.85), le=(0.9, 0.3, -0.4), eye=(3, 0.85, 3))), (16, dict(e="io"))], 1.4, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 5.4, 0.13, 0.02), ("p", 7.8, 12.2, 0.11, 0.02)])


@move
def brCurl():
    # sits right down on both feet, square to the ball, hands in the window
    return out(draw(28, [(0, P(GONE, h=(0, 0.42, -0.06), t=(0.06, 0, 0), b=(0.16, 0, 0))), (3, dict(e="io", h=(0, 0.39, -0.05), t=(0.10, 0, -0.35), b=(0.16, 0, -0.1))), (8, two(e="hit", h=(0, 0.345, -0.05), t=(0.30, 0, -0.18), b=(0.10, 0, 0), r=(0.30, 0.70, 0.18), rf=(0.4, 0.2, 0.9), rp=(-0.2, -0.95, 0), re=(0.9, 0.2, -0.4), eye=(0, 0.95, 5))),
                         (13, two(e="hit", h=(0, 0.385, 0.01), t=(0.34, 0, 0), b=(0.02, 0, 0), r=(0.125, 0.86, 0.25), rf=(-0.10, 0.95, 0.15), rp=(-0.25, 0, 0.95), re=(1, -0.45, -0.1), eye=(0, 1.0, 5))), (22, dict(e="io", h=(0, 0.42, 0.02))), (27, P(GONE, e="io", t=(0.28, 0, 0)))],
                    feet=[("p", -2, 2.6, 0.08, 0.06), ("n", 2.2, 9, 0.13, 0.03, -0.3), ("p", 5.6, 17, 0.13, -0.01, 0.3), ("n", 14.5, 21, 0.10, 0.0)], **way(28, "sit", 2.9), **FAST, tight=1.2, wrist=76))


@move
def brPivot():
    # round on one leg, the other knee up and swinging him through it
    return out(draw(28, [(0, P(GONE, h=(0, 0.45, -0.04), t=(0.10, 0.05, 0), b=(0.05, 0, 0))), (3, dict(e="io", t=(0.05, 0.12, -0.35), b=(0.0, 0, -0.1))), (7, two(e="hit", h=(-0.05, 0.45, -0.02), t=(0.02, 0.20, -0.35), b=(-0.06, 0.05, 0.25), r=(0.20, 0.82, 0.24), rf=(-0.2, 0.9, 0.3), re=(1, 0, -0.2), eye=(1, 1.0, 4))),
                         (13, two(e="hit", h=(0.05, 0.395, 0.05), t=(0.44, -0.10, 0.20), b=(0.05, 0, 0), r=(0.17, 0.72, 0.29), rf=(-0.05, 0.7, 0.7), rp=(-0.5, -0.1, 0.85), re=(1, -0.35, -0.3), eye=(0, 0.95, 5))), (22, P(GONE, e="io", t=(0.34, 0, 0))), (27, P(GONE, e="io"))],
                    feet=[("n", -2, 9.5, 0.06, 0.0, -0.4), ("p", 11.5, 19, 0.11, 0.05, 0.2)], **way(28, "sit", 2.9), **FAST, tight=1.15, lift=0.20))


@move
def brBrake():
    # comeback: heels in, chest thrown back, arms out wide like a man on a ledge, then back at the ball
    return out(draw(29, [(0, P(GONE, h=(0, 0.44, -0.10), t=(-0.05, 0, 0), b=(0.05, 0, 0))), (3, dict(e="io", h=(0, 0.39, -0.10), t=(-0.18, 0, -0.35), b=(0.12, 0, -0.1))), (8, two(e="hit", h=(0, 0.355, -0.10), t=(-0.16, 0.08, -0.15), b=(0.26, 0, 0), r=(0.40, 0.84, 0.06), rf=(0.8, 0.4, 0.3), rp=(-0.1, -0.7, 0.7), re=(0.5, 0.2, -0.85), eye=(0, 0.95, 4))), (11, dict(e="io")),
                         (17, dict(e="hit", h=(0, 0.40, 0.08), t=(0.72, -0.08, 0.22), b=(0.05, 0, 0.2), **LEAD_ARM, eye=(0, 0.95, 5))), (23, P(GONE, e="io", t=(0.40, 0, 0))), (28, P(GONE, e="io"))],
                    feet=[("p", -2, 2.6, 0.08, 0.07), ("n", 2.2, 10, 0.13, -0.04, -0.25), ("p", 5.4, 14, 0.12, 0.02, 0.25), ("n", 14, 21, 0.09, 0.02)], **way(29, "sit", 2.6), **FAST, tight=1.2))


@move
def brTurf():
    # comeback so low that a hand goes down; pushes off all three
    return out(draw(30, [(0, P(GONE, h=(0, 0.42, -0.06), t=(0.20, 0.05, 0))), (3, dict(e="io", h=(0, 0.38, -0.05), t=(0.34, 0.15, -0.35))), (8, dict(e="hit", h=(-0.03, 0.315, -0.02), t=(0.68, 0.30, -0.12), b=(0.24, 0.12, 0.0), R=((0.21, 0.075, 0.20), (0.3, -0.75, 0.6), (-0.6, -0.6, -0.5), (0.8, 0.3, -0.5), 8, 12), l=(0.33, 0.84, -0.06), lf=(0.6, 0.5, -0.6), lp=(-0.2, -0.6, 0.7), le=(0.6, 0.4, -0.7), eye=(0.6, 0.8, 4))), (12, dict(e="io")),
                         (19, dict(e="hit", h=(0.04, 0.42, 0.07), t=(0.60, -0.15, 0.2), b=(0.05, 0, 0.2), **LEAD_ARM, eye=(0, 0.95, 5))), (24, P(GONE, e="io", t=(0.36, 0, 0))), (29, P(GONE, e="io"))],
                    feet=[("p", -2, 2.6, 0.08, 0.06), ("n", 2.2, 13, 0.14, -0.03, -0.3), ("p", 5.6, 16, 0.13, 0.04, 0.3), ("n", 16.5, 22, 0.09, 0.02)], **way(30, "sit", 2.6), **FAST, tight=1.2))


@move
def brPost():
    # helmet and near hand say corner; plants and bends it back over the middle
    return cut(28, [(0, P(GONE, **MID, h=(0, 0.49, 0.02), t=(0.22, 0, 0))), (6, dict(e="hit", h=(-0.06, 0.45, 0.02), t=(0.18, 0.22, -0.45), b=(-0.04, 0.05, -0.45), r=(0.36, 0.86, 0.12), rf=(0.8, 0.2, 0.5), rp=(-0.3, -0.7, 0.6), re=(0.5, -0.3, -0.8), l=(0.12, 0.72, 0.27), eye=(-5, 1.3, 2))), (9, dict(e="io", h=(-0.06, 0.41, 0.02))),
                    (16, dict(e="snap", h=(0.05, 0.42, 0.06), t=(0.54, -0.32, 0.20), b=(0.05, -0.06, 0.30), l=(0.30, 0.66, -0.17), lf=(0.3, -0.3, -0.9), le=(1, 0.2, -0.4), r=(0.04, 0.90, 0.31), rf=(-0.2, 0.8, 0.5), re=(1, -0.1, 0), eye=(3, 1.2, 6)))], 0.55, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-0.5, 5, 0.10, 0.02), ("p", 7.6, 12, 0.07, 0.02)])


@move
def brBound():
    # skinny one: a long floating stride over the plant, knee at his chest
    return cut(27, [(0, P(GONE, **MID, h=(0, 0.46, 0.02), t=(0.34, 0.08, 0))), (4, dict(e="hit", h=(-0.04, 0.41, 0.0), t=(0.38, 0.12, -0.25), b=(0.08, 0.1, -0.2), eye=(1, 0.9, 5))),
                    (10, dict(e="hit", h=(0.04, 0.60, 0.05), t=(0.10, -0.24, 0.20), b=(-0.08, -0.05, 0.35), r=(0.05, 0.94, 0.30), rf=(-0.1, 0.9, 0.3), rp=(-0.8, 0, -0.4), re=(1, 0, 0), l=(0.36, 0.72, -0.12), lf=(0.5, -0.2, -0.8), le=(0.8, 0.3, -0.5), eye=(2, 1.1, 6))), (13, dict(e="io", h=(0.03, 0.57, 0.05))), (18, dict(e="snap", h=(0.02, 0.43, 0.05), t=(0.44, -0.12, 0), b=(0.1, 0, 0), al=(0.3,), ar=(0.3,)))], 0.6, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 4, 0.10, 0.02), ("p", 12.6, 17, 0.08, 0.03)], lift=0.24)


@move
def brCorner():
    # sticks it inside, back flat, and wheels away with his outside arm thrown long behind him
    return cut(27, [(0, P(GONE, **MID, h=(0, 0.45, 0.02), t=(0.38, 0.12, -0.1))), (6, dict(e="hit", h=(-0.05, 0.37, 0.05), t=(0.80, 0.16, -0.42), b=(0.12, 0.05, -0.20), l=(0.02, 0.78, 0.33), lf=(-0.4, 0.5, 0.8), r=(0.33, 0.78, -0.17), rf=(0.4, 0.1, -0.9), re=(0.8, 0.4, -0.2), eye=(-2, 0.75, 5))), (8, dict(e="io")),
                    (14, dict(e="hit", h=(0.05, 0.45, 0.05), t=(0.34, -0.36, 0.45), b=(-0.05, -0.12, 0.35), l=(0.37, 0.92, -0.10), lf=(0.7, 0.4, -0.6), lp=(0, -0.7, -0.7), le=(0.6, -0.2, -0.8), r=(0.06, 0.72, 0.30), rf=(-0.2, 0.5, 0.8), eye=(5, 1.3, 5)))], 0.8, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 5.4, 0.12, 0.03), ("p", 8, 12.4, 0.09, 0.02)])


@move
def brCross():
    # crossover: the plant leg comes right through in front of him, hips open late
    return cut(26, [(0, P(GONE, **MID, h=(0, 0.47, 0.0), t=(0.28, 0, 0))), (4, two(e="snap", h=(-0.05, 0.42, -0.02), t=(0.20, 0.06, -0.55), b=(0.04, 0.05, -0.1), r=(0.24, 0.72, 0.20), rf=(0.1, 0.4, 0.9), re=(1, 0, -0.4), eye=(0, 0.9, 5))),
                    (10, dict(e="hit", h=(0.08, 0.445, 0.02), t=(0.26, -0.40, -0.60), b=(0.05, -0.10, 0.55), l=(0.37, 0.74, 0.08), lf=(0.8, 0, 0.5), lp=(-0.2, -0.9, 0), le=(0.6, 0.2, -0.7), r=(0.10, 0.68, 0.28), rf=(-0.3, 0.4, 0.85), eye=(4.5, 0.95, 3))), (13, dict(e="io"))], 1.5, [("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 3.6, 0.10, 0.02), ("p", 6, 10.2, 0.05, 0.03, 0.2)])


@move
def brGo():
    # double move, never slowing: whips his head and both hands round for a ball that isn't coming, and burns the man who jumps it
    n = 30
    return out(draw(n, [(0, P(GONE, **MID, h=(0, 0.50, 0.02), t=(0.24, 0, 0))), (8, dict(e="snap", h=(0, 0.455, -0.02), t=(0.06, 0.06, 0.45), b=(0.02, 0, 0.55), r=(0.0, 0.90, 0.33), rf=(0.1, 0.95, 0.2), rp=(0.3, 0, 0.95), re=(1, -0.3, 0), l=(0.22, 0.90, 0.25), lf=(0.1, 0.95, 0.2), lp=(0.1, 0, 0.95), le=(1, -0.35, -0.2), eye=(5, 1.1, -1))), (13, dict(e="io")),
                        (20, dict(e="snap", h=(0, 0.44, 0.07), t=(0.66, 0, 0), b=(0.08, 0, 0), al=(0.1,), ar=(0.1,), eye=(0, 0.8, 6))), (25, P(GONE, e="io", t=(0.40, 0, 0))), (29, P(GONE, e="io"))],
                    feet=[], **way(n, "go"), **FAST, tight=1.1))


@move
def brIdle():
    # double move, the lazy one: pops up tall with dead arms as if the play had gone the other way, then drops and flies
    n = 30
    return out(draw(n, [(0, P(GONE, **MID, h=(0, 0.50, 0.02), t=(0.24, 0, 0))), (8, two(e="snap", h=(0, 0.525, -0.03), t=(-0.10, -0.08, 0.10), b=(-0.06, 0.06, 0.15), r=(0.27, 0.56, 0.02), rf=(0.2, -0.95, 0.2), rp=(-0.9, 0, 0.2), re=(1, 0, -0.5), eye=(2.5, 1.2, 4))), (14, dict(e="io", t=(-0.08, 0.06, 0.05), b=(-0.05, -0.06, 0))),
                        (21, dict(e="snap", h=(0, 0.44, 0.07), t=(0.70, 0, 0), b=(0.08, 0, 0), al=(0,), ar=(0,), eye=(0, 0.8, 6))), (26, P(GONE, e="io", t=(0.40, 0, 0))), (29, P(GONE, e="io"))],
                    feet=[], **way(n, "go"), **FAST, tight=1.05))


@move
def brWhip():
    # whip: in, sits, and unwinds back out with his arm slung round behind him
    return out(draw(31, [(0, P(GONE, **{**MID, "al": (0.35,), "ar": (0.35,)}, h=(0, 0.43, 0), t=(0.30, 0.10, -0.1))), (8, dict(e="snap", h=(-0.06, 0.365, -0.04), t=(0.40, 0.14, -0.90), b=(0.10, 0.10, -0.25), r=(0.32, 0.70, -0.08), rf=(0.4, -0.2, -0.8), re=(0.9, 0.2, 0), l=(0.00, 0.78, 0.33), lf=(-0.6, 0.4, 0.7), eye=(-3, 0.85, 2))), (10, dict(e="io")),
                         (18, dict(e="snap", h=(0.05, 0.42, 0.03), t=(0.34, -0.24, 0.55), b=(0.0, -0.10, 0.65), l=(0.35, 0.86, -0.20), lf=(0.6, 0.2, -0.8), lp=(0.3, -0.6, -0.7), le=(0.6, 0.1, -0.8), r=(-0.02, 0.80, 0.33), rf=(-0.4, 0.5, 0.75), eye=(5, 0.95, 1))), (20, dict(e="io")), (26, P(GONE, e="io", t=(0.38, -0.05, 0))), (30, P(GONE, e="io"))],
                    feet=[("p", -5, 0.6, 0.06, 0.05), INSIDE(-0.5, 6.4, 0.14, 0.0, -0.6), ("p", 9, 13.4, 0.11, 0.02, 0.2)], **way(31, "cut", 1.7), **FAST, tight=1.15))


@move
def brDuck():
    # whip off a bow: folds nearly to the grass under the man's arms and comes up the other side
    return out(draw(31, [(0, P(GONE, **MID, h=(0, 0.44, 0), t=(0.28, 0, 0))), (8, dict(e="snap", h=(-0.05, 0.34, 0.0), t=(1.10, 0.22, -0.35), b=(0.30, 0.10, -0.1), r=(0.33, 0.62, 0.12), rf=(0.3, -0.7, 0.6), re=(1, 0.3, -0.3), l=(0.31, 0.72, -0.12), lf=(0.4, 0, -0.9), le=(0.8, 0.5, -0.2), eye=(0.8, 0.5, 3))), (10, dict(e="io", h=(0, 0.34, 0.02), t=(1.06, -0.10, 0.1))),
                         (19, dict(e="snap", h=(0.06, 0.46, 0.05), t=(0.30, -0.30, 0.30), b=(-0.05, -0.08, 0.30), **{**LEAD_ARM, "r": (0.05, 0.98, 0.28)}, eye=(3, 1.0, 4))), (25, P(GONE, e="io", t=(0.36, -0.05, 0))), (30, P(GONE, e="io"))],
                    feet=[("p", -6, -1.6, 0.06, 0.03), INSIDE(-1, 6.4, 0.14, 0.0, -0.3), ("p", 9, 13.4, 0.11, 0.02)], **way(31, "cut", 1.5), **FAST, tight=1.15))


@move
def brRock():
    # rocker: one way, the other way, back again, all shoulders
    k = lambda s: dict(h=(0.07 * s, 0.40, 0.0), t=(0.30, -0.30 * s, 0.18 * s), b=(0.03, -0.20 * s, 0.25 * s), eye=(2.5 * s, 0.9, 4))
    A = lambda s: dict(l=(0.33 if s > 0 else 0.12, 0.68 if s > 0 else 0.84, 0.05 if s > 0 else 0.29), r=(0.12 if s > 0 else 0.33, 0.84 if s > 0 else 0.68, 0.29 if s > 0 else 0.05), lf=(0.2, 0.4, 0.9), rf=(0.2, 0.4, 0.9), le=(1, 0, -0.4), re=(1, 0, -0.4))
    return out(draw(34, [(0, P(GONE, **MID, h=(0, 0.45, 0), t=(0.28, 0, 0))), (5, {**k(1), **A(1), "e": "hit"}), (12, {**k(-1.15), **A(-1), "e": "hit"}), (14, dict(e="io")),
                         (20, dict(e="hit", h=(0.06, 0.42, 0.07), t=(0.66, -0.30, 0.25), b=(0.06, -0.06, 0.3), **LEAD_ARM, eye=(2.5, 0.9, 5))), (28, P(GONE, e="io", t=(0.36, -0.04, 0))), (33, P(GONE, e="io"))],
                    feet=[("p", -1, 3.4, 0.11, 0.02, 0.2), ("n", 5.4, 10, 0.15, 0.02, -0.3), ("p", 12.8, 17.2, 0.06, 0.02)], **way(34, "cut", 1.4), **FAST, tight=1.2))


LOWH = two(r=(0.30, 0.60, 0.13), rf=(0.1, -0.1, 1), rp=(-0.6, -0.7, 0.2), re=(1, 0.2, -0.5))  # hands by his hips, thumbs out


@move
def brHitch():
    # hitch: three little stabs backwards, elbows in, ready
    return out(draw(26, [(0, P(GONE, h=(0, 0.42, -0.05), t=(0.10, 0, 0))), (3, dict(e="io", h=(0, 0.40, -0.06), t=(0.20, 0, -0.35))), (7, P(LOWH, e="hit", h=(0, 0.385, -0.08), t=(0.62, 0, 0.12), b=(0.16, 0, 0.1), eye=(0, 1.0, 5))), (12, P(LOWH, e="snap", h=(0.03, 0.435, -0.03), t=(0.30, -0.05, -0.12), b=(0.10, 0, 0))), (17, P(LOWH, e="io", h=(0, 0.42, -0.02), t=(0.32, 0, 0.05))), (25, P(GONE, e="io", h=(0, 0.48, 0), t=(0.24, 0, 0)))],
                    feet=[("p", -2, 2.4, 0.08, 0.05), ("n", 2, 6, 0.11, 0.04, -0.2), ("p", 5, 9.5, 0.12, 0.0, 0.2), ("n", 8.6, 14, 0.11, -0.02, -0.2), ("p", 13, 20, 0.10, 0.0)], **way(26, "sit", 2.9), **FAST, tight=1.2, lift=0.05))


# ── blocking down the field ─────────────────────────────────────────────────
PALMS = two(r=(0.12, 0.84, 0.34), rf=(0.0, 0.95, 0.3), rp=(-0.15, -0.2, 0.95), re=(1, -0.3, -0.2))


@move
def rcStalk():
    # breaks down in front of him, waits, then both hands into his numbers
    return out(draw(34, [(0, P(STAND, h=(0, 0.47, 0), t=(0.24, 0, 0))), (6, two(e="hit", h=(0, 0.38, -0.02), t=(0.34, 0, 0), b=(0.05, 0, 0), p=(0.23, ANK, 0.05, 0, 0.35), n=(0.23, ANK, -0.05, 0, 0.35), r=(0.24, 0.64, 0.18), rf=(0.1, 0.5, 0.85), rp=(-0.3, -0.2, 0.9), re=(1, 0, -0.4), eye=(0, 0.85, 3))), (12, dict(e="io", h=(0.03, 0.375, -0.03))),
                         (17, P(PALMS, e="hit", h=(0.03, 0.46, 0.16), t=(0.34, 0, 0.30), b=(-0.25, 0, -0.1), p=(0.17, ANK, 0.34, 0, 0.1), n=(0.21, ANK, -0.12, 0.75, 0.3), r=(0.10, 0.98, 0.33), l=(0.10, 0.93, 0.33))), (26, dict(e="io", h=(0.04, 0.45, 0.16), b=(-0.20, 0.05, 0.0))), (33, P(STAND, e="io", h=(0, 0.46, 0), t=(0.22, 0, 0)))], (0, 0), tight=1.25, wrist=84))


@move
def rcLock():
    # hands inside, elbows locked, legs driving behind him
    return out(draw(30, [(0, P(PALMS, h=(0, 0.41, 0.03), t=(0.60, 0, 0), b=(-0.10, 0, 0), eye=(0, 0.8, 3), r=(0.10, 0.80, 0.27), l=(0.10, 0.80, 0.27))), (5, P(PALMS, e="hit", h=(0.02, 0.42, 0.08), t=(0.68, -0.05, 0.10), b=(-0.22, 0, 0))), (15, dict(e="io", h=(-0.02, 0.40, 0.07), t=(0.70, 0.06, -0.12), b=(-0.20, 0, 0))), (24, dict(e="io", h=(0.02, 0.415, 0.08), t=(0.66, -0.05, 0.10))), (29, dict(e="io"))],
                    (0.9, 0.0), [], every=5.4, stance=3.6, wide=0.13, tight=1.2, lift=0.08, wrist=84))


@move
def rcCrack():
    # comes in from the side with the front shoulder, and through him
    return out(draw(30, [(0, P(DRIVE, h=(0, 0.45, 0.02), t=(0.46, 0, 0), al=(0,), ar=(0,))), (6, dict(e="snap", h=(-0.02, 0.38, 0), t=(0.60, 0.06, 0.35), b=(0.14, 0, 0.3), l=(0.13, 0.80, 0.27), lf=(-0.9, 0.2, 0.3), lp=(0, 0, -1), le=(1, 0.2, 0.2), r=(0.13, 0.80, 0.27), rf=(-0.9, 0.2, 0.3), rp=(0, 0, -1), re=(1, 0.2, 0.2), eye=(0, 0.8, 3))),
                         (11, dict(e="hit", h=(0.03, 0.46, 0.10), t=(0.38, 0.12, -0.75), b=(-0.05, 0.05, -0.35), l=(0.17, 0.82, 0.24), lf=(-0.9, 0.4, 0.1), lp=(0, 0, -1), le=(0.8, 0.1, 0.6), r=(0.26, 0.66, 0.10), rf=(0.1, 0.2, 0.9), re=(1, 0.1, -0.4), eye=(1.0, 0.85, 3))), (16, dict(e="io")), (22, dict(e="io", h=(0, 0.47, 0.02), t=(0.24, 0, 0), b=(0.05, 0, 0), al=(0,), ar=(0,))), (29, dict(e="io"))],
                    ([(0, 2.0), (8, 1.8), (13, 0.7), (20, 0.6), (29, 1.2)], 0.0), [("p", -2, 3, 0.03), ("n", 5, 9.6, 0.08, 0.02), ("p", 9.6, 18, 0.10, 0.12, -0.3)], tight=1.25))


@move
def rcShield():
    # doesn't touch him: backside out, arms wide, shuffles to stay in the way
    f = lambda s: two(h=(0.06 * s, 0.385, -0.05), t=(0.30, -0.12 * s, 0.0), b=(-0.05, 0.10 * s, 0.15 * s), r=(0.37, 0.74 + 0.05 * s, 0.05), rf=(0.8, 0.2, 0.5), rp=(-0.1, -0.5, 0.85), re=(0.5, 0.1, -0.85), eye=(2.5 * s, 0.95, 3))
    W_ = dict(p=(0.25, ANK, 0.03, 0, 0.35), n=(0.25, ANK, -0.02, 0, 0.35))
    return out(draw(36, [(0, P(STAND, h=(0, 0.46, 0), t=(0.22, 0, 0))), (6, {**f(1), **W_, "e": "hit"}), (12, dict(e="io")), (18, {**f(-1), "e": "hit"}), (23, dict(e="io")), (28, {**f(0.6), "e": "snap"}), (35, P(STAND, e="io", h=(0, 0.46, 0), t=(0.22, 0, 0)))], (0, 0), tight=1.2))


# What each stands in for until its pack has come, and what the catalog calls it.
# ── got there, and nobody has thrown it yet. Round and round, facing the passer ────────────────────────────────────────
def waits(name, n, f):
    """A loop: f(a) is the pose at a (2 pi a round). He never stands quite still, and his feet stay where they are but for the heels."""
    m = draw(n, [(i, {**f(2 * np.pi * i / n), "e": "io"}) for i in range(n)], (0, 0), loop=True, soft=1.0, tight=2.2, mask=False)
    o = m.out()
    o["loop"] = True
    return o


@move
def brReady():
    # knees bent, on the balls of his feet, a small hop of the shoulders, hands open in front of his chest: here I am
    s_, c_ = np.sin, np.cos
    return waits("brReady", 40, lambda a: dict(h=(0.034 * s_(a), 0.436 + 0.017 * c_(2 * a), 0.0), t=(0.22, 0.03 * s_(a), 0.05 * s_(a)), b=(0.06, 0, -0.06 * s_(a)), p=(0.19, ANK, 0.05, 0.05, 0.25), n=(0.19, ANK, -0.05, 0.05, 0.25), eye=(0, 1.0, 5),
                                                   l=(0.17, 0.77 + 0.012 * c_(2 * a), 0.25), r=(0.17, 0.77 + 0.012 * c_(2 * a), 0.25), lf=(-0.05, 0.7, 0.7), rf=(-0.05, 0.7, 0.7), lp=(-0.45, -0.2, 0.85), rp=(-0.45, -0.2, 0.85), le=(1, -0.35, -0.3), re=(1, -0.35, -0.3)))


@move
def brCall():
    # one arm up, waving for it, the other hand ready
    s_, c_ = np.sin, np.cos
    return waits("brCall", 48, lambda a: dict(h=(0.030 * s_(a), 0.458 + 0.016 * c_(2 * a), 0.0), t=(0.14, 0.05 + 0.02 * s_(a), 0.06 * s_(a)), b=(0.0, 0.05, 0.05 * s_(a)), p=(0.18, ANK, 0.04, 0.05, 0.25), n=(0.18, ANK, -0.05, 0.05, 0.25), eye=(0, 1.05, 5),
                                                  r=(0.20 + 0.055 * s_(2 * a), 1.16 + 0.012 * c_(2 * a), 0.12), rf=(0.16 * s_(2 * a), 1, 0.15), rp=(-0.1, -0.1, 1), re=(1, 0.05, 0.1), l=(0.18, 0.76, 0.24), lf=(-0.05, 0.65, 0.75), lp=(-0.5, -0.2, 0.8), le=(1, -0.35, -0.3)))


INFO = dict(
    brReady=("stRb2", "Open: hands ready, on his toes"), brCall=("stRb2", "Open: an arm up for it"),
    rlBlast=("rlFire", "Release: blast off"), rlHop=("rlFire", "Release: split hop"), rlSwipe=("rlSwim", "Release: two-hand chop"), rlOver=("rlSwim", "Release: swim over"),
    rlUnder=("rlRip", "Release: rip under"), rlSell=("rlJab", "Release: hard jab, cross his face"), rlSkip=("rlFire", "Release: hesitation"), rlStack=("rlJab", "Release: stack him"),
    brSlant=("brPlant", "Slant: one-step"), brChop=("brStutter", "Slant: fast feet"), brOut=("brPlant", "Out: square cut"), brLean=("brSpeed", "Out: speed lean"),
    brShake=("brStutter", "In: shoulder shake"), brClub=("brPlant", "In: club through"), brCurl=("brBack", "Curl: sit down"), brPivot=("brBack", "Curl: one-leg pivot"),
    brBrake=("brBack", "Comeback: slam the brakes"), brTurf=("brBack", "Comeback: hand in the grass"), brPost=("brPlant", "Post: head fake"), brBound=("brSpeed", "Post: long bound"),
    brCorner=("brPlant", "Corner: stick and wheel"), brCross=("brSpeed", "Out: crossover"), brGo=("brStutter", "Double move: show the hands"), brIdle=("brStutter", "Double move: coast, then go"),
    brWhip=("brBack", "Whip: unwind"), brDuck=("brBack", "Whip: duck under"), brRock=("brStutter", "In: rocker step"), brHitch=("brBack", "Hitch: three stabs"),
    rcStalk=("rlFire", "Downfield block: break down and punch"), rcLock=("blDrive", "Downfield block: locked out"), rcCrack=("rlFire", "Downfield block: crack back"), rcShield=("rlFire", "Downfield block: stay in his way"),
)

if __name__ == "__main__":
    keep({k: f() for k, f in MOVES.items()}, "routes")
