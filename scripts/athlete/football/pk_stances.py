"""Pack nfl-stances: more ways to line up at every spot: five for the offensive line, five for the front, linebackers, corners and
safeties, backs, receivers, the quarterback. Loops, seen from behind and above, so each has a back and an outline of its own; nobody
is quite still. Hands are on the grass, on a knee or have something to do.
  python scripts/athlete/football/pk_stances.py"""
import os, sys

HERE_S = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE_S, os.path.join(HERE_S, "..")]
import astand
from astand import *

PACK = {}
ON = lambda s: np.array([SGN[s], 1, 1])


def st(id_, like, title):
    def keep(f):
        PACK[id_] = (f, like, title)
        return f

    return keep


def rest(m, s, place, fingers, palm, elbow):
    """One hand held somewhere, on a man standing straight (drawn as his left)."""
    x = ON(s)
    m.hand(s, *[[(0, tuple(np.array(v, float) * x))] for v in (place, fingers, palm, elbow)])


FEET = lambda wide, stag=0.0, back=0.0, out=0.35: dict(p=(wide, ANK, stag, 0.0, out), n=(wide, ANK, -stag, back, out))
BOTH = lambda at, f=(0.0, 0.1, 1.0), p=(-0.9, -0.3, 0.0), e=(1, -0.1, -0.4): dict(l=at, r=at, lf=f, rf=f, lp=p, rp=p, le=e, re=e)
HAND_HIP = ((0.165, 0.60, 0.035), (-0.55, -0.55, 0.6), (-0.75, 0.25, -0.6), (1, 0.05, -0.35))


# ── the offensive line ──────────────────────────────────────────────────────
@st("stOlRock", "stOl3", "Lineman, hand down, rocking")
def _():
    return astand.line("R", 0.41, 1.16, 0.25, 0.034, 1, 54, head=0.7, ph=0.8)


@st("stOlSit", "stOl2", "Lineman, sits back, hands on his knees")
def _():
    m = loops(58, lambda a: dict(h=(0.016 * s_(a), 0.40 + 0.012 * s_(2 * a), -0.12), t=(0.55, 0.04 * s_(a), 0), b=(0.02, 0, 0), eye=(1.4 * s_(a), 0.95, 5), **FEET(0.26, 0.03)))
    knee(m, "p", 0.22), knee(m, "n", 0.22)
    return m.out()


@st("stOlPoint", "stOl2b", "Lineman, points out his man")
def _():
    # one hand on a knee, the other says "you"
    m = loops(48, lambda a: dict(h=(0.018 * s_(a), 0.44 + 0.012 * s_(2 * a), -0.07), t=(0.60, 0.05 * s_(a), 0.10), b=(0.06, 0, 0.12), eye=(-1.6, 0.95, 4), r=(0.22, 0.78 + 0.03 * s_(2 * a), 0.32), rf=(0.25, 0.1, 0.95), rp=(-0.2, -0.95, 0.1), re=(1, -0.4, -0.1), l=(0.25, 0.55, 0.15), **FEET(0.235, 0.05)))
    knee(m, "p", 0.30)
    return m.out()


@st("stOlLoose", "stOl2", "Lineman, up, arms hanging")
def _():
    return loops(44, lambda a: dict(h=(0.045 * s_(a), 0.455 + 0.014 * abs(s_(a)), -0.05), t=(0.58, 0.12 * s_(a), 0), b=(0.14, -0.12 * s_(a), 0), eye=(0.6 * s_(a), 0.85, 5), **FEET(0.225, 0.06), **BOTH((0.255, 0.56, 0.17), (0.05, -0.75, 0.65)))).out()


@st("stTe", "stOl3b", "Tight end, hand down, ready to go")
def _():
    # a sprinter's stagger, tail up, eyes downfield
    return astand.front("n", 0.425, 1.02, 0.155, 0.17, 46, 0.026, (0.24, 0.60, 0.16), 0.9, 0.36)


# ── the defensive front ─────────────────────────────────────────────────────
@st("stDlTilt", "stDl3", "Tackle, cocked at the gap")
def _():
    m = loops(40, lambda a: dict(h=(0.012 * s_(a) + 0.02, 0.385 + 0.012 * s_(2 * a), -0.03 + 0.022 * s_(2 * a)), t=(1.08, 0.10, 0.34), b=(0.14, 0, 0.05), eye=(1.8, 0.5, 4), p=(0.19, ANK, 0.13, 0.2, 0.1), n=(0.20, ANK, -0.10, 0.9, 0.3), l=(0.27, 0.66, 0.10), lf=(0, 0.4, 0.9), le=(1, 0.1, -0.5)))
    x = ON("n")
    d = ground(0.36, 0.02)
    m.hand("n", *[[(0, tuple(np.array(v, float) * x))] for v in d[:4]])
    return m.out()


@st("stDlCoil", "stDl4", "Both hands down, tail high, coiled")
def _():
    return astand.front("pn", 0.425, 1.30, 0.165, 0.13, 32, 0.030, None, 0.35, 0.36)


@st("stDlGoal", "stDl4", "Goal line, down in the dirt")
def _():
    return astand.front("pn", 0.305, 1.12, 0.235, 0.03, 48, 0.014, None, 0.3, 0.38)


@st("stDlUp", "stEdge", "End, standing up, hands ready")
def _():
    return loops(34, lambda a: dict(h=(0.03 * s_(a), 0.44 + 0.016 * s_(2 * a), 0.0), t=(0.50, 0.08 * s_(a), 0.12), b=(0.14, -0.08 * s_(a), 0), eye=(1.2, 0.85, 4), p=(0.16, ANK, 0.15, 0, 0.1), n=(0.17, ANK, -0.16, 0.7, 0.2), **BOTH((0.19, 0.70 + 0.02 * s_(2 * a), 0.25), (0.0, 0.55, 0.83), (-0.5, -0.3, 0.8), (1, -0.45, -0.3)))).out()


@st("stDlTwitch", "stDl3b", "Hand down, the other one twitching")
def _():
    return astand.front("n", 0.39, 1.06, 0.19, 0.12, 30, 0.026, (0.25, 0.68, 0.17), 0.6, 0.34)


# ── linebackers ─────────────────────────────────────────────────────────────
@st("stLbHips", "stLb2", "Linebacker, hands on hips, reads it")
def _():
    m = loops(70, lambda a: dict(h=(0.030 * s_(a), 0.490 + 0.008 * s_(2 * a), -0.01), t=(0.16, 0.06 * s_(a), 0), b=(0.04, -0.08 * s_(a), 0), eye=(2.2 * s_(a), 0.95, 5), **FEET(0.19, 0.03)))
    for s in "pn":
        rest(m, s, *HAND_HIP)
    return m.out()


@st("stLbPoint", "stLb1", "Linebacker, sends somebody over")
def _():
    m = loops(52, lambda a: dict(h=(0.03 * s_(a), 0.445 + 0.014 * s_(2 * a), -0.03), t=(0.32, 0.06 * s_(a), -0.15), b=(0.10, 0, -0.12), eye=(-2.2, 0.95, 3), r=(0.30, 0.82 + 0.05 * s_(2 * a), 0.20), rf=(0.75, 0.15, 0.6), rp=(-0.1, -0.98, 0.1), re=(0.7, -0.7, -0.2), l=(0.25, 0.60, 0.14), **FEET(0.21, 0.04)))
    return m.out()


@st("stLbBlitz", "stLb3", "Linebacker, showing blitz")
def _():
    # up on the line, leaning over his front foot, fists going
    return loops(28, lambda a: dict(h=(0.02 * s_(a), 0.415 + 0.018 * s_(2 * a), 0.05 + 0.025 * s_(a)), t=(0.66, 0.06 * s_(a), 0), b=(0.14, 0, 0.10 * s_(a)), eye=(0.4 * s_(a), 0.8, 4), p=(0.15, ANK, 0.17, 0, 0.1), n=(0.16, ANK, -0.17, 0.9, 0.15), l=(0.20, 0.66, 0.24 - 0.05 * s_(a)), r=(0.23, 0.62, 0.10 + 0.07 * s_(a)), lf=(-0.1, 0.5, 0.85), rf=(-0.1, 0.4, 0.9))).out()


@st("stLbWide", "stLb1", "Linebacker, wide and low, palms out")
def _():
    return loops(36, lambda a: dict(h=(0.05 * s_(a), 0.375 + 0.016 * s_(2 * a), -0.08), t=(0.52, 0.12 * s_(a), 0), b=(0.14, -0.14 * s_(a), 0), eye=(0, 0.85, 5), **FEET(0.265, 0.0), **BOTH((0.27, 0.64, 0.22), (0.05, 0.45, 0.9), (-0.35, -0.25, 0.9), (1, -0.35, -0.4)))).out()


# ── corners and safeties ────────────────────────────────────────────────────
@st("stDbPress", "stDb1", "Corner, hands up in his chest")
def _():
    return loops(26, lambda a: dict(h=(0.035 * s_(a), 0.395 + 0.018 * s_(2 * a), -0.05), t=(0.46, 0.08 * s_(a), 0), b=(0.14, -0.08 * s_(a), 0), eye=(0, 0.8, 3), **FEET(0.20, 0.02, 0.35, 0.2), l=(0.155, 0.76 + 0.025 * s_(a), 0.27), r=(0.155, 0.76 - 0.025 * s_(a), 0.27), lf=(-0.05, 0.85, 0.5), rf=(-0.05, 0.85, 0.5), lp=(-0.2, -0.45, 0.87), rp=(-0.2, -0.45, 0.87), le=(1, -0.6, -0.1), re=(1, -0.6, -0.1))).out()


@st("stDbBail", "stDb2", "Corner, half turned to run")
def _():
    # side on, back foot open, eyes on the quarterback
    return loops(40, lambda a: dict(h=(0.02 * s_(a), 0.435 + 0.014 * s_(2 * a), -0.02), t=(0.28, 0.05 * s_(a), 0.65), b=(0.10, 0, -0.10), eye=(-0.6, 0.95, 5), p=(0.16, ANK, 0.13, 0.1, 0.9), n=(0.16, ANK, -0.13, 0.35, -0.3), l=(0.22, 0.62, 0.18), r=(0.24, 0.60, 0.08), lf=(0, 0.1, 1), rf=(0, 0.1, 1))).out()


@st("stDbKnees", "stSafety", "Safety, bent over his knees")
def _():
    m = loops(66, lambda a: dict(h=(0.014 * s_(a), 0.455 + 0.012 * s_(2 * a), -0.10), t=(0.74, 0.04 * s_(a), 0), b=(0.16, 0, 0), eye=(1.8 * s_(a), 1.0, 5), **FEET(0.19, 0.02)))
    knee(m, "p", 0.34), knee(m, "n", 0.34)
    return m.out()


@st("stDbCreep", "stSafety", "Safety, creeping up")
def _():
    # small steps on the spot, arms easy, never tips which way
    return loops(38, lambda a: dict(h=(0.030 * s_(a), 0.450 + 0.016 * abs(s_(a)), 0.0), t=(0.38, 0.07 * s_(a), 0.08 * s_(a)), b=(0.12, -0.08 * s_(a), -0.2 * s_(a)), eye=(0.8 * s_(a), 0.9, 5), p=(0.15, ANK + 0.06 * up(a, 1), 0.05, 0.4 * up(a, 1), 0.15), n=(0.15, ANK + 0.06 * up(a, 1, np.pi), -0.03, 0.4 * up(a, 1, np.pi), 0.15), l=(0.245, 0.59, 0.12 - 0.08 * s_(a)), r=(0.245, 0.59, 0.12 + 0.08 * s_(a)))).out()


# ── backs ───────────────────────────────────────────────────────────────────
@st("stRbTall", "stRb1", "Back, tall, hands on his thighs")
def _():
    m = loops(60, lambda a: dict(h=(0.022 * s_(a), 0.468 + 0.010 * s_(2 * a), -0.06), t=(0.48, 0.05 * s_(a), 0), b=(0.10, 0, 0), eye=(1.0 * s_(a), 0.95, 5), **FEET(0.17, 0.02)))
    knee(m, "p", 0.55), knee(m, "n", 0.55)
    return m.out()


@st("stRbLean", "stRb2", "Back, a foot forward, ready to burst")
def _():
    return loops(32, lambda a: dict(h=(0.012 * s_(a), 0.425 + 0.016 * s_(2 * a), 0.04 + 0.022 * s_(a)), t=(0.62, 0.05 * s_(a), 0), b=(0.10, 0, 0), eye=(0.5, 0.85, 5), p=(0.13, ANK, 0.17, 0, 0.1), n=(0.14, ANK, -0.17, 0.85, 0.1), l=(0.235, 0.62, 0.04), r=(0.215, 0.66, 0.24), lf=(-0.1, -0.1, 1), rf=(-0.1, 0.5, 0.85))).out()


# ── receivers ───────────────────────────────────────────────────────────────
@st("stWrHip", "stWr2", "Receiver, one hand on his hip")
def _():
    m = loops(62, lambda a: dict(h=(0.028 * s_(a), 0.487 + 0.008 * s_(2 * a), 0.01), t=(0.14, 0.06 * s_(a), 0.10), b=(0.03, -0.07 * s_(a), 0), eye=(-1.2 + 0.8 * s_(a), 0.95, 5), p=(0.13, ANK, 0.13, 0, 0.15), n=(0.14, ANK, -0.10, 0.5, 0.2), r=(0.25, 0.545, 0.07), rf=(0, -0.85, 0.5)))
    rest(m, "p", *HAND_HIP)
    return m.out()


@st("stWrHands", "stWr3", "Receiver, hands ready for the jam")
def _():
    return loops(30, lambda a: dict(h=(0.014 * s_(a), 0.435 + 0.014 * s_(2 * a), 0.05), t=(0.52, 0.04 * s_(a), 0), b=(0.10, 0, 0), eye=(0, 0.85, 4), p=(0.10, ANK, 0.20, 0, 0.0), n=(0.11, ANK, -0.18, 0.95, 0.0), l=(0.165, 0.74 + 0.03 * s_(a), 0.23), r=(0.165, 0.74 - 0.03 * s_(a), 0.23), lf=(-0.1, 0.8, 0.6), rf=(-0.1, 0.8, 0.6), lp=(-0.6, -0.2, 0.75), rp=(-0.6, -0.2, 0.75), le=(1, -0.55, -0.2), re=(1, -0.55, -0.2))).out()


@st("stWrLow", "stWr1", "Receiver, down low, back flat")
def _():
    return loops(46, lambda a: dict(h=(0.0, 0.385 + 0.010 * s_(2 * a), 0.08 + 0.016 * s_(a)), t=(0.94, 0, 0), b=(0.06, 0, 0), eye=(-0.5, 0.75, 5), p=(0.09, ANK, 0.25, 0, 0.0), n=(0.10, ANK, -0.21, 1.05, 0.0), l=(0.21, 0.60, 0.16), r=(0.235, 0.62, 0.0), lf=(0, -0.3, 0.95), rf=(0, -0.1, 1))).out()


# ── the quarterback ─────────────────────────────────────────────────────────
@st("stQbCall", "stQbGun", "Quarterback, a hand up, calls it")
def _():
    m = loops(44, lambda a: dict(h=(0.024 * s_(a), 0.455 + 0.014 * s_(2 * a), -0.02), t=(0.22, 0.05 * s_(a), 0.08 * s_(a)), b=(0.08, 0, 0), eye=(1.4 * s_(a), 0.95, 5), l=(0.17, 0.66, 0.24), lf=(-0.1, 0.3, 0.95), r=(0.235, 1.02 + 0.02 * s_(2 * a), 0.12), rf=(-0.05, 0.97, 0.2), rp=(-0.2, -0.2, 0.96), re=(1, -0.5, -0.1), **FEET(0.19, 0.03)))
    return m.out()


if __name__ == "__main__":
    import pack

    out = {}
    for k, (f, like, title) in PACK.items():
        r = dict(f())
        out[k] = dict(q=r["q"], h=r["h"], c=r["c"], loop=True, like=like, name=title)
    pack.write("nfl-stances", out)
