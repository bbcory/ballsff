"""Pack nba-street: what only the park has (docs/park-game.md). Showing off with the ball while nobody presses him (standing dribbles,
drawn like arcade_handle's, so he goes from any to any), walking off after a win and after a loss (strides, like arcade_runs), the
three winners' hands in the middle, the check up top and the way back to it, and a word for the man he has just beaten. Everyday things anybody does: nobody's own gesture."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../hoops2"), os.path.join(HERE, "..")]
from kit import *
from cheer import cheer
from arcade import stride
from arcade_handle import FL, GUARD, L, WIDE, pound, shift
from arcade_runs import BASE

P = Pack("nba-street")


# ── showing off ─────────────────────────────────────────────────────────────
@P("o_beckon", "hset", "Come on, then: calls him out with two fingers")
def _():
    # (up by his head, where it shows from above)
    a = ((-0.36, 0.99, 0.24), (-0.10, 0.45, 0.89), (0.1, 0.89, -0.45), (-0.65, -0.75, -0.1))
    b = ((-0.30, 1.03, 0.13), (0.15, 0.96, -0.22), (0.1, -0.23, -0.97), (-0.75, -0.65, -0.1))
    return pound(4, 0.44, [(-0.32, 0.45, 0.16)] * 4, L((0, GUARD), (0.16, a), (0.28, b), (0.40, a), (0.52, b), (0.64, a), (0.84, GUARD)), wide=0.22, lean=0.12, back=0.02, twist=0.40, stag=0.12, look=((0, (0, 1.05, 5)), (0.4, (0, 1.25, 4))))


@P("o_where", "hset", "Arm out, palm up: is nobody coming?")
def _():
    a = ((-0.42, 0.80, 0.12), (-0.88, 0.2, 0.42), (0.1, 0.97, -0.2), (-0.35, -0.9, -0.2))
    return pound(4, 0.495, [(-0.28, 0.52, 0.16)] * 4, L((0, GUARD), (0.18, a), (0.32, shift(a, (0.01, 0.05, 0.02))), (0.46, a), (0.60, shift(a, (0.01, 0.05, 0.02))), (0.82, GUARD)), wide=0.17, lean=0.04, back=-0.02, bob=0.024, sway=0.035,
        rock=[(0, 0, 0), (0.32, 0.22, 0.06), (0.60, 0.22, 0.06), (0.85, 0, 0)], look=((0, (0, 1.05, 5)), (0.22, (3.0, 1.1, 4)), (0.45, (-3.0, 1.1, 4)), (0.62, (0, 1.1, 5))))


@P("o_yawn", "hset", "Bored: a yawn behind his hand")
def _():
    m = ((-0.125, 0.855, 0.215), (0.55, 0.80, 0.2), (0.4, -0.15, -0.9), (-0.9, -0.45, 0.1))
    return pound(4, 0.51, [(-0.27, 0.54, 0.15)] * 4, L((0, shift(GUARD, (-0.05, -0.12, -0.05))), (0.20, m), (0.38, shift(m, (-0.01, 0.01, 0.01))), (0.56, m), (0.82, shift(GUARD, (-0.05, -0.12, -0.05)))), wide=0.15, lean=-0.05, back=-0.08, bob=0.018, dip=0.08, sway=0.02,
        rock=[(0, 0, 0), (0.38, -0.12, 0.08), (0.6, -0.12, 0.08), (0.85, 0, 0)], look=((0, (0, 1.05, 5)), (0.25, (-1.6, 1.7, 4)), (0.55, (-1.6, 1.8, 4)), (0.8, (0, 1.05, 5))))


@P("o_ankle", "hset", "Right down by his shoes, quick and tiny")
def _():
    w = ((-0.43, 0.76, 0.02), (-0.9, 0.05, 0.3), (0.1, -0.98, 0.1), (-0.35, -0.6, -0.7))
    return pound(2, 0.300, [(-0.30, 0.225, 0.30), (-0.34, 0.225, 0.26)], L((0, w), (0.5, shift(w, (0, 0.07, 0.04)))), wide=0.30, stag=0.14, lean=0.62, back=0.20, bob=0.014, dip=0.06, sway=0.05, high=0.035, look=((0, (0.9, 1.1, 4)), (0.5, (-0.9, 1.1, 4))))


@P("o_sway", "hset", "Dances with it: hips one way, shoulders the other")
def _():
    a = ((-0.38, 0.86, 0.14), (-0.55, 0.70, 0.45), (0.25, -0.6, 0.75), (-0.45, -0.85, -0.2))
    b = ((-0.30, 0.72, 0.28), (0.1, 0.4, 0.9), (0.4, -0.6, 0.7), (-0.75, -0.65, -0.1))
    return pound(4, 0.43, [(-0.30, 0.44, 0.20), (-0.36, 0.45, 0.14), (-0.30, 0.44, 0.20), (-0.36, 0.45, 0.14)], L((0, b), (0.25, a), (0.5, b), (0.75, a)), wide=0.24, sway=0.085, dip=0.05, lean=0.10, back=0.0, heels=0.9,
        rock=[(0, 0.36, 0.22), (0.25, -0.30, -0.20), (0.5, 0.36, 0.22), (0.75, -0.30, -0.20)], look=((0, (0.4, 1.15, 5)), (0.5, (-0.4, 1.15, 5))))


# ── walking off ─────────────────────────────────────────────────────────────
WALK = BASE["walk"]
f = lambda x, y, z, d, p, e: ((x, y, z), d, p, e)


@P("r_strut_walk", "a_walk", "Won it: struts off, chest out", tags=["win"])
def _():
    return stride(*WALK, 0.11, 0.12, 0.520, 0.022, -0.14, 0.62, (-0.26, 0.70, 0.30), (-0.36, 0.56, -0.14), wide=0.090, roll=0.13, eye=(0, 1.5, 5))


@P("r_arms_walk", "a_walk", "Won it: arms out to the fence, soaking it up", tags=["win"])
def _():
    a = [(0.0, *f(-0.42, 0.78, 0.10, (-0.86, 0.35, 0.36), (0.1, 0.92, -0.35), (-0.35, -0.9, -0.2))), (0.5, *f(-0.41, 0.85, 0.12, (-0.80, 0.48, 0.36), (0.1, 0.86, -0.45), (-0.35, -0.9, -0.2)))]
    return stride(*WALK, 0.10, 0.10, 0.520, 0.018, -0.18, 0.26, (0, 0, 0), (0, 0, 0), wide=0.090, roll=0.10, right=a, left=a, eye=(0, 1.7, 4))


@P("r_gutted_walk", "a_walk", "Lost it: head down, arms hanging", tags=["loss"])
def _():
    a = [(0.0, *f(-0.255, 0.500, 0.13, (0.0, -0.95, 0.3), (0.95, 0.0, 0.1), (-0.75, 0.1, -0.65))), (0.5, *f(-0.260, 0.495, 0.05, (0.0, -0.98, 0.1), (0.95, 0.0, 0.1), (-0.75, 0.1, -0.65)))]
    b = [((k[0] + 0.5) % 1, *k[1:]) for k in a]
    return stride(*WALK, 0.05, 0.04, 0.485, 0.016, 0.52, 0.16, (0, 0, 0), (0, 0, 0), wide=0.105, roll=0.08, right=a, left=sorted(b), eye=(0, 0.05, 1.5))


@P("r_hands_walk", "a_walk", "Lost it: both hands on his head", tags=["loss"])
def _():
    a = [(0.0, *f(-0.105, 1.085, 0.010, (0.92, 0.25, -0.15), (0.15, -0.95, 0.1), (-1.0, 0.05, 0.1))), (0.5, *f(-0.105, 1.090, 0.010, (0.92, 0.25, -0.15), (0.15, -0.95, 0.1), (-1.0, 0.05, 0.1)))]
    return stride(*WALK, 0.07, 0.06, 0.505, 0.012, 0.02, 0.14, (0, 0, 0), (0, 0, 0), wide=0.095, roll=0.06, right=a, left=a, eye=(0, 0.6, 3))


@P("r_strut_jog", "a_jog", "Scored: bounces back up the floor, arms loose and wide", tags=["scored"])
def _():
    return stride(*BASE["jog"], 0.20, 0.17, 0.500, 0.044, 0.04, 0.58, (-0.26, 0.86, 0.27), (-0.38, 0.62, -0.10), wide=0.095, roll=0.12, eye=(0, 1.35, 5))


def _shake(way, *k, **kw):
    # (his hands flick out by his thighs, twice a stride; he looks at the floor beside him)
    lo, hi = f(-0.300, 0.490, 0.08, (-0.10, -0.95, 0.28), (0.92, 0.0, 0.25), (-0.75, 0.05, -0.65)), f(-0.345, 0.545, 0.12, (-0.55, -0.55, 0.62), (0.6, -0.72, 0.1), (-0.6, 0.0, -0.8))
    r = [(0.0, *lo), (0.25, *hi), (0.5, *lo), (0.75, *hi)]
    return stride(*BASE[way], *k, (0, 0, 0), (0, 0, 0), right=r, left=r, eye=(-1.0, 0.45, 2.2), **kw)


@P("r_gutted_jog", "a_jog", "Scored on: jogs it off, hands loose", tags=["scored on"])
def _():
    return _shake("jog", 0.14, 0.10, 0.474, 0.028, 0.40, 0.26, wide=0.105, roll=0.08)


# ── the check up top ────────────────────────────────────────────────────────
# Two men 0.8 of a height apart, face to face, both on one clock of 43 frames: his, and the man's who guards him. street.ts CHECKS says
# whose hands the ball is in when; it is drawn on their palms, so each only has to have his hands where it is then.
CK = 43
two = lambda y, z, tip=0.25, x=-0.100: arm(x, y, z, (0.05, tip, 0.95), (0.98, 0.0, 0.10), (-0.85, -0.5, -0.15))
HIM = (0, 1.05, 3)
OUTA = arm(-0.355, 0.72, 0.20, (-0.55, 0.15, 0.82), (0.30, -0.35, 0.89), (-0.45, -0.75, -0.45))
HAVE = dict(B=(0.455, -0.04, 0.22), A=two(0.62, 0.27), s=(0.08, 0, 0), c=(0.02, 0, 0), e=HIM)
WAITS = dict(B=(0.475, -0.03, 0.16), A=arm(-0.24, 0.62, 0.23, (0.0, 0.25, 0.96), (0.45, -0.3, 0.85), (-0.8, -0.5, -0.2)), s=(0.06, 0, 0), c=(0.02, 0, 0), e=HIM)
# (he ends down in front of him, arms out; the other with the ball low, ready to go)
SAT = dict(B=(0.385, -0.08, 0.40), A=OUTA, s=(0.10, 0, 0), c=(0.02, 0, 0), e=(0, 0.95, 3))
GO = dict(B=(0.425, -0.05, 0.30), A=two(0.55, 0.28), s=(0.10, 0, 0), c=(0.02, 0, 0), e=HIM)
STEPS_ = dict(right=[(0, 0.15, FL, -0.03, 0), (30, 0.15, FL, -0.03, 0), (33, 0.19, 0.11, -0.06, 0.4), (37, 0.235, FL, -0.10, 0), (42, 0.235, FL, -0.10, 0)], left=[(0, 0.15, FL, 0.03, 0), (33, 0.15, FL, 0.03, 0), (36, 0.19, 0.10, 0.06, 0.3), (40, 0.225, FL, 0.08, 0), (42, 0.225, FL, 0.08, 0)])
EASE_ = dict(wide=0.15, stag=0.04)


def ck(keys, start, end, **k):
    return draw(CK, keys, **{"knees": 0.45, "start": start, "end": end, "turn": 0.0, **k})


@P("k_bounce_a", "e_clap", "Check, bounced: bounces it to his man, and waits with his hands on his hips", tags=["check"], hands="ball")
def _():
    return ck([(4, dict(B=(0.485, -0.04, 0.12), A=two(0.70, 0.24))), (8, dict(B=(0.44, -0.02, 0.28), A=two(0.50, 0.38, -0.45), s=(0.14, 0, 0))), (11, dict(A=two(0.47, 0.37, -0.6, -0.14))), (18, dict(B=(0.525, -0.01, 0.02, 0.10, 0.05), A=HIPS, s=(-0.05, 0.05, 0), c=(-0.03, 0, 0), e=(0, 1.2, 3))),
        (27, dict(B=(0.525, -0.01, 0.02, 0.10, 0.05), A=at(HIPS, 0, 0.01), s=(-0.06, 0.05, 0))), (32, dict(B=(0.46, -0.04, 0.20), A=two(0.46, 0.33, -0.2, -0.15), e=(0, 0.6, 1.6))), (35, dict(B=(0.45, -0.04, 0.24), A=two(0.49, 0.34, -0.1), e=(0, 0.75, 1.8)))], HAVE, GO, **EASE_)


@P("k_bounce_b", "e_clap", "Check, bounced: takes it, looks him up and down, bounces it back", tags=["check"], hands="ball")
def _():
    return ck([(10, dict(B=(0.45, -0.04, 0.24), A=two(0.47, 0.33, -0.2, -0.15), e=(0, 0.6, 1.6))), (15, dict(B=(0.455, -0.04, 0.24), A=two(0.50, 0.33, -0.1), e=(0, 0.75, 1.8))), (20, dict(B=(0.52, -0.01, 0.05, 0.12), A=two(0.74, 0.25, 0.35), s=(0.0, 0.06, 0), e=(0, 0.45, 2.2))), (25, dict(B=(0.515, 0.0, 0.08, 0.12, 0.05), A=two(0.75, 0.25, 0.35), s=(0.03, 0.06, 0), e=(0, 1.25, 2.2))),
        (28, dict(B=(0.45, -0.02, 0.26), A=two(0.51, 0.39, -0.45), s=(0.14, 0, 0), e=HIM)), (31, dict(A=two(0.48, 0.37, -0.6, -0.14))), (38, dict(SAT))], WAITS, SAT, **STEPS_)


@P("k_firm_a", "e_clap", "Check, handed over: puts it in his hands, gets it back in the chest", tags=["check"], hands="ball")
def _():
    return ck([(5, dict(B=(0.49, -0.01, 0.12), A=two(0.68, 0.30))), (9, dict(B=(0.475, 0.03, 0.18), A=two(0.70, 0.40, 0.15), s=(0.10, 0, 0))), (12, dict(A=two(0.70, 0.36, 0.15, -0.15))), (17, dict(B=(0.505, 0.02, 0.10), A=at(LOOSE, -0.02, 0.03, 0.04), s=(0.10, 0, 0), c=(0.05, 0, 0), e=(0, 1.15, 2))), (25, dict(B=(0.505, 0.03, 0.11, 0, 0.05), A=at(LOOSE, -0.02, 0.03, 0.05), s=(0.10, 0, 0.03), e=(0, 1.15, 2))),
        (28, dict(B=(0.49, -0.01, 0.10), A=two(0.73, 0.28, 0.3, -0.15), s=(0.02, 0, 0))), (31, dict(B=(0.475, -0.06, 0.02), A=two(0.72, 0.245, 0.3), s=(-0.08, 0, 0), c=(0.10, 0, 0)))], HAVE, GO, **EASE_)


@P("k_firm_b", "e_clap", "Check, handed over: takes it off him, stares, shoves it back", tags=["check"], hands="ball")
def _():
    return ck([(8, dict(B=(0.48, 0.0, 0.16), A=two(0.70, 0.30, 0.2, -0.15), e=(0, 0.9, 1.8))), (11, dict(B=(0.485, 0.0, 0.14), A=two(0.70, 0.29, 0.2))), (15, dict(B=(0.50, -0.02, 0.06), R=two(0.56, 0.150, 0.1, -0.265), L=two(0.56, 0.170, 0.1, 0.065), s=(0.04, -0.20, 0), e=(0.3, 1.15, 2))), (24, dict(B=(0.505, 0.03, 0.12, -0.25, -0.05), R=two(0.56, 0.150, 0.1, -0.265), L=two(0.56, 0.170, 0.1, 0.065), s=(0.12, -0.22, -0.04), c=(0.08, -0.15, 0), e=(0.3, 1.15, 2))),
        (27, dict(B=(0.49, -0.02, 0.10), A=two(0.70, 0.235, 0.25), s=(0.0, 0, 0))), (30, dict(B=(0.465, 0.05, 0.22), A=two(0.74, 0.40, 0.2), s=(0.12, 0, 0))), (33, dict(A=two(0.72, 0.37, 0.3, -0.15))), (39, dict(SAT))], WAITS, SAT, **STEPS_)


@P("k_word_a", "e_clap", "Check, with a word: tosses it to him, and asks him what he said", tags=["check"], hands="ball")
def _():
    ask = arm(-0.335, 0.70, 0.20, (-0.60, 0.25, 0.76), (0.15, 0.95, -0.2), (-0.45, -0.85, -0.25))
    return ck([(4, dict(B=(0.45, -0.05, 0.24), A=two(0.54, 0.24, -0.1))), (8, dict(B=(0.49, -0.01, 0.12), A=two(0.68, 0.37, 0.35))), (11, dict(A=two(0.70, 0.36, 0.45, -0.14))), (18, dict(B=(0.51, -0.02, 0.05, 0, 0.04), A=ask, s=(-0.03, 0, 0), c=(-0.02, 0, 0), e=(0, 1.15, 2.5))), (22, dict(A=at(ask, 0, 0.045), B=(0.50, -0.02, 0.06, 0, 0.06))), (27, dict(A=ask, B=(0.51, -0.02, 0.05, 0, 0.04))),
        (32, dict(B=(0.475, -0.03, 0.14), A=two(0.76, 0.32, 0.5, -0.14))), (36, dict(B=(0.47, -0.05, 0.12), A=two(0.74, 0.27, 0.4)))], HAVE, GO, **EASE_)


@P("k_word_b", "e_clap", "Check, with a word: ball on his hip, tells him something, fires it back", tags=["check"], hands="ball")
def _():
    # (the ball between his right hand and his hip, the left does the talking)
    hip = arm(-0.340, 0.575, 0.080, (0.15, -0.25, 0.95), (0.97, 0.15, -0.1), (-0.8, 0.1, -0.6))
    o, c = arm(-0.225, 0.90, 0.24, (0.15, 0.55, 0.82), (0.95, -0.2, 0.0), (-0.75, -0.75, -0.1)), arm(-0.205, 0.875, 0.26, (0.2, 0.15, 0.97), (0.6, -0.78, 0.0), (-0.75, -0.75, -0.1))
    lean = dict(B=(0.505, 0.02, 0.10, -0.15, 0.04), s=(0.06, -0.08, 0), c=(0.03, -0.05, 0), e=(0, 1.12, 2))
    return ck([(10, dict(B=(0.475, -0.03, 0.14), A=two(0.70, 0.32, 0.45, -0.14))), (14, dict(B=(0.475, -0.04, 0.14), A=two(0.70, 0.28, 0.35))), (19, dict(lean, R=hip, L=o)), (21, dict(L=c)), (23, dict(L=o, B=(0.51, 0.02, 0.10, -0.15, 0.06))), (25, dict(L=c, R=hip)), (28, dict(B=(0.49, -0.03, 0.10), A=two(0.74, 0.235, 0.4), s=(-0.02, 0, 0), e=HIM)),
        (31, dict(B=(0.475, 0.03, 0.18), A=two(0.80, 0.39, 0.25), s=(0.10, 0, 0))), (34, dict(A=two(0.78, 0.36, 0.1, -0.15))), (39, dict(SAT))], WAITS, SAT, **STEPS_)


# ── the three of them ───────────────────────────────────────────────────────
@P("e_stack", "e_clap", "Hands in the middle, down once, and up", tags=["three"])
def _():
    # each faces the middle, his right hand in; it goes down with all the others', and up over their heads
    wind = arm(-0.27, 0.72, 0.16, (-0.1, 0.5, 0.85), (0.2, -0.9, 0.3), (-0.75, -0.6, -0.3))
    in_ = arm(-0.09, 0.70, 0.36, (0.15, 0.0, 0.99), (0.05, -1.0, 0.0), (-0.85, -0.5, 0.0))
    top = arm(-0.17, 1.13, 0.17, (0.05, 0.95, 0.3), (0.3, -0.25, 0.9), (-0.9, -0.3, 0.0))
    rest = arm(-0.26, 0.60, 0.10, (0.1, -0.6, 0.75), (0.9, 0.0, 0.2), (-0.75, 0.0, -0.65))
    mid = dict(e=(0, 0.75, 1.0))
    return cheer(58, [(7, dict(B=(0.49, -0.03, 0.12), R=wind, L=rest, **mid)), (13, dict(B=(0.46, -0.02, 0.26), R=in_, L=rest, s=(0.12, 0.12, 0), **mid)), (18, dict(R=at(in_, 0, 0.05), B=(0.475, -0.02, 0.24))), (23, dict(R=at(in_, 0, -0.07), B=(0.42, -0.05, 0.32), s=(0.18, 0.12, 0), **mid)),
        (31, dict(B=(0.55, 0.0, -0.02), R=top, L=rest, s=(-0.08, 0.05, 0), c=(-0.06, 0, 0), e=(0, 1.7, 1.6))), (39, dict(B=(0.55, 0.0, -0.03), R=at(top, 0, 0.012), L=rest, s=(-0.08, 0.05, 0), c=(-0.06, 0, 0), e=(0, 1.7, 1.6))), (48, dict(R=at(LOOSE, -0.02, 0.10, 0.06)))], wide=0.16, turn=0.0)


# ── a word for him ──────────────────────────────────────────────────────────
@P("e_yap", "e_quiet", "Talk, talk, talk: his hand does the talking", tags=["talk"])
def _():
    o = arm(-0.235, 0.90, 0.20, (0.15, 0.55, 0.82), (0.95, -0.2, 0.0), (-0.75, -0.75, -0.1))
    c = arm(-0.215, 0.875, 0.22, (0.2, 0.15, 0.97), (0.6, -0.78, 0.0), (-0.75, -0.75, -0.1))
    k = [(8, dict(B=(0.50, -0.02, 0.10, -0.25, 0.05), R=o, L=LOOSE, s=(0.02, -0.12, 0.06), e=(0.2, 1.05, 3)))]
    for i, n in enumerate((13, 17, 21, 25, 29, 33)):
        k.append((n, dict(R=o if i % 2 else c, B=(0.505 if i % 2 else 0.49, -0.02, 0.10, -0.25, 0.05), s=(0.02, -0.12, 0.06 if i % 2 else 0.10), e=(0.2, 1.05, 3))))
    return cheer(44, k, wide=0.16)


@P("e_shoo", "e_quiet", "Off you go: sends him away with the back of his hand", tags=["talk"])
def _():
    a = arm(-0.16, 0.80, 0.26, (0.55, -0.35, 0.75), (-0.2, -0.85, -0.45), (-0.8, -0.6, 0.0))
    b = arm(-0.27, 0.84, 0.31, (-0.15, 0.45, 0.88), (0.1, -0.85, 0.45), (-0.75, -0.65, -0.1))
    k = [(7, dict(B=(0.51, -0.02, 0.06, 0.18, -0.04), R=a, L=LOOSE, s=(-0.03, 0.08, 0), e=(-0.3, 1.0, 3)))]
    for i, n in enumerate((12, 18, 23, 29)):
        k.append((n, dict(R=a if i % 2 else b, B=(0.515, -0.03, 0.02, 0.05 if i % 2 else -0.05, -0.04), s=(-0.05, 0.06 if i % 2 else -0.06, 0), e=(-0.3, 1.0, 3))))
    return cheer(42, k, wide=0.15)


# ── a block that goes into the fence ────────────────────────────────────────
@P("g_fence", "g_block", "Sends it into the fence, and spins right round after it", tags=["park", "earned"])
def _():
    from defense import BAL, KICK, OPEN, RISE, TALL, leap

    w = 2 * np.pi
    back = arm(-0.34, 1.02, -0.16, (-0.45, 0.75, -0.5), (0.2, 0.35, 0.9), (-0.7, 0.1, 0.35))
    thru = arm(0.02, 1.02, 0.31, (0.70, 0.45, 0.50), (0.55, 0.0, -0.8), (-0.75, -0.2, 0.4))
    # (both arms thrown wide by the turn, and the one that did it left out there)
    fling = arm(-0.41, 0.92, 0.04, (-0.93, 0.35, 0.05), (0.1, -0.35, 0.93), (-0.3, -0.85, -0.3))
    low = arm(-0.38, 0.72, 0.02, (-0.90, -0.15, 0.25), (0.2, -0.95, 0.1), (-0.4, -0.5, -0.7))
    end_ = arm(-0.36, 0.96, 0.16, (-0.62, 0.70, 0.35), (0.2, -0.45, 0.87), (-0.5, -0.8, -0.2))
    k = [(3, dict(R=RISE, L=RISE)), (6.5, dict(B=(0.562, 0, -0.16, -0.75, 0.10), s=(-0.18, -0.35, 0.06), c=(-0.08, -0.2, 0), R=back, L=at(RISE, 0, 0.03))), (8, dict(B=(0.562, 0, -0.06, -0.38, 0.05))), (9.3, dict(B=(0.562, 0, 0.02, 0.0), s=(0, 0.05, 0), R=at(TALL, -0.02, 0, 0.04), L=BAL)),
        (11, dict(B=(0.56, 0, 0.06, 1.35, -0.14), s=(0.04, 0.35, -0.08), c=(0, 0.2, 0), R=thru, L=low)), (13, dict(B=(0.56, 0, 0.04, 3.55, -0.18), s=(0.0, 0.2, -0.08), c=(0, 0.1, 0), R=fling, L=low)), (14, dict(B=(0.56, 0, 0.04, 4.55, -0.15))), (15, dict(B=(0.558, 0, 0.04, 5.45, -0.10), s=(0.0, 0.1, -0.04), R=fling, L=low))]
    land = [(17, dict(B=(0.535, -0.01, 0.06, w - 0.15), R=fling, L=low)), (20, dict(B=(0.375, -0.085, 0.40, w), s=(0.20, -0.12, 0), c=(0.02, -0.1, 0), R=end_, L=low, e=(0, 1.3, 3))), (24, dict(B=(0.42, -0.07, 0.30, w), s=(0.12, -0.08, 0), c=(0.02, -0.05, 0), R=at(end_, 0.02, -0.08), L=low, e=(0, 1.3, 3)))]
    return leap(k, KICK, OPEN, land=land)


# ── the man a breaker sent away ─────────────────────────────────────────────
@P("bk_slide", "x_slip", "Broken by a man on fire: slides off on his back, going round and round", tags=["park", "earned"])
def _():
    import arcade_falls as A

    T = -2 * np.pi
    H = [(0, *A.STAND), (3, -0.02, 0.44, -0.05, -0.25, -0.10, 0.12), (5, -0.02, 0.36, -0.06, -0.95, -0.30, 0.08), (7, -0.01, 0.14, -0.06, -1.42, -0.70, 0), (9, 0, 0.13, -0.06, -1.50, -1.15, 0), (12, 0, 0.10, -0.06, -1.50, -1.90, 0),
         (18, 0, 0.10, -0.06, -1.50, -3.50, 0.04), (24, 0, 0.10, -0.06, -1.50, -5.05, -0.04), (30, 0, 0.10, -0.06, -1.40, T + 0.15, 0), (34, 0, 0.13, -0.06, -0.30, T, 0), (37, 0, 0.24, -0.06, 0.60, T, 0), (42, *A.STAND[:4], T, 0)]
    up = lambda x, d, s: [(0, 0.2, FL, x, 0), (3 + d, 0.17, 0.18, 0.24, -0.5), (6 + d, 0.18, 0.50, 0.30, -1.0), (11, 0.24, 0.52, 0.20, -0.9), (16, 0.17 + s, 0.46, 0.28, -0.9), (21, 0.24 - s, 0.53, 0.20, -0.8), (26, 0.20, 0.46, 0.26, -0.8), (31, 0.20, 0.10, 0.36, -0.4), (34, 0.19, FL, 0.16, 0), (38, 0.2, 0.07, 0.05, 0), (42, 0.2, FL, x, 0)]
    slap, wave = A.flr(-0.42, -0.26, (-0.8, 0.0, -0.5), (-0.3, 0.3, -0.8)), ("c", (-0.40, 0.86, 0.20), (-0.75, 0.45, 0.5), (0.2, -0.3, 0.92), (-0.4, -0.8, -0.3))
    was, A.arcade_moves.Arc = A.arcade_moves.Arc, A.Fallen
    try:
        a = lambda o: [A.at(0, A.READY_), A.at(4, A.HIGH), A.at(8, slap), A.at(12, slap), A.at(18, wave if o else slap), A.at(24, slap if o else wave), A.at(30, slap), A.at(34, A.flr(-0.26, -0.20, (-0.95, -0.1, -0.1))), A.at(38, A.DROP), A.at(42, A.READY_)]
        m = A.fall(43, A.M, H, [(0, 0.15, 0, 0), (6, 0.25, 0, 0), (12, 0.15, 0, 0), (24, 0.20, 0, 0), (34, 0.4, 0, 0), (42, 0.15, 0, 0)], [(0, 0.05, 0, 0), (8, 0.15, 0, 0), (24, 0.12, 0, 0), (42, 0.05, 0, 0)], up(-0.04, 0, 0.05), up(0.04, 1, -0.03), a(0), a(1), [A.AHEAD(0), (6, (0, 3, 2)), (12, (0.3, 3, 1.5)), (24, (-0.3, 3, 1.5)), (33, (0.5, 1.5, 3)), A.AHEAD(42)], own=True)
    finally:
        A.arcade_moves.Arc = was
    return m


# ── shaken so badly that he goes backwards ──────────────────────────────────
@P("x_windmill", "x_back", "Crossed over: both arms go round, two steps back, and he just stays up", tags=["beaten"])
def _():
    from defense import LOW, STUN

    # (Arms at full length going over backwards, one half a turn behind the other. Never straight up, nor straight back behind him.)
    def mill(a):
        y, z = 0.84 + 0.25 * np.cos(a), 0.05 + 0.17 * np.sin(a)
        return arm(-0.40 + 0.07 * abs(np.cos(a)), y, z, (-0.62, 0.70 * np.cos(a), 0.55 * np.sin(a) + 0.2), (0.15, -0.6 * np.sin(a) - 0.2, 0.75), (-0.45, -0.75, -0.35))
    # (The game moves him back; a foot that is down goes forward under him as fast as that, and steps behind him again.)
    rt = [(0, 0.20, FL, -0.04, 0), (2, 0.20, FL + 0.01, 0.02, 0.3), (5, 0.19, 0.13, -0.16, 0.5), (8, 0.21, FL, -0.25, 0.15), (17, 0.21, FL, 0.10, 0), (20, 0.20, 0.10, 0.0, 0.3), (24, 0.21, FL, -0.06, 0), (33, 0.20, FL, -0.04, 0)]
    lt = [(0, 0.20, FL, 0.04, 0), (7, 0.20, FL, 0.21, -0.1), (9, 0.19, 0.09, 0.16, 0.0), (13, 0.20, 0.17, -0.12, 0.6), (16.5, 0.24, FL, -0.27, 0.1), (25, 0.22, FL, 0.03, 0), (33, 0.20, FL, 0.04, 0)]
    m = draw(34, [(3, dict(B=(0.45, -0.04, -0.08, 0.10, -0.10), s=(-0.10, 0, -0.08), R=mill(2.6), L=mill(1.0), e=(-0.5, 1.2, 3))), (5.5, dict(B=(0.47, -0.10, -0.30, 0.14, -0.14), s=(-0.22, 0.1, -0.08), c=(-0.12, 0, 0), R=mill(1.2), L=mill(-0.5), e=(0, 1.5, 3))),
        (9, dict(B=(0.47, -0.13, -0.36, 0.0, 0.10), s=(-0.26, 0, 0.12), c=(-0.12, 0, 0), R=mill(-0.8), L=mill(-2.5), e=(0, 1.5, 3))), (13, dict(B=(0.48, -0.14, -0.40, -0.10, 0.16), s=(-0.26, 0, 0.14), c=(-0.12, 0, 0), R=mill(-2.9), L=mill(-4.6), e=(0, 1.4, 3))),
        (17.5, dict(B=(0.375, -0.10, -0.10, -0.05, -0.12), s=(-0.06, 0, -0.12), c=(0.0, 0, 0), R=mill(-5.0), L=mill(-6.6), e=(0, 1.0, 3))), (22, dict(B=(0.36, -0.07, 0.36, 0, 0.0), s=(0.22, 0, 0), c=(0.05, 0, 0), R=at(OUT, -0.06, 0.05), L=at(OUT, -0.08, 0.10), e=(0, 0.9, 3))), (27, dict(B=(0.385, -0.06, 0.36), s=(0.18, 0, 0), A=OUT))],
        right=rt, left=lt, marks=STUN, start=LOW, end=LOW, knees=0.6)
    m["c"] = np.zeros_like(m["c"])
    m["c"][26:] = 3
    return m


if __name__ == "__main__":
    import arcade_fire

    for id_, m_ in arcade_fire.make().items():
        P.moves[id_] = (lambda m_=m_: m_, {})
    P.write()
