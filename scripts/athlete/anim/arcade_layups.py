"""The arcade's layups and floaters beyond the core (docs/arcade-moves-catalog.md, pack nba-layups). Keyed like the dunks, on
arcade_acts.finish. Marks: start, off the floor, let go, landed, end."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import acts, arcade_acts, rim
from arcade import BALL
from arcade_acts import LEGS, finish
from arcade_dunks import held
from arcade_lands import LAND_OF
from arcade_moves import READY
from rim import BOTH, BOTHUP, HIPR, LOAD, OUTR, PUSH, SIDE, TRAY, WAITER, flip

LEGS.update({
    "side": ((-0.34, 0.30, 0.02), 0.7, (0.05, 0.08, -0.10), 1.1, 0.5),
    "frogup": ((-0.27, 0.34, -0.02), 0.9, (0.27, 0.34, -0.02), 0.9, 0.9),
    "stride": ((-0.09, 0.20, 0.38), 0.1, (0.08, 0.16, -0.38), 1.25, 0),
    "hug": ((-0.10, 0.50, 0.22), 0.8, (0.10, 0.40, 0.16), 0.9, 0.1),
    "back": ((-0.12, 0.34, -0.30), 1.25, (0.12, 0.36, -0.28), 1.25, 0),
})
GUIDE = ([(0, SIDE, (-0.8, -0.5, -0.2))], 9)
SOFT = (-0.4, -0.7, 0.5)


def layups(C):
    o = {}
    F = lambda **k: {"hold": 3, "ends": "up", "off": "shield", **k}  # (drawn in make(), once it has a name)
    # carried way out to the side and hooked up over everybody
    o["l_sweep"] = F(L=10, Rl=19, N=30, E=41, lead="n", ball=[(0, (-0.09, 0.55, 0.18)), (10, (-0.27, 0.72, 0.10)), (13, (-0.40, 0.92, 0.04)), (16, (-0.34, 1.12, 0.06)), (19, (-0.16, 1.18, 0.16))],
        right=([(0, SIDE, HIPR), (10, ((-0.4, -0.9, 0.0), (-0.4, 0.0, 0.9)), (-0.4, -0.8, -0.4)), (13, ((-0.2, -0.95, 0.1), (-0.9, 0.3, 0.2)), (-0.2, -0.8, -0.6)), (16, ((-0.3, -0.9, -0.2), (-0.5, 0.8, 0.1)), (-0.3, -0.7, -0.6)), (19, ((-0.1, -0.7, -0.7), (0.2, 0.8, -0.3)), (-0.6, -0.5, 0.3))], 19), left=GUIDE,
        legs=[(13, "side"), (18, "side"), (24, "long")], hips=[(0, 0, 0, 0), (13, 0, 0.35, 0.18), (19, 0, 0.15, 0.10), (30, 0, 0, 0), (41, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, 0, 0.1, 0.14), (19, -0.10, 0, -0.10)], chest=[(0, 0, 0, 0), (13, 0, -0.15, 0.1), (19, 0, 0.3, -0.1)], land="wide")
    # up, tucked in like a parcel, and out again on the way down
    o["l_hang"] = F(L=10, Rl=21, N=32, E=43, lead="n", ends="roll", ball=[(0, (-0.08, 0.55, 0.19)), (10, (-0.07, 0.86, 0.20)), (13, (-0.04, 0.80, 0.27)), (16, (-0.03, 0.72, 0.29)), (19, (-0.10, 0.90, 0.32)), (21, (-0.10, 1.10, 0.30))],
        right=([(0, SIDE, HIPR), (11, BOTH, OUTR), (16, BOTH, OUTR), (19, TRAY, (-0.5, -0.8, 0.1)), (21, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.4, -0.9, 0.2))], 21), left=([(0, SIDE, OUTR), (11, BOTH, OUTR), (16, BOTH, OUTR)], 16), off="out",
        legs=[(13, "hug"), (18, "hug"), (22, "glide"), (27, "long")], hips=[(0, 0, 0, 0), (15, -0.06, 0, 0), (21, 0, 0, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, 0, 0, 0), (16, 0.26, 0, 0), (21, -0.08, 0, -0.1)], chest=[(0, 0, 0, 0), (16, 0.14, 0, 0), (21, -0.05, 0.3, 0)], land="wide")
    # held out in front on one palm the whole way there
    o["l_offer"] = F(L=10, Rl=20, N=31, E=42, lead="n", ends="roll", ball=[(0, (-0.09, 0.55, 0.19)), (10, (-0.18, 0.76, 0.26)), (13, (-0.16, 0.92, 0.36)), (17, (-0.13, 0.99, 0.38)), (20, (-0.08, 1.12, 0.32))],
        right=([(0, SIDE, HIPR), (10, TRAY, (-0.5, -0.8, -0.2)), (17, TRAY, SOFT), (20, ((0, -0.92, -0.38), (0, 0.42, 0.9)), (-0.4, -0.9, 0.2))], 20), left=GUIDE, off="wing",
        legs=[(12, "stride"), (18, "stride"), (24, "long")], spine=[(0, 0.05, 0, 0), (14, 0.05, 0.0, 0), (20, -0.06, 0, -0.06)], chest=[(0, 0, 0, 0), (14, 0, 0.3, 0), (20, 0, 0.35, 0)], land="stag")
    # two hands, straight up, no fuss
    o["l_two"] = F(L=10, Rl=18, N=29, E=40, two=True, ball=[(0, (0, 0.55, 0.2)), (10, (0, 0.92, 0.24)), (14, (0, 1.10, 0.22)), (18, (0, 1.17, 0.22))],
        right=([(0, BOTH, HIPR), (10, BOTHUP, OUTR), (18, ((-0.75, -0.45, -0.45), (0, 0.9, 0.3)), (-0.9, -0.3, 0.2))], 18), left=([(0, BOTH, HIPR), (10, BOTHUP, OUTR), (18, ((-0.75, -0.45, -0.45), (0, 0.9, 0.3)), (-0.9, -0.3, 0.2))], 18),
        legs=[(13, "back"), (17, "back"), (22, "long")], spine=[(0, 0.2, 0, 0), (14, -0.08, 0, 0), (18, -0.12, 0, 0)], land="wide")
    # a soft one off both feet, knees everywhere
    o["l_drop"] = F(L=10, Rl=18, N=29, E=40, two=True, hold=4, ball=[(0, (-0.03, 0.55, 0.2)), (10, (-0.09, 0.90, 0.22)), (14, (-0.10, 1.07, 0.14)), (18, (-0.09, 1.19, 0.14))],
        right=([(0, BOTH, HIPR), (10, LOAD, OUTR), (14, WAITER, SOFT), (18, ((0, -0.85, -0.5), (0, 0.6, -0.8)), (-0.3, -0.4, 0.85))], 18), left=([(0, BOTH, HIPR), (10, BOTHUP, OUTR)], 9), off="out",
        legs=[(13, "frogup"), (18, "frogup"), (23, "long")], spine=[(0, 0.2, 0, 0), (14, -0.10, 0, 0), (18, -0.16, 0, 0)], chest=[(0, 0, 0, 0), (18, -0.06, 0.12, 0)], look=(0, 1.6, 1.4), land="wide")
    # on the run, falling off to his right, a knee kicked across
    o["l_runner"] = F(L=10, Rl=18, N=29, E=40, lead="n", hold=4, ball=[(0, (-0.08, 0.56, 0.19)), (10, (-0.20, 0.86, 0.18)), (14, (-0.29, 1.03, 0.13)), (18, (-0.30, 1.13, 0.16))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, WAITER, SOFT), (18, PUSH, (-0.4, -0.4, 0.8))], 18), left=GUIDE, off="wing", legs=[(13, "chest"), (18, "chest"), (23, "long")],
        hips=[(0, 0, 0, 0), (12, 0, 0, 0.16), (18, 0, 0, 0.24), (29, 0, 0, 0), (40, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, 0, 0, 0.08), (18, -0.05, 0, 0.12)], land="wide")
    # out from under a tall one: slung up sidearm from his hip, all of him tipped away
    o["l_sling"] = F(L=10, Rl=20, N=31, E=42, lead="n", hold=4, ball=[(0, (-0.09, 0.55, 0.18)), (10, (-0.36, 0.60, 0.08)), (13, (-0.48, 0.68, 0.10)), (17, (-0.44, 0.92, 0.18)), (20, (-0.28, 1.08, 0.22))],
        right=([(0, SIDE, HIPR), (10, TRAY, (-0.5, -0.8, -0.3)), (13, TRAY, (-0.5, -0.85, -0.2)), (17, WAITER, SOFT), (20, PUSH, (-0.7, -0.6, 0.4))], 20), left=GUIDE, off="wing",
        legs=[(13, "side"), (18, "side"), (24, "long")], hips=[(0, 0, 0, 0), (14, 0.06, 0, 0), (20, 0.08, 0, 0), (31, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, 0.05, 0, -0.26), (20, -0.05, 0, -0.30)], chest=[(0, 0, 0, 0), (13, 0, 0, -0.14), (20, 0, 0.2, -0.16)], land="wide")
    # bent double under an arm, the ball scraped up from his shoelaces
    o["l_duck"] = F(L=10, Rl=20, N=31, E=42, lead="n", ends="roll", low=0.44, ball=[(0, (-0.08, 0.52, 0.19)), (10, (-0.14, 0.56, 0.32)), (14, (-0.12, 0.62, 0.42)), (17, (-0.10, 0.84, 0.42)), (20, (-0.07, 1.06, 0.34))],
        right=([(0, SIDE, HIPR), (10, TRAY, (-0.95, -0.1, -0.2)), (15, TRAY, (-0.95, 0.1, -0.1)), (20, ((0, -0.95, -0.3), (0, 0.35, 0.94)), (-0.4, -0.9, 0.1))], 20), left=GUIDE, off="wing",
        legs=[(12, "stride"), (15, "ball"), (20, "back"), (25, "long")], hips=[(0, 0, 0, 0), (13, 0.30, 0, 0), (17, 0.12, 0, 0), (20, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, 0.30, 0, 0), (17, 0.10, 0, 0), (20, -0.12, 0, -0.08)], chest=[(0, 0, 0, 0), (13, 0.16, 0.1, 0), (20, -0.05, 0.3, 0)], land="wide")
    # under a tall man: his left shoulder goes in under the arm, the ball hidden on one palm behind his hip, and slung up round him, underhand and early
    o["l_hide"] = F(L=10, Rl=20, N=31, E=42, lead="n", ends="roll", low=0.44, ball=[(0, (-0.09, 0.55, 0.18)), (7, (-0.24, 0.60, 0.08)), (12, (-0.34, 0.60, -0.10)), (15, (-0.38, 0.66, -0.04)), (17, (-0.36, 0.80, 0.22)), (20, (-0.22, 1.03, 0.36))],
        right=([(0, SIDE, HIPR), (7, ((-0.35, -0.9, -0.1), (-0.3, -0.2, 0.9)), (-0.4, -0.5, -0.7)), (12, ((-0.15, -0.95, 0.15), (-0.7, -0.1, -0.6)), (-0.35, -0.2, -0.9)), (15, ((-0.15, -0.95, 0.1), (-0.8, 0.0, 0.2)), (-0.4, -0.3, -0.85)), (17, ((-0.1, -0.95, -0.2), (-0.3, 0.1, 0.95)), (-0.5, -0.8, -0.2)), (20, ((0, -0.92, -0.38), (0, 0.42, 0.9)), (-0.5, -0.85, 0.1))], 20), left=GUIDE, off="shield",
        legs=[(13, "hug"), (17, "hug"), (21, "side"), (26, "long")], hips=[(0, 0, 0, 0), (12, 0.20, -0.55, 0.10), (16, 0.12, -0.45, 0.14), (20, 0.02, -0.10, 0.12), (31, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, 0.24, -0.12, 0.04), (16, 0.12, -0.08, 0.08), (20, -0.08, 0.05, 0.06)], chest=[(0, 0, 0, 0), (12, 0.10, -0.12, 0), (20, -0.04, 0.22, 0)], land="wide")
    # his back to it, flicked up underhand over his own shoulder
    o["l_blind"] = F(L=10, Rl=20, N=31, E=43, lead="n", ends="back", ball=[(0, (-0.07, 0.55, 0.19)), (10, (-0.10, 0.78, 0.20)), (14, (-0.12, 0.98, 0.34)), (17, (0.12, 1.02, 0.24)), (20, (0.20, 1.13, 0.20))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, ((0.3, -0.9, 0.3), (0.4, 0.2, 0.9)), (-0.5, -0.85, 0.2)), (17, ((0.3, -0.8, 0.5), (0.2, 0.7, 0.5)), (0.3, -0.7, 0.6)), (20, ((0.2, -0.75, 0.6), (0, 0.75, 0.6)), (0.6, -0.4, 0.6))], 20), left=GUIDE,
        legs=[(13, "eagle"), (18, "eagle"), (24, "long")], hips=[(0, 0, 0, 0), (8, 0, -0.1, 0), (12, 0, -1.1, 0), (16, 0, -2.2, 0), (20, 0, -2.6, 0), (25, 0, -2.4, 0), (31, 0, -1.6, 0), (37, 0, -0.5, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, 0, -0.1, 0), (20, -0.28, -0.1, 0)], chest=[(0, 0, 0, 0), (20, -0.2, -0.1, 0)], look=(0.02, 1.5, 0.4), land="wide")
    # rocked across him and back, like the dunk but laid in
    o["l_rock"] = F(L=10, Rl=21, N=32, E=43, lead="n", ends="roll", ball=[(0, (-0.09, 0.55, 0.18)), (10, (-0.20, 0.88, 0.18)), (13, (-0.02, 0.76, 0.30)), (15, (0.14, 0.86, 0.28)), (18, (-0.04, 0.96, 0.32)), (21, (-0.13, 1.12, 0.28))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (13, ((-0.7, -0.6, -0.3), (0.6, 0.0, 0.8)), OUTR), (15, ((-0.5, -0.85, -0.1), (0.8, 0.2, 0.5)), (-0.6, -0.7, 0.4)), (18, TRAY, SOFT), (21, ((0, -0.92, -0.38), (0, 0.42, 0.9)), (-0.4, -0.9, 0.2))], 21), left=GUIDE, off="wing",
        legs=[(13, "knee"), (17, "pike"), (21, "pike"), (26, "long")], hips=[(0, 0, 0, 0), (15, 0, 0.35, -0.08), (21, -0.08, -0.1, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (15, 0.08, 0.15, -0.08), (21, -0.06, 0, 0)], chest=[(0, 0, 0, 0), (15, 0.05, 0.3, 0), (21, 0, 0.25, 0)], land="wide")
    # the inside hand: over on the wrong side of him, high
    o["l_inside"] = F(L=10, Rl=18, N=29, E=40, lead="p", ball=[(0, (0.04, 0.55, 0.20)), (10, (0.12, 0.88, 0.22)), (14, (0.24, 1.04, 0.16)), (18, (0.22, 1.15, 0.20))],
        left=([(0, BOTH, OUTR), (10, LOAD, OUTR), (14, WAITER, SOFT), (18, PUSH, (-0.4, -0.5, 0.75))], 18), right=([(0, BOTH, OUTR), (10, BOTHUP, OUTR)], 11), off="wing", legs=[(13, "chest"), (18, "stride"), (23, "long")],
        hips=[(0, 0, 0, 0), (14, 0, -0.2, -0.10), (18, 0, -0.1, -0.12), (29, 0, 0, 0), (40, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (18, -0.10, 0, -0.08)], chest=[(0, 0, 0, 0), (18, -0.04, -0.28, -0.06)], land="wide")
    # a whole turn in the air, ball on his hip, and in
    o["l_360"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (-0.08, 0.55, 0.19)), (10, (-0.10, 0.74, 0.20)), (15, (-0.12, 0.78, 0.22)), (18, (-0.12, 1.00, 0.20)), (20, (-0.10, 1.14, 0.22))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (15, LOAD, OUTR), (18, WAITER, SOFT), (20, PUSH, (-0.4, -0.4, 0.8))], 20), left=GUIDE, own=True, off="wing", legs=[(13, "ball"), (17, "ball"), (21, "trail"), (26, "long")],
        hips=[(0, 0, 0, 0), (8, 0, -0.1, 0), (13, 0, -2.4, 0.05), (17, 0, -5.0, 0), (20, 0, -6.1, 0), (23, 0, -6.283, 0), (42, 0, -6.283, 0)], spine=[(0, 0.05, 0, 0), (15, 0.12, -0.1, 0), (20, -0.06, 0, 0)], land="wide")
    # The ones with steps in them (the game gives him the longer time on the floor).
    # one long step out wide, the ball swung round in one hand, and back across the man
    o["l_euro2"] = F(L=16, Rl=24, N=35, E=46, lead="n", ball=[(0, (-0.09, 0.58, 0.20)), (4, (-0.22, 0.64, 0.18)), (8, (-0.27, 0.78, 0.18)), (12, (-0.12, 0.76, 0.32)), (16, (-0.08, 0.84, 0.31)), (20, (-0.13, 1.02, 0.22)), (24, (-0.10, 1.16, 0.20))],
        right=([(0, SIDE, HIPR), (8, LOAD, OUTR), (16, LOAD, OUTR), (20, WAITER, SOFT), (24, PUSH, (-0.4, -0.4, 0.8))], 24), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 0), off="wing",
        legs=[(19, "stride"), (24, "knee"), (30, "long")], at=[(0, (0, 0, 0)), (6, (-0.10, 0, 0)), (10, (-0.05, 0, 0)), (15, (0.10, 0, 0)), (20, (0.04, 0, 0)), (35, (0, 0, 0)), (46, (0, 0, 0))],
        hips=[(0, 0, 0, 0), (6, 0.04, -0.22, 0.14), (11, 0.04, 0.05, 0), (16, 0.02, 0.25, -0.15), (22, 0, 0.1, -0.06), (35, 0, 0, 0), (46, 0, 0, 0)], spine=[(0, 0.1, 0, 0), (6, 0.12, -0.10, 0.1), (15, 0.08, 0.14, -0.1), (24, -0.06, 0, -0.06)], chest=[(0, 0, 0, 0), (6, 0.05, -0.18, 0.05), (15, 0, 0.2, -0.05), (24, 0, 0.25, -0.08)], land="stag")
    # a hop in off one, down on both, and straight up strong
    o["l_hop2"] = F(L=14, Rl=22, N=33, E=44, two=True, hop=8, ball=[(0, (-0.08, 0.60, 0.20)), (4, (-0.10, 0.74, 0.26)), (8, (0, 0.62, 0.32)), (11, (0, 0.62, 0.32)), (14, (-0.05, 0.88, 0.26)), (18, (-0.10, 1.06, 0.16)), (22, (-0.10, 1.16, 0.19))],
        right=([(0, SIDE, HIPR), (4, BOTH, OUTR), (11, BOTH, OUTR), (14, LOAD, OUTR), (18, WAITER, SOFT), (22, PUSH, (-0.4, -0.4, 0.8))], 22), left=([(0, SIDE, OUTR), (4, BOTH, OUTR), (11, BOTH, OUTR), (14, BOTHUP, OUTR)], 14), off="wing",
        legs=[(18, "frogup"), (22, "bent"), (27, "long")], hips=[(0, 0, 0.1, 0), (5, 0, 0.15, -0.06), (10, 0.06, 0, 0), (14, 0, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (4, 0.02, 0, 0), (10, 0.22, 0, 0), (14, 0.05, 0, 0), (22, -0.08, 0, -0.08)], chest=[(0, 0, 0, 0), (10, 0.06, 0, 0), (22, 0, 0.25, -0.1)], land="wide")
    # (the two ways a person gets there, each with that finish under a tall man) the long step out, and then under his arm on the same side
    BACKR = ((-0.15, -0.95, 0.15), (-0.7, -0.1, -0.6)), (-0.35, -0.2, -0.9)
    SLUNG = lambda f, r: [(f, ((-0.15, -0.95, 0.1), (-0.8, 0.0, 0.2)), (-0.4, -0.3, -0.85)), (f + (r - f) // 2, ((-0.1, -0.95, -0.2), (-0.3, 0.1, 0.95)), (-0.5, -0.8, -0.2)), (r, ((0, -0.92, -0.38), (0, 0.42, 0.9)), (-0.5, -0.85, 0.1))]
    o["l_hide2"] = F(L=16, Rl=24, N=35, E=46, lead="n", ends="roll", ball=[(0, (-0.09, 0.58, 0.20)), (4, (-0.22, 0.64, 0.18)), (9, (-0.31, 0.64, 0.02)), (14, (-0.36, 0.61, -0.10)), (19, (-0.38, 0.68, -0.03)), (21, (-0.36, 0.81, 0.22)), (24, (-0.22, 1.03, 0.36))],
        right=([(0, SIDE, HIPR), (5, ((-0.35, -0.9, -0.1), (-0.3, -0.2, 0.9)), (-0.4, -0.5, -0.7)), (14, *BACKR), *SLUNG(19, 24)], 24), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 0), off="shield",
        legs=[(20, "hug"), (22, "hug"), (27, "side"), (31, "long")], at=[(0, (0, 0, 0)), (6, (-0.10, 0, 0)), (10, (-0.05, 0, 0)), (15, (0.10, 0, 0)), (20, (0.04, 0, 0)), (35, (0, 0, 0)), (46, (0, 0, 0))],
        hips=[(0, 0, 0, 0), (6, 0.04, -0.22, 0.14), (11, 0.08, -0.32, 0.04), (16, 0.18, -0.52, 0.04), (20, 0.12, -0.44, 0.12), (24, 0.02, -0.10, 0.12), (35, 0, 0, 0), (46, 0, 0, 0)], spine=[(0, 0.1, 0, 0), (6, 0.12, -0.10, 0.1), (16, 0.22, -0.12, 0.02), (20, 0.12, -0.08, 0.08), (24, -0.08, 0.05, 0.06)], chest=[(0, 0, 0, 0), (6, 0.05, -0.18, 0.05), (16, 0.10, -0.12, 0), (24, -0.04, 0.22, 0)], land="wide")
    # in with a hop, both feet, the ball pulled back behind him as he sinks, and up past the arm
    o["l_hide3"] = F(L=14, Rl=22, N=33, E=44, two=True, hop=8, ends="roll", ball=[(0, (-0.08, 0.60, 0.20)), (4, (-0.10, 0.74, 0.26)), (6, (-0.13, 0.69, 0.27)), (9, (-0.31, 0.63, 0.20)), (11, (-0.38, 0.60, 0.07)), (14, (-0.37, 0.62, -0.09)), (17, (-0.39, 0.70, -0.02)), (19, (-0.36, 0.83, 0.23)), (22, (-0.22, 1.03, 0.36))],
        right=([(0, SIDE, HIPR), (4, BOTH, OUTR), (6, SIDE, OUTR), (10, ((-0.3, -0.9, 0.0), (-0.5, -0.2, 0.6)), (-0.6, -0.4, -0.7)), (14, *BACKR), *SLUNG(17, 22)], 22), left=([(0, SIDE, OUTR), (4, BOTH, OUTR)], 5), off="shield",
        legs=[(17, "frogup"), (20, "frogup"), (23, "side"), (28, "long")], hips=[(0, 0, 0.1, 0), (5, 0, 0.1, -0.04), (10, 0.10, -0.25, 0.02), (14, 0.14, -0.50, 0.08), (18, 0.10, -0.42, 0.14), (22, 0.02, -0.10, 0.12), (33, 0, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (4, 0.02, 0, 0), (10, 0.24, -0.05, 0), (14, 0.16, -0.12, 0.04), (18, 0.10, -0.08, 0.08), (22, -0.08, 0.05, 0.06)], chest=[(0, 0, 0, 0), (10, 0.08, 0, 0), (14, 0.08, -0.12, 0), (22, -0.04, 0.22, 0)], land="wide")
    # his back rolled round the man, ball held tight in both hands, and up
    o["l_spin2"] = F(L=14, Rl=22, N=33, E=44, lead="n", own=True, ball=[(0, (-0.10, 0.60, 0.22)), (5, (-0.16, 0.66, 0.22)), (10, (-0.18, 0.72, 0.20)), (14, (-0.18, 0.88, 0.20)), (18, (-0.14, 1.04, 0.18)), (22, (-0.10, 1.16, 0.20))],
        right=([(0, SIDE, HIPR), (6, LOAD, HIPR), (14, LOAD, OUTR), (18, WAITER, SOFT), (22, PUSH, (-0.4, -0.4, 0.8))], 22), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 0), off="out",
        legs=[(17, "ball"), (22, "knee"), (28, "long")], hips=[(0, 0.02, -6.283, 0), (4, 0.03, -5.65, 0), (8, 0.05, -4.2, 0), (12, 0.05, -2.2, 0.03), (16, 0.02, -0.75, 0.05), (19, 0, -0.1, 0), (22, 0, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.10, 0, 0), (8, 0.12, 0.1, 0), (14, 0.05, 0, 0), (22, -0.08, 0, -0.08)], chest=[(0, 0, 0, 0), (14, 0, 0.1, 0), (22, 0, 0.25, -0.08)], land="stag")
    FING = ((0, -0.92, -0.38), (0, 0.42, 0.9))
    # the same two steps, the ball taken up early and left high on a long straight arm, a knee driven under it
    o["l_euro3"] = F(L=16, Rl=24, N=35, E=46, lead="n", ball=[(0, (-0.09, 0.58, 0.20)), (4, (-0.18, 0.72, 0.20)), (8, (-0.24, 0.90, 0.18)), (12, (-0.22, 1.06, 0.14)), (16, (-0.21, 1.18, 0.14)), (20, (-0.18, 1.26, 0.18)), (24, (-0.12, 1.26, 0.28))],
        right=([(0, SIDE, HIPR), (8, LOAD, OUTR), (14, WAITER, SOFT), (20, WAITER, SOFT), (24, PUSH, (-0.4, -0.4, 0.8))], 24), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 0), off="out",
        legs=[(19, "stride"), (24, "knee"), (30, "knee"), (34, "long")], at=[(0, (0, 0, 0)), (6, (-0.10, 0, 0)), (10, (-0.05, 0, 0)), (15, (0.10, 0, 0)), (20, (0.04, 0, 0)), (35, (0, 0, 0)), (46, (0, 0, 0))],
        hips=[(0, 0, 0, 0), (6, 0.04, -0.22, 0.14), (11, 0.04, 0.05, 0), (16, 0.02, 0.2, -0.1), (22, 0, 0.1, -0.06), (35, 0, 0, 0), (46, 0, 0, 0)], spine=[(0, 0.1, 0, 0), (6, 0.08, -0.08, 0.08), (15, -0.08, 0.1, -0.06), (24, -0.18, 0, -0.06)], chest=[(0, 0, 0, 0), (24, -0.08, 0.2, -0.06)], land="stag")
    # the hop, then down by his hip and scooped up under the man's arm, leaning well away
    o["l_hop3"] = F(L=14, Rl=22, N=33, E=44, lead="n", ball=[(0, (-0.08, 0.60, 0.20)), (4, (-0.18, 0.60, 0.24)), (8, (-0.32, 0.50, 0.16)), (11, (-0.34, 0.48, 0.14)), (14, (-0.38, 0.56, 0.24)), (18, (-0.34, 0.78, 0.36)), (22, (-0.24, 1.00, 0.38))],
        right=([(0, SIDE, HIPR), (4, TRAY, (-0.6, -0.8, -0.2)), (11, TRAY, (-0.5, -0.85, -0.2)), (18, TRAY, SOFT), (22, FING, (-0.4, -0.9, 0.2))], 22), left=([(0, SIDE, OUTR)], 0), off="wing",
        legs=[(18, "side"), (22, "side"), (27, "long")], hips=[(0, 0, 0.1, 0), (5, 0, 0.15, -0.06), (10, 0.06, 0, 0), (14, 0, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (10, 0.22, 0, -0.1), (14, 0.10, 0, -0.22), (22, -0.04, 0, -0.28)], chest=[(0, 0, 0, 0), (14, 0, 0, -0.12), (22, 0, 0.2, -0.16)], land="wide")
    FING = ((0, -0.92, -0.38), (0, 0.42, 0.9))
    # ── only a man who really can (finishes.ts: STARLAY) ──
    # shown high in the right, brought down under the block, and in with the left
    o["l_bait"] = F(L=10, Rl=21, N=32, E=43, lead="n", ends="roll", ball=[(0, (-0.02, 0.56, 0.22)), (5, (-0.05, 0.74, 0.30)), (10, (-0.10, 0.94, 0.29)), (12, (-0.10, 1.04, 0.29)), (15, (-0.02, 0.78, 0.32)), (18, (0.24, 0.86, 0.30)), (21, (0.21, 1.12, 0.28))],
        right=([(0, BOTH, HIPR), (10, BOTH, OUTR), (12, BOTH, OUTR), (15, BOTH, OUTR)], 15), left=([(0, BOTH, HIPR), (10, BOTH, OUTR), (15, BOTH, OUTR), (18, TRAY, SOFT), (21, FING, (-0.4, -0.9, 0.2))], 21), off="wing",
        legs=[(12, "stride"), (16, "hug"), (21, "side"), (26, "long")], hips=[(0, 0, 0, 0), (12, -0.05, -0.15, -0.08), (17, 0.08, 0.2, 0.08), (21, 0, 0.1, 0.12), (32, 0, 0, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, -0.12, 0, 0), (16, 0.24, 0, 0), (21, -0.06, 0, 0.10)], chest=[(0, 0, 0, 0), (12, -0.06, 0.15, 0), (16, 0.12, 0, 0), (21, 0, -0.25, 0.05)], land="wide")
    # the ball swung all the way round, down by his hip and over the top
    o["l_mill"] = F(L=10, Rl=21, N=32, E=43, lead="n", ball=[(0, (-0.09, 0.55, 0.18)), (10, (-0.16, 0.86, 0.26)), (12, (-0.28, 0.66, 0.20)), (14, (-0.40, 0.70, 0.00)), (16, (-0.40, 0.94, -0.12)), (18, (-0.27, 1.14, -0.02)), (21, (-0.10, 1.17, 0.20))],
        right=([(0, SIDE, HIPR), (10, ((-0.5, -0.8, 0.1), (-0.2, 0.0, 1)), OUTR), (12, ((-0.3, -0.9, 0.2), (-0.6, -0.5, 0.6)), (-0.4, -0.4, -0.8)), (14, ((-0.1, -0.9, 0.3), (-0.9, -0.2, -0.2)), (-0.2, -0.3, -0.9)), (16, ((-0.1, -0.7, -0.6), (-0.6, 0.6, -0.5)), (-0.4, -0.2, -0.9)), (18, WAITER, SOFT), (21, PUSH, (-0.5, -0.4, 0.7))], 21), left=GUIDE, off="wing",
        legs=[(12, "knee"), (17, "pike"), (22, "trail"), (27, "long")], hips=[(0, 0, 0, 0), (14, 0.04, -0.35, 0.05), (18, -0.06, -0.15, 0), (21, 0, 0.1, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, 0.08, -0.2, 0), (18, -0.16, 0, 0), (21, 0.02, 0, 0)], chest=[(0, 0, 0, 0), (14, 0, -0.25, 0), (18, -0.10, 0, 0), (21, 0.02, 0.2, 0)], land="wide")
    # off the wrong foot, a beat before anybody jumps
    o["l_wrong"] = F(L=10, Rl=17, N=28, E=39, lead="p", ball=[(0, (-0.09, 0.56, 0.20)), (10, (-0.15, 0.96, 0.24)), (13, (-0.14, 1.10, 0.24)), (17, (-0.10, 1.19, 0.22))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (13, WAITER, SOFT), (17, PUSH, (-0.4, -0.4, 0.8))], 17), left=GUIDE, off="shield", legs=[(13, "glide"), (17, "stride"), (22, "long")],
        hips=[(0, 0, 0, 0), (13, 0.06, 0.28, 0.10), (17, 0.02, 0.32, 0.14), (28, 0, 0, 0), (39, 0, 0, 0)], spine=[(0, 0.10, 0, 0), (13, 0.02, 0.05, 0.08), (17, -0.06, 0, 0.12)], chest=[(0, 0, 0, 0), (17, 0, 0.35, 0.06)], land="stag")
    # way up over everybody, high off the glass, falling away under it
    o["l_rainbow"] = F(L=10, Rl=20, N=31, E=42, lead="n", hold=5, ball=[(0, (-0.08, 0.55, 0.19)), (10, (-0.15, 0.88, 0.16)), (14, (-0.17, 1.08, 0.06)), (17, (-0.15, 1.17, 0.04)), (20, (-0.12, 1.23, 0.10))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, WAITER, SOFT), (17, WAITER, SOFT), (20, ((0, -0.85, -0.5), (0, 0.8, -0.55)), (-0.3, -0.4, 0.85))], 20), left=GUIDE, off="out", look=(0, 2.0, 1.0),
        legs=[(13, "knee"), (18, "back"), (24, "long")], hips=[(0, 0, 0, 0), (14, -0.14, 0, 0), (20, -0.20, 0.1, 0), (31, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, -0.16, 0, 0), (20, -0.22, 0, -0.05)], chest=[(0, 0, 0, 0), (14, -0.08, 0, 0), (20, -0.12, 0.2, 0)], land="wide")
    # pulled down between his knees in the air, then back up and in
    o["l_dip"] = F(L=10, Rl=22, N=33, E=44, lead="n", ends="roll", ball=[(0, (-0.08, 0.55, 0.19)), (10, (-0.05, 0.86, 0.26)), (13, (0, 0.70, 0.33)), (16, (0, 0.57, 0.35)), (19, (-0.05, 0.82, 0.36)), (22, (-0.10, 1.13, 0.30))],
        right=([(0, SIDE, HIPR), (10, BOTH, OUTR), (16, BOTH, OUTR), (19, BOTH, OUTR), (22, FING, (-0.4, -0.9, 0.2))], 22), left=([(0, SIDE, OUTR), (10, BOTH, OUTR), (16, BOTH, OUTR), (19, BOTH, OUTR)], 19), off="wing",
        legs=[(13, "frogup"), (17, "frogup"), (22, "trail"), (28, "long")], hips=[(0, 0, 0, 0), (15, 0.12, 0, 0), (22, -0.04, 0, 0), (44, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (15, 0.32, 0, 0), (22, -0.12, 0, -0.06)], chest=[(0, 0, 0, 0), (15, 0.18, 0, 0), (22, -0.06, 0.25, 0)], land="wide")
    # ── a man who only wants it to go in (PLAINLAY) ──
    # stops, looks at it, and pushes it up there off both feet
    o["l_careful"] = F(L=10, Rl=18, N=29, E=40, two=True, ball=[(0, (-0.03, 0.55, 0.2)), (10, (-0.09, 0.84, 0.24)), (14, (-0.10, 0.96, 0.26)), (18, (-0.09, 1.08, 0.29))],
        right=([(0, BOTH, HIPR), (10, LOAD, OUTR), (18, PUSH, (-0.6, -0.6, 0.5))], 18), left=([(0, BOTH, HIPR), (10, ((-0.95, -0.15, -0.2), (0, 0.85, 0.5)), OUTR), (16, ((-0.95, -0.1, -0.2), (0, 0.9, 0.4)), OUTR)], 16), off="shield",
        legs=[(13, "long"), (18, "long"), (23, "long")], spine=[(0, 0.18, 0, 0), (12, 0.06, 0, 0), (18, 0.02, 0, 0)], land="wide")
    # both hands round it all the way, swung up and out to the side of him, past the man: from behind, both arms are over there
    o["l_shelf"] = F(L=10, Rl=18, N=29, E=40, lead="n", ball=[(0, (0.05, 0.56, 0.21)), (10, (0.02, 0.70, 0.30)), (14, (-0.17, 0.92, 0.27)), (18, (-0.29, 1.07, 0.21))],
        right=([(0, BOTH, HIPR), (10, BOTH, OUTR), (14, BOTH, OUTR), (18, ((-0.62, -0.72, -0.2), (-0.25, 0.7, 0.65)), OUTR)], 18), left=([(0, BOTH, HIPR), (10, BOTH, OUTR), (14, BOTH, OUTR), (18, ((-0.80, 0.05, -0.55), (0.25, 0.85, 0.4)), (-0.6, -0.6, 0.4))], 18),
        legs=[(13, "side"), (18, "side"), (23, "long")], hips=[(0, 0, 0, 0), (10, 0, 0.20, -0.05), (14, 0, -0.10, 0.10), (18, 0, -0.18, 0.16), (29, 0, 0, 0), (40, 0, 0, 0)], spine=[(0, 0.10, 0, 0), (10, 0.12, 0.12, -0.05), (18, 0.0, -0.22, 0.10)], chest=[(0, 0, 0, 0), (18, 0, -0.22, 0.06)], land="stag")
    # put up from his shoulder like a shot, the other arm stuck out
    o["l_put"] = F(L=10, Rl=18, N=29, E=40, lead="n", ball=[(0, (-0.09, 0.56, 0.18)), (10, (-0.19, 0.86, 0.10)), (13, (-0.20, 0.90, 0.09)), (18, (-0.12, 1.12, 0.27))],
        right=([(0, SIDE, HIPR), (10, WAITER, (-0.8, -0.6, 0.1)), (13, WAITER, (-0.8, -0.6, 0.1)), (18, PUSH, (-0.6, -0.5, 0.5))], 18), left=([(0, SIDE, (-0.8, -0.5, -0.2))], 7), off="wing",
        legs=[(13, "bent"), (18, "bent"), (23, "long")], hips=[(0, 0, 0, 0), (13, 0.02, -0.40, 0.06), (18, 0.02, 0.05, 0), (40, 0, 0, 0)], spine=[(0, 0.10, 0, 0), (13, 0.10, -0.12, 0.05), (18, 0.06, 0.05, 0)], chest=[(0, 0, 0, 0), (13, 0, -0.2, 0.06), (18, 0, 0.25, 0)], land="wide")
    # no time: heaved up at it from his waist
    o["l_heave"] = F(L=10, Rl=17, N=28, E=39, lead="n", ball=[(0, (-0.02, 0.55, 0.21)), (10, (-0.05, 0.60, 0.33)), (13, (-0.08, 0.72, 0.41)), (17, (-0.05, 1.00, 0.42))],
        right=([(0, BOTH, HIPR), (10, BOTH, OUTR), (13, TRAY, (-0.7, -0.7, 0.0)), (17, ((0, -0.95, -0.2), (0, 0.3, 0.95)), (-0.6, -0.8, 0.1))], 17), left=([(0, BOTH, HIPR), (10, BOTH, OUTR)], 10), off="out",
        legs=[(12, "trail"), (17, "trail"), (22, "long")], hips=[(0, 0, 0, 0), (13, 0.16, 0, 0), (17, 0.10, 0, 0), (39, 0, 0, 0)], spine=[(0, 0.12, 0, 0), (13, 0.22, 0, 0), (17, 0.10, 0, 0)], chest=[(0, 0, 0, 0), (13, 0.08, 0, 0), (17, 0.0, 0.2, 0)], land="stag")
    return o


# (the core layup it stands in for, what the catalogue calls it)
NAMES = {
    "l_sweep": ("l_high", "Swept in from the side"),
    "l_hang": ("l_under", "Tucks it and waits"),
    "l_offer": ("l_scoop", "Held out on one palm"),
    "l_two": ("l_power", "Both hands"),
    "l_drop": ("l_float", "Two-foot floater"),
    "l_runner": ("l_float", "Runner falling away"),
    "l_duck": ("l_scoop", "Ducks under"),
    "l_sling": ("l_float", "Sidearm, tipped away"),
    "l_hide": ("l_scoop", "Under a tall man: hidden behind his hip, slung up round him"),
    "l_hide2": ("l_euro", "Euro step, then under a tall man's arm"),
    "l_hide3": ("l_hop", "Hop step, then under a tall man's arm"),
    "l_blind": ("l_rev", "Over the shoulder"),
    "l_rock": ("l_roll", "Rocks it across"),
    "l_inside": ("l_quick", "Inside hand"),
    "l_euro2": ("l_euro", "Wide Euro step"),
    "l_hop2": ("l_hop", "Hop step"),
    "l_euro3": ("l_euro", "Euro step, left up high"),
    "l_hop3": ("l_hop", "Hop step and scoop"),
    "l_spin2": ("l_spin", "Spin and up"),
    "l_360": ("l_over", "Three-sixty layup"),
    "l_bait": ("l_switch", "Shows it high, brings it under to the other hand"),
    "l_mill": ("l_over", "Swung all the way round"),
    "l_wrong": ("l_quick", "Off the wrong foot"),
    "l_rainbow": ("l_high", "High off the glass, falling back"),
    "l_dip": ("l_under", "Down between his knees and up again"),
    "l_careful": ("l_power", "Stops and pushes it up"),
    "l_shelf": ("l_power", "Both hands, swung up and out round him"),
    "l_put": ("l_over", "Put up from his shoulder"),
    "l_heave": ("l_scoop", "Heaved up from his waist"),
}
BOTHFEET = {"l_two", "l_drop", "l_hop2", "l_hide3"}


def make():
    was = rim.BALL, acts.BALL, rim.rest
    rim.BALL = acts.BALL = BALL
    rim.rest = lambda x: tuple(flip(v) if x > 0 else v for v in READY[:3])
    try:
        return {k: held(finish(None, None, down=LAND_OF.get(k), **v), k in BOTHFEET, hop=8 if k in ("l_hop2", "l_hop3", "l_hide3") else 0) for k, v in layups(None).items()}
    finally:
        rim.BALL, acts.BALL, rim.rest = was


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    o = make()
    pack.write("nba-layups", {k: dict(o[k], like=a, name=b) for k, (a, b) in NAMES.items()})
