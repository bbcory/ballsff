"""Pack nba-lobs: a ball in the air on purpose. Thrown up off the backboard, taken out of the air at the top of a jump, laid in or tipped
in by a man who won't dunk it, and gone off his fingertips. (The lob pass itself is p_lob, the dunks off one are nba-dunks' d_oop….)
Marks as in the core move each is like: what the ball does at them is the game's."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../hoops2"), os.path.join(HERE, "..")]
import acts, rim
import arcade_layups  # (its ways for the legs to hang)
from arcade import BALL, flip
from arcade_acts import finish
from arcade_dunks import held as carried
from arcade_moves import READY as READY_
from rim import BOTH, BOTHUP, HIPR, OUTR, SIDE, TRAY, UPR
from kit import *
from passes import DN, SIDE2, after, put, take, throw

P = Pack("nba-lobs")
AIR = lambda x: [(0, 0.15, FL + 0.03, 0.0, 0.8), (6, 0.14, FL + 0.10, x * 0.05 - 0.03, 1.0), (12, 0.14, FL + 0.12, x * 0.08 - 0.05, 1.0), (18, 0.17, FL + 0.02, x * 0.04, 0.3), (21, 0.17, FL, x * 0.04, 0)]


@P("p_glass", "p_over", "Flipped up off the glass, one hand, on the run")
def _():
    n = 22
    R = [(0, BOTH, SIDE2), (4, ((-0.35, -0.9, 0.1), (0.1, 0.1, 1)), (-0.7, -0.5, -0.4)), (9, ((-0.1, -0.95, -0.25), (0.0, 0.45, 0.9)), (-0.8, -0.5, 0.0))]
    return throw(n, [0, 5, 9, 14, 21], [(4, dict(B=(0.43, -0.04, 0.24, -0.10), s=(0.12, -0.05, 0), e=(0, 1.7, 3))), (9, dict(B=(0.52, 0.02, -0.02, 0.12), s=(-0.10, 0.12, 0), c=(-0.08, 0.10, 0), e=(0, 2.4, 2.4))), (14, dict(B=(0.52, 0.02, 0.0, 0.10), s=(-0.10, 0.08, 0), c=(-0.08, 0.06, 0), e=(0, 2.4, 2.2)))],
        [(0, (-0.05, 0.64, 0.21)), (4, (-0.14, 0.54, 0.26)), (9, (-0.13, 1.04, 0.33))], (R, after(9, n, put(-0.12, 1.12, 0.24, (0.0, 0.9, 0.4), (0.0, -0.4, 0.9)), hold=5)), ([(0, BOTH, SIDE2)], [(4, *OUT[:3]), (14, *OUT[:3]), (21, *READY[:3])]), early=4)


@P("p_glass2", "p_over", "Thrown up off the glass with both hands")
def _():
    n = 22
    a = after(9, n, put(-0.13, 1.12, 0.20, (0.0, 0.85, 0.5), (0.1, -0.5, 0.85)), hold=5)
    h = [(0, BOTH, SIDE2), (4, ((-0.80, -0.55, -0.2), (0.1, 0.45, 0.88)), DN), (9, ((-0.70, -0.60, -0.38), (0.1, 0.9, 0.35)), (-0.9, -0.2, 0.2))]
    return throw(n, [0, 5, 9, 14, 21], [(4, dict(B=(0.40, -0.06, 0.32), s=(0.14, 0, 0), e=(0, 1.7, 3))), (9, dict(B=(0.54, 0.02, -0.06), s=(-0.14, 0, 0), c=(-0.10, 0, 0), e=(0, 2.4, 2.4))), (14, dict(B=(0.53, 0.02, -0.03), s=(-0.12, 0, 0), c=(-0.08, 0, 0), e=(0, 2.4, 2.2)))],
        [(0, (0, 0.62, 0.20)), (4, (0, 0.55, 0.25)), (9, (0, 1.06, 0.29))], (h, a), (h, a))


REACH = [(4, dict(B=(0.555, 0.0, 0.0), s=(-0.06, 0, 0), e=(0, 2.0, 1.4))), (8, dict(B=(0.562, 0.0, -0.05), s=(-0.16, 0, 0), c=(-0.10, 0, 0), e=(0, 2.0, 1.0))), (14, dict(B=(0.56, 0.0, -0.03), s=(-0.10, 0, 0), c=(-0.06, 0, 0), e=(0, 1.6, 1.4)))]


@P("c_lob", "c_high", "Up for a lob, both hands")
def _():
    return take(REACH, (0, 1.17, 0.13), (0, 0.98, 0.18), wait=(0, 0.95, 0.24), carry=(BOTHUP, BOTHUP), feet=(AIR(-1), AIR(1)))


@P("c_lob1", "c_high", "Up for a lob, one hand", tags=["one"])
def _():
    one = ((-0.10, -0.55, -0.83), (0.0, 0.83, -0.55))
    return take(REACH, (-0.13, 1.20, 0.12), (-0.02, 0.98, 0.18), right=one, one="n", other={"p": [(0, READY), (5, at(OUT, 0, 0.12, 0.05)), (10, at(OUT, 0, 0.10, 0.05)), (15, READY), (21, READY)]}, wait=(-0.12, 0.95, 0.24), carry=(BOTHUP, BOTHUP), feet=(AIR(-1), AIR(1)))


@P("x_blown", "x_back", "It goes off his hands: snatches at air, comes down, hands on his head")
def _():
    up = arm(-0.10, 1.13, 0.16, (0.35, 0.9, 0.2), (0.75, -0.3, 0.55), (-0.9, -0.2, 0.1))
    shut = arm(-0.05, 1.02, 0.20, (0.45, 0.75, 0.45), (0.85, -0.35, 0.2), (-0.9, -0.35, 0.1))
    head = arm(-0.10, 0.99, 0.045, (0.75, 0.6, -0.1), (0.35, -0.8, -0.3), (-0.95, 0.0, 0.25))
    ft = lambda x: [(0, 0.15, FL + 0.06, x * 0.03, 1.0), (5, 0.15, FL + 0.05, x * 0.05, 0.7), (8, 0.20, FL, x * 0.04, 0), (26, 0.20, FL, x * 0.04, 0)]
    return draw(27, [(2, dict(B=(0.55, 0, -0.06), s=(-0.14, 0, 0), A=up, e=(0, 1.9, 1.2))), (5, dict(B=(0.52, 0, 0.04), s=(-0.02, 0, 0), A=shut, e=(0, 1.8, 1.6))), (10, dict(B=(0.39, -0.06, 0.36), s=(0.16, 0, 0), A=OUT, e=(0.9, 1.0, 2.5))), (16, dict(B=(0.46, -0.04, 0.10), s=(-0.04, 0, 0), c=(-0.04, 0, 0), A=head, e=(0.9, 1.0, 3))), (21, dict(B=(0.46, -0.04, 0.12), s=(0.0, 0, 0), A=head, e=(0.6, 0.6, 3)))],
        marks=[0, 6, 13, 20, 26], right=ft(-1), left=ft(1), wide=0.2, knees=0.6, live=0.5)


def lays():
    """Taken out of the air and put in: the ball is over his head from the first frame."""
    F = lambda **k: k
    o = {}
    # both hands bring it down to his forehead, the right one lays it up off the glass
    o["l_oop"] = F(L=8, Rl=17, N=28, E=39, two=True, ends="roll", ball=[(0, (0, 0.86, 0.18)), (5, (0, 0.91, 0.17)), (8, (0, 1.12, 0.15)), (11, (-0.03, 1.02, 0.20)), (14, (-0.08, 1.02, 0.27)), (17, (-0.09, 1.14, 0.27))],
        right=([(0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, -0.1, 0.2)), (11, BOTH, OUTR), (14, TRAY, (-0.6, -0.75, 0.1)), (17, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.5, -0.85, 0.2))], 17), left=([(0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, -0.1, 0.2)), (12, BOTH, OUTR)], 12), off="out",
        legs=[(10, "glide"), (15, "hug"), (20, "glide"), (25, "long")], spine=[(0, -0.05, 0, 0), (8, -0.16, 0, 0), (12, 0.10, 0, 0), (17, -0.10, 0, -0.06)], chest=[(0, 0, 0, 0), (8, -0.10, 0, 0), (12, 0.05, 0, 0), (17, -0.05, 0.2, 0)])
    # never comes down with it: one hand, straight off his fingers
    o["l_ooptip"] = F(L=8, Rl=17, N=28, E=39, two=True, ends="roll", ball=[(0, (-0.10, 0.90, 0.20)), (4, (-0.13, 1.03, 0.17)), (8, (-0.14, 1.14, 0.12)), (11, (-0.16, 1.13, 0.06)), (14, (-0.15, 1.15, 0.12)), (17, (-0.11, 1.19, 0.23))],
        right=([(0, BOTHUP, OUTR), (8, ((-0.15, -0.75, -0.6), (0.0, 0.62, -0.75)), UPR), (12, ((-0.10, -0.85, -0.5), (0.0, 0.5, -0.85)), UPR), (17, ((0, -0.85, -0.5), (0, 0.6, 0.8)), (-0.7, -0.6, 0.2))], 17), left=([(0, BOTHUP, OUTR), (5, BOTHUP, OUTR)], 5), off="wing",
        legs=[(10, "long"), (16, "glide"), (22, "long")], hips=[(0, 0, 0, 0), (10, -0.1, 0.12, 0.08), (17, 0, 0, 0), (39, 0, 0, 0)], spine=[(0, -0.05, 0, 0), (10, -0.16, 0, 0.10), (17, 0.02, 0, 0)], chest=[(0, 0, 0, 0), (10, -0.10, 0.1, 0.06), (17, 0.04, 0.2, 0)])
    return o


def finishes():
    was = rim.BALL, acts.BALL, rim.rest
    rim.BALL = acts.BALL = BALL
    rim.rest = lambda x: tuple(flip(v) if x > 0 else v for v in READY_[:3])
    try:
        return {k: carried(finish(None, None, down="soft", **v), True) for k, v in lays().items()}
    finally:
        rim.BALL, acts.BALL, rim.rest = was


for k, t in (("l_oop", "Lob laid in: down to his forehead and up off the glass"), ("l_ooptip", "Lob tipped in with one hand")):
    P(k, "l_high", t)(lambda k=k: finishes()[k])

if __name__ == "__main__":
    P.write()
