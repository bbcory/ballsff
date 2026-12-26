"""The moves only the park has and only a man who has earned them does (pack nba-street): what nobody could really do. On
arcade_acts.finish, like every other dunk; longer in the air than those, because the park keeps a man on fire up there twice as long."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
import acts, arcade_acts, arcade_dunks, rim
from arcade import BALL
from arcade_acts import FREE, LEGS, _free, finish
from arcade_dunks import held
from arcade_moves import READY
from rim import BOTHBACK, BOTHSLAM, BOTHUP, FARR, HIPR, LOAD, OUTR, OVER, SIDE, SLAM, UPR, flip

LEGS.update({
    # one knee right up, the other leg long behind him
    "sail": ((-0.17, 0.03, -0.20), 1.25, (0.17, 0.48, 0.16), 0.5, 0.2),
    # (and a little further into it)
    "sail2": ((-0.21, 0.05, -0.27), 1.35, (0.20, 0.55, 0.22), 0.8, 0.2),
    # (wound round each other as he spins)
    "whirl": ((-0.10, 0.16, -0.24), 1.2, (0.14, 0.40, 0.12), 0.7, 0.3),
    "whirl2": ((-0.13, 0.22, -0.28), 1.25, (0.17, 0.45, 0.14), 0.8, 0.3),
    # (sat on the air, knees up and out)
    "perch": ((-0.22, 0.42, 0.14), 0.7, (0.22, 0.42, 0.14), 0.7, 0.8),
    "perch2": ((-0.27, 0.47, 0.16), 0.9, (0.27, 0.45, 0.12), 0.9, 0.9),
    "tuck": ((-0.17, 0.30, 0.10), 0.7, (0.15, 0.34, 0.16), 0.5, 0.2),
})
FREE["sail"] = _free(((0.36, 0.86, 0.06), (0.41, 0.80, 0.00)), (0.96, 0.10, 0.20), (0.0, -0.98, 0.15))
# (the ball on his open hand, out to the side, like a waiter with a tray)
SPUN = ((0.80, -0.35, -0.40), (-0.55, 0.05, 0.83))
NAPE = ((-0.86, -0.15, -0.48), (0.25, 0.60, -0.75))
TRAYR = ((0.10, -0.98, 0.05), (-0.93, 0.0, 0.25))


def dunks():
    o = {}
    # From the line: up, and there he stays, laid back on the air with it out on one palm and a knee up, until he throws it down.
    o["d_line"] = dict(L=10, Rl=30, N=49, E=60, lead="n", ball=[(0, (-0.09, 0.56, 0.18)), (6, (-0.15, 0.74, 0.18)), (10, (-0.22, 0.98, 0.14)), (15, (-0.35, 1.05, 0.03)), (21, (-0.36, 1.08, 0.01)), (26, (-0.27, 1.17, 0.03)), (30, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (10, LOAD, OUTR), (15, TRAYR, (-0.6, -0.8, 0.0)), (21, TRAYR, (-0.6, -0.8, 0.0)), (26, OVER, UPR), (30, SLAM, FARR)], 30), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 6), off="sail",
        at=[(0, (0, 0, 0)), (10, (0, 0, 0)), (17, (0.05, 0.045, -0.02)), (25, (-0.02, 0.05, -0.04)), (31, (0.01, 0.0, 0.03)), (39, (0.035, -0.02, 0)), (47, (0, 0, 0)), (60, (0, 0, 0))], legs=[(14, "sail"), (24, "sail2"), (29, "swing"), (35, "tuck"), (43, "long")],
        hips=[(0, 0, 0, 0), (10, 0, 0.05, 0), (15, -0.14, 0.30, -0.16), (24, -0.16, 0.05, -0.20), (30, 0.06, 0, 0), (37, -0.10, -0.18, 0.06), (45, 0, 0, 0), (60, 0, 0, 0)],
        spine=[(0, 0.05, 0, 0), (15, -0.12, 0.05, -0.06), (24, -0.16, 0.0, -0.08), (30, 0.16, 0, 0), (33, 0.24, 0, 0), (40, -0.06, -0.12, 0.05)], chest=[(0, 0, 0, 0), (15, -0.06, -0.10, -0.04), (24, -0.08, -0.15, -0.04), (30, 0.10, 0.25, 0)], land="wide", down="one")
    # On fire and close in: thrown up like a top, laid over on his side, two whole turns with the ball out at the end of his arm, and down.
    o["d_wild"] = dict(L=10, Rl=30, N=49, E=60, lead="n", own=True, ball=[(0, (-0.08, 0.55, 0.19)), (6, (-0.15, 0.72, 0.17)), (10, (-0.24, 0.92, 0.10)), (14, (-0.38, 0.92, 0.02)), (23, (-0.39, 0.95, 0.02)), (27, (-0.24, 1.15, 0.05)), (30, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (10, LOAD, OUTR), (14, SPUN, (-0.6, -0.7, -0.4)), (23, SPUN, (-0.6, -0.7, -0.4)), (27, OVER, UPR), (30, SLAM, FARR)], 30), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 6), off="sail",
        at=[(0, (0, 0, 0)), (10, (0, 0, 0)), (17, (0.03, 0.05, 0)), (24, (-0.03, 0.05, 0)), (31, (0, 0, 0.02)), (39, (0.03, -0.02, 0)), (47, (0, 0, 0)), (60, (0, 0, 0))],
        legs=[(13, "whirl"), (23, "whirl2"), (28, "bent"), (35, "tuck"), (43, "long")],
        hips=[(0, 0, 0, 0), (7, 0, 0.25, 0), (10, 0, -0.2, 0), (14, 0.10, -2.4, 0.22), (18, 0.14, -5.2, 0.30), (22, 0.12, -8.2, 0.28), (26, 0.05, -11.0, 0.14), (29, 0.04, -12.35, 0.02), (31, 0.02, -TURN2, 0), (37, -0.08, -TURN2, 0.05), (45, 0, -TURN2, 0), (60, 0, -TURN2, 0)],
        spine=[(0, 0.05, 0, 0), (10, 0.02, 0.1, 0), (15, -0.10, -0.15, 0.10), (23, -0.10, -0.15, 0.10), (30, 0.16, 0, 0), (33, 0.24, 0, 0), (40, -0.05, 0, 0.05)], chest=[(0, 0, 0, 0), (15, -0.05, -0.15, 0.06), (23, -0.05, -0.15, 0.06), (30, 0.10, 0.15, 0)], land="wide", down="one")
    # Off the glass to himself: taken high with both hands, down behind his neck while his knees come up, elbows out like wings, and over.
    both = [(0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, 0, 0.2)), (13, BOTHBACK, (-0.8, 0.2, 0.55)), (18, NAPE, (-0.95, 0.15, 0.25)), (24, NAPE, (-0.95, 0.15, 0.25)), (27, BOTHBACK, (-0.8, 0.1, 0.6)), (30, BOTHSLAM, (-0.85, 0, 0.3))]
    o["d_nape"] = dict(L=8, Rl=30, N=49, E=60, two=True, ball=[(0, (0, 0.86, 0.18)), (5, (0, 0.92, 0.18)), (8, (0, 1.06, 0.15)), (13, (0, 1.13, -0.08)), (18, (0, 0.98, -0.19)), (24, (0, 0.97, -0.20)), (27, (0, 1.14, -0.10)), (30, (0, 1.12, 0.215))],
        right=(both, 30), left=(both, 30), off="out",
        at=[(0, (0, 0, 0)), (8, (0, 0, 0)), (16, (0.03, 0.045, 0)), (24, (-0.03, 0.05, -0.02)), (31, (0, 0, 0.02)), (39, (0.03, -0.02, 0)), (47, (0, 0, 0)), (60, (0, 0, 0))],
        legs=[(13, "perch"), (24, "perch2"), (29, "swing"), (35, "tuck"), (43, "long")],
        hips=[(0, 0, 0, 0), (13, -0.10, 0.10, 0.03), (24, -0.18, -0.10, -0.03), (30, 0.10, 0, 0), (37, -0.08, 0.10, 0.05), (45, 0, 0, 0), (60, 0, 0, 0)],
        spine=[(0, 0, 0, 0), (14, -0.12, 0, 0), (24, -0.16, 0, 0), (30, 0.20, 0, 0), (33, 0.30, 0, 0), (40, -0.05, 0, 0.05)], chest=[(0, 0, 0, 0), (14, -0.10, 0, 0), (24, -0.12, 0, 0), (30, 0.14, 0, 0)], land="wide", down="heavy")
    return o


TURN2 = 4 * np.pi
NAMES = {
    "d_nape": ("d_oop", "Off the glass: down behind his neck, elbows out, and over with both hands"),
    "d_wild": ("d_glide", "On fire: two whole turns laid over on his side, the ball at the end of his arm, and down"),
    "d_line": ("d_glide", "From the line: lies back on the air with it on one palm, then throws it down")}


def make():
    was = rim.BALL, acts.BALL, rim.rest, arcade_acts.SLAM[0]
    rim.BALL = acts.BALL = BALL
    rim.rest = lambda x: tuple(flip(v) if x > 0 else v for v in READY[:3])
    arcade_acts.SLAM[0] = True
    try:
        return {k: dict(held(finish(None, None, **v), bool(v.get("two"))), like=NAMES[k][0], name=NAMES[k][1], tags=["park", "earned"]) for k, v in dunks().items()}
    finally:
        rim.BALL, acts.BALL, rim.rest, arcade_acts.SLAM[0] = was
