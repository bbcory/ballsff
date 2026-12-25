"""More of the arcade's dunks (pack nba-dunks; written with the others by arcade_dunks.py): big ones, over people, put back, off lobs."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade_acts import LEGS, finish
from rim import BOTH, BOTHBACK, BOTHSLAM, BOTHUP, COCK, FARR, HIPR, LOAD, OUTR, OVER, SIDE, SLAM, UPR

LEGS.update({
    "splits": ((-0.10, 0.24, 0.42), 0.0, (0.10, 0.24, -0.40), 1.3, 0),
    "star": ((-0.34, 0.12, 0.0), 0.7, (0.34, 0.12, 0.0), 0.7, 0.4),
    "knees": ((-0.13, 0.50, 0.14), 0.8, (0.13, 0.50, 0.14), 0.8, 0.4),
    "drive": ((-0.12, 0.44, 0.26), 0.4, (0.10, 0.08, -0.32), 1.25, 0.1),
    "stamp": ((-0.24, 0.20, 0.06), 0.4, (0.24, 0.20, 0.06), 0.4, 0.6),
})
ONE = ([(0, SIDE, (-0.8, -0.5, -0.3))], 6)
UPS = (-0.9, -0.5, 0.1)


def more(C):
    o = {}
    F = lambda **k: finish(C, None, **k)
    two = lambda *keys, until: dict(right=(list(keys), until), left=(list(keys), until))
    flat = lambda E, *k: [(0, 0, 0, 0), *k, (E, 0, 0, 0)]
    # both hands, one knee driven up into whoever is there
    o["d_hammer"] = F(L=10, Rl=19, N=30, E=41, lead="n", ball=[(0, (0, 0.54, 0.2)), (10, (0, 0.82, 0.24)), (14, (0, 1.16, 0.02)), (16, (0, 1.18, 0.0)), (19, (0, 1.12, 0.22))], **two((0, BOTH, HIPR), (10, BOTHUP, UPS), (15, BOTHBACK, (-0.75, 0, 0.65)), (19, BOTHSLAM, (-0.9, -0.1, 0.2)), until=19),
        legs=[(13, "drive"), (18, "drive"), (24, "long")], hips=flat(41, (14, -0.16, 0, 0.08), (19, 0.02, 0, 0), (30, 0, 0, 0)), spine=[(0, 0.1, 0, 0), (15, -0.30, 0, 0), (19, 0.24, 0, 0), (22, 0.34, 0, 0)], chest=[(0, 0.04, 0, 0), (15, -0.18, 0, 0), (19, 0.18, 0, 0)], land="wide", low=0.45)
    # slung in from the side at the end of a long arm
    o["d_side"] = F(L=10, Rl=19, N=30, E=41, lead="n", ball=[(0, (-0.10, 0.56, 0.18)), (10, (-0.28, 0.78, 0.10)), (13, (-0.42, 0.98, 0.02)), (16, (-0.30, 1.16, 0.06)), (19, (-0.06, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (10, ((-0.6, -0.75, -0.1), (-0.3, 0.6, 0.6)), (-0.6, -0.8, -0.2)), (13, ((-0.75, -0.6, -0.1), (-0.65, 0.75, 0.1)), (-0.4, -0.7, -0.6)), (16, ((-0.6, 0.3, -0.7), (0.1, 0.95, 0.3)), (-0.8, 0.0, -0.3)), (19, SLAM, FARR)], 19), left=ONE, off="shield",
        legs=[(13, "high"), (17, "bent"), (21, "swing"), (26, "long")], hips=flat(41, (13, 0, -0.15, 0.22), (19, 0, 0.1, -0.08), (30, 0, 0, 0)), spine=[(0, 0.05, 0, 0), (13, -0.05, -0.1, 0.16), (19, 0.14, 0.08, -0.12), (22, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.05, -0.25, 0.08), (19, 0.12, 0.28, -0.06)], land="wide")
    # scooped up from his shoelaces, all the way over
    o["d_scoop"] = F(L=10, Rl=21, N=32, E=43, lead="n", low=0.44, ball=[(0, (-0.10, 0.54, 0.19)), (10, (-0.20, 0.52, 0.28)), (13, (-0.24, 0.44, 0.26)), (16, (-0.34, 0.80, 0.14)), (18, (-0.24, 1.12, 0.0)), (21, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (10, ((-0.3, -0.9, -0.3), (0.0, 0.0, 1)), (-0.9, -0.2, -0.3)), (13, ((-0.3, -0.9, -0.3), (0.0, -0.2, 1)), (-0.95, 0.1, -0.1)), (16, ((-0.6, -0.75, -0.2), (-0.4, 0.7, 0.4)), (-0.6, -0.4, -0.6)), (18, COCK, UPR), (21, SLAM, FARR)], 21), left=ONE, off="wing",
        legs=[(13, "splits"), (16, "bent"), (21, "trail"), (27, "long")], hips=flat(43, (13, 0.26, -0.1, 0.05), (18, 0, -0.1, 0), (21, 0, 0, 0), (32, 0, 0, 0)), spine=[(0, 0.05, 0, 0), (13, 0.26, -0.1, 0.08), (18, -0.22, -0.1, 0), (21, 0.16, 0, 0), (24, 0.28, 0, 0)], chest=[(0, 0, 0, 0), (13, 0.12, -0.15, 0), (18, -0.12, -0.3, 0), (21, 0.12, 0.28, 0)], land="wide")
    # the splits, both hands
    o["d_split"] = F(L=10, Rl=19, N=30, E=41, lead="n", ball=[(0, (0, 0.54, 0.2)), (10, (0, 0.94, 0.20)), (13, (0, 1.14, 0.10)), (16, (0, 1.19, 0.10)), (19, (0, 1.12, 0.215))], **two((0, BOTH, HIPR), (10, BOTHUP, UPS), (15, BOTHUP, (-0.95, 0, 0.3)), (19, BOTHSLAM, (-0.9, 0, 0.2)), until=19),
        legs=[(13, "splits"), (19, "splits"), (25, "long")], hips=flat(41, (14, 0.08, 0, 0), (19, -0.05, 0, 0), (30, 0, 0, 0)), spine=[(0, 0.1, 0, 0), (14, -0.14, 0, 0), (19, 0.18, 0, 0), (22, 0.28, 0, 0)], chest=[(0, 0.03, 0, 0), (14, -0.08, 0, 0), (19, 0.12, 0, 0)], land="wide")
    # arms and legs flung out like a star, one hand
    o["d_star"] = F(L=10, Rl=19, N=30, E=41, two=True, ball=[(0, (-0.03, 0.52, 0.2)), (10, (-0.12, 0.92, 0.18)), (14, (-0.30, 1.10, 0.04)), (16, (-0.24, 1.17, 0.06)), (19, (-0.05, 1.12, 0.22))],
        right=([(0, BOTH, HIPR), (10, LOAD, OUTR), (14, ((-0.2, -0.5, -0.85), (-0.35, 0.85, -0.3)), (-0.7, -0.3, 0.3)), (19, SLAM, FARR)], 19), left=([(0, BOTH, HIPR), (8, BOTHUP, OUTR)], 9), off="wing",
        legs=[(13, "star"), (19, "star"), (25, "long")], hips=flat(41, (14, 0.06, 0, 0.12), (19, -0.04, 0, 0), (30, 0, 0, 0)), spine=[(0, 0.2, 0, 0), (14, -0.20, -0.1, 0.1), (19, 0.18, 0, 0), (22, 0.3, 0, 0)], chest=[(0, 0.05, 0, 0), (14, -0.12, -0.3, 0), (19, 0.14, 0.26, 0)], land="wide", low=0.45)
    # knees up by his elbows, both hands from way back
    o["d_knees"] = F(L=10, Rl=20, N=31, E=42, two=True, ball=[(0, (0, 0.52, 0.2)), (10, (0, 0.96, 0.20)), (14, (0, 1.17, 0.0)), (17, (0, 1.17, -0.04)), (20, (0, 1.12, 0.22))], **two((0, BOTH, HIPR), (10, BOTHUP, UPS), (15, BOTHBACK, (-0.75, 0.1, 0.65)), (20, BOTHSLAM, (-0.9, -0.1, 0.2)), until=20),
        legs=[(13, "knees"), (20, "knees"), (25, "long")], hips=flat(42, (15, 0.04, 0, 0), (20, -0.16, 0, 0), (31, 0, 0, 0)), spine=[(0, 0.2, 0, 0), (15, -0.24, 0, 0), (20, 0.24, 0, 0), (23, 0.32, 0, 0)], chest=[(0, 0.05, 0, 0), (15, -0.14, 0, 0), (20, 0.16, 0, 0)], land="wide", low=0.44)
    # tipped right over sideways round somebody
    o["d_lean"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (-0.09, 0.56, 0.18)), (10, (-0.22, 0.90, 0.14)), (14, (-0.36, 1.06, 0.06)), (17, (-0.26, 1.16, 0.02)), (20, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, ((-0.2, -0.55, -0.8), (-0.3, 0.85, -0.3)), (-0.7, -0.4, 0.3)), (17, COCK, UPR), (20, SLAM, FARR)], 20), left=ONE, off="shield",
        legs=[(13, "chest"), (18, "chest"), (25, "long")], hips=flat(42, (14, 0, -0.1, 0.34), (18, 0, 0, 0.2), (22, 0, 0, 0), (31, 0, 0, 0)), spine=[(0, 0.05, 0, 0), (14, -0.08, -0.1, 0.18), (20, 0.16, 0, 0.0), (23, 0.26, 0, 0)], chest=[(0, 0, 0, 0), (14, -0.05, -0.25, 0.08), (20, 0.12, 0.25, 0)], land="wide")
    # straight back in with one long arm, off the glass
    o["d_putone"] = F(L=8, Rl=16, N=26, E=36, two=True, ball=[(0, (-0.04, 0.84, 0.18)), (5, (-0.10, 0.92, 0.17)), (8, (-0.16, 1.06, 0.12)), (12, (-0.20, 1.18, 0.04)), (16, (-0.05, 1.12, 0.215))],
        right=([(0, LOAD, OUTR), (8, LOAD, OUTR), (12, ((-0.05, -0.3, -0.95), (0, 0.95, -0.3)), UPR), (16, SLAM, FARR)], 16), left=([(0, BOTHUP, OUTR)], 0), off="shield", legs=[(11, "drive"), (15, "drive"), (21, "long")],
        hips=flat(36, (12, 0, -0.1, 0.12), (17, 0, 0, 0), (26, 0, 0, 0)), spine=[(0, 0.12, 0, 0), (12, -0.14, -0.1, 0.12), (16, 0.14, 0, 0), (19, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (12, -0.08, -0.28, 0.05), (16, 0.1, 0.25, 0)], land="wide", low=0.46)
    # the same with both, and he means it
    o["d_puttwo"] = F(L=8, Rl=17, N=27, E=37, two=True, ball=[(0, (0, 0.82, 0.18)), (5, (0, 0.86, 0.17)), (8, (0, 1.02, 0.15)), (12, (0, 1.17, 0.0)), (14, (0, 1.18, 0.02)), (17, (0, 1.12, 0.215))], **two((0, BOTHUP, OUTR), (8, BOTHUP, UPS), (13, BOTHBACK, (-0.75, 0, 0.65)), (17, BOTHSLAM, (-0.85, 0, 0.3)), until=17),
        legs=[(11, "stamp"), (16, "stamp"), (22, "long")], spine=[(0, 0.15, 0, 0), (13, -0.24, 0, 0), (17, 0.2, 0, 0), (20, 0.32, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.14, 0, 0), (17, 0.14, 0, 0)], land="wide", low=0.45)
    # a lob taken with both and thrown straight down
    o["d_ooptwo"] = F(L=8, Rl=17, N=28, E=39, lead="n", ball=[(0, (0, 0.9, 0.2)), (8, (0, 1.12, 0.2)), (11, (0, 1.19, 0.10)), (14, (0, 1.17, -0.02)), (17, (0, 1.12, 0.215))], **two((0, BOTHUP, OUTR), (8, BOTHUP, (-0.9, 0, 0.2)), (13, BOTHBACK, (-0.75, 0, 0.65)), (17, BOTHSLAM, (-0.85, 0, 0.3)), until=17),
        legs=[(11, "glide"), (14, "knees"), (18, "swing"), (23, "long")], hips=flat(39, (13, 0.12, 0, 0), (18, -0.12, 0, 0), (28, 0, 0, 0)), spine=[(0, 0, 0, 0), (13, -0.28, 0, 0), (17, 0.22, 0, 0), (20, 0.32, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.16, 0, 0), (17, 0.16, 0, 0)], land="wide")
    # a lob a little behind him: reached back for, and over
    o["d_oopback"] = F(L=8, Rl=18, N=29, E=40, lead="n", ball=[(0, (-0.10, 0.92, 0.18)), (8, (-0.20, 1.14, 0.06)), (11, (-0.26, 1.16, -0.10)), (14, (-0.22, 1.12, -0.16)), (16, (-0.14, 1.18, -0.02)), (18, (-0.05, 1.12, 0.22))],
        right=([(0, LOAD, OUTR), (8, COCK, UPR), (12, ((0, 0.0, -1), (0, 0.6, -0.8)), (-0.5, 0.5, 0.6)), (16, OVER, UPR), (18, SLAM, FARR)], 18), left=([(0, BOTHUP, OUTR)], 0), off="out", legs=[(11, "arrow"), (15, "bent"), (19, "swing"), (24, "long")],
        hips=flat(40, (13, 0.20, -0.2, 0.08), (18, -0.08, 0.05, 0), (29, 0, 0, 0)), spine=[(0, 0, 0, 0), (13, -0.36, -0.15, 0.08), (18, 0.2, 0, 0), (21, 0.3, 0, 0)], chest=[(0, 0, 0, 0), (13, -0.2, -0.35, 0), (18, 0.16, 0.28, 0)], land="soft")
    # a lob out wide: one hand, swung in from there
    o["d_oopside"] = F(L=8, Rl=17, N=28, E=39, lead="n", ball=[(0, (-0.20, 0.92, 0.20)), (8, (-0.38, 1.04, 0.14)), (11, (-0.42, 1.06, 0.06)), (14, (-0.28, 1.18, 0.05)), (17, (-0.05, 1.12, 0.22))],
        right=([(0, LOAD, OUTR), (8, ((-0.85, -0.3, -0.4), (-0.1, 0.9, 0.4)), (-0.5, -0.7, -0.3)), (11, ((-0.8, -0.2, -0.55), (-0.2, 0.95, 0.1)), (-0.6, -0.6, -0.3)), (14, ((-0.5, 0.0, -0.85), (0.1, 0.98, 0.0)), (-0.8, 0.0, 0.2)), (17, SLAM, FARR)], 17), left=([(0, BOTHUP, OUTR)], 0), off="out", legs=[(11, "eagle"), (15, "trail"), (18, "swing"), (23, "long")],
        hips=flat(39, (11, 0, -0.1, 0.08), (17, 0, 0.05, 0), (28, 0, 0, 0)), spine=[(0, 0, 0, 0), (11, -0.08, -0.05, 0.06), (17, 0.16, 0, 0), (20, 0.28, 0, 0)], chest=[(0, 0, 0, 0), (11, -0.05, -0.25, 0.06), (17, 0.14, 0.28, 0)], land="soft")
    # no show at all: up and in before anybody has turned round
    o["d_quick"] = F(L=9, Rl=16, N=26, E=36, lead="n", ball=[(0, (-0.08, 0.60, 0.19)), (9, (-0.14, 0.94, 0.18)), (12, (-0.14, 1.13, 0.13)), (14, (-0.10, 1.17, 0.16)), (16, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (9, LOAD, OUTR), (13, OVER, UPR), (16, SLAM, FARR)], 16), left=ONE, off="wing", legs=[(12, "drive"), (16, "drive"), (21, "long")], spine=[(0, 0.05, 0, 0), (12, -0.06, 0, 0), (16, 0.08, 0, 0), (19, 0.16, 0, 0)], chest=[(0, 0, 0, 0), (12, -0.03, -0.12, 0), (16, 0.06, 0.18, 0)], land="stag")
    # a big man's: seat into the man behind him, turned, up with both
    o["d_drop"] = F(L=10, Rl=18, N=28, E=39, two=True, ball=[(0, (0, 0.60, 0.22)), (10, (0, 0.80, 0.24)), (14, (0, 1.12, 0.14)), (16, (0, 1.17, 0.14)), (18, (0, 1.12, 0.215))], **two((0, BOTH, HIPR), (10, BOTHUP, OUTR), (14, BOTHUP, (-0.9, -0.2, 0.3)), (18, BOTHSLAM, (-0.85, -0.1, 0.3)), until=18),
        legs=[(13, "stamp"), (18, "star"), (23, "long")], hips=[(0, 0, 0.7, 0), (6, 0.05, 0.6, 0), (12, 0, 0.1, 0), (18, 0, 0, 0), (39, 0, 0, 0)], spine=[(0, 0.24, 0.1, 0), (8, 0.26, 0, 0), (14, -0.06, 0, 0), (18, 0.18, 0, 0), (21, 0.3, 0, 0)], chest=[(0, 0.06, 0, 0), (14, -0.06, 0, 0), (18, 0.12, 0, 0)], land="wide", low=0.43)
    return o


# (the core dunk it stands in for, what the catalogue calls it)
MORE = {
    "d_hammer": ("d_two", "Knee up, both hands"),
    "d_side": ("d_base", "Slung in from the side"),
    "d_scoop": ("d_wind", "Scooped off the floor"),
    "d_split": ("d_two", "The splits"),
    "d_star": ("d_one", "Star"),
    "d_knees": ("d_two", "Knees up"),
    "d_lean": ("d_toma", "Leans round him"),
    "d_putone": ("d_put", "Put-back, one hand"),
    "d_puttwo": ("d_put", "Put-back, both hands"),
    "d_ooptwo": ("d_oop", "Lob, both hands"),
    "d_oopback": ("d_oop", "Lob from behind him"),
    "d_oopside": ("d_oop", "Lob out wide"),
    "d_quick": ("d_one", "Quick one"),
    "d_drop": ("d_stand", "Drop step"),
}
MOREFEET = {"d_star", "d_knees", "d_putone", "d_puttwo", "d_drop"}
