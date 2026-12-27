"""The arcade's jump shots beyond the core (docs/arcade-moves-catalog.md, pack nba-jumpers). All are arcade_moves.shot: a deep
load, legs that do something up there, the ball let go on the same mark, the hand left up. What makes one his own is the shape he
is in at the top, so that is where they differ most."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import acts, rim
from arcade import BALL
from arcade_dunks import held as settle
from arcade_lands import LAND_OF
from arcade_moves import AIR, HIP, OUT, READY, shot, swing
from bodymath import *
from rim import BOTH, BOTHUP, LOAD, OUTR, PUSH, SIDE, WAITER, flip

from arcade_jumpers_more import MORE, more

AIR.update({
    # (out, up, forward, toes down) right, left
    "frog": ((0.27, 0.30, -0.02, 0.9), (0.27, 0.30, -0.02, 0.9)),
    "star": ((0.36, 0.14, 0.02, 0.6), (0.36, 0.14, 0.02, 0.6)),
    "pin": ((0.045, 0.05, -0.02, 1.2), (0.045, 0.05, -0.02, 1.2)),
    "scissor": ((0.11, 0.16, -0.36, 1.2), (0.11, 0.16, 0.34, 0.1)),
    "one": ((0.13, 0.36, 0.24, 0.6), (0.11, 0.06, -0.06, 1.1)),
    "heel": ((0.12, 0.36, -0.30, 1.2), (0.11, 0.07, 0.02, 0.9)),
    "sit": ((0.14, 0.34, 0.30, 0.1), (0.14, 0.34, 0.30, 0.1)),
    # (sits there until he has let it go and well after: "sit" shoots them straight at that moment)
    "seat": ((0.14, 0.34, 0.30, 0.1), (0.14, 0.34, 0.30, 0.1)),
    "outR": ((0.40, 0.16, 0.0, 0.5), (0.05, 0.08, -0.06, 1.1)),
    "outL": ((0.05, 0.08, -0.06, 1.1), (0.40, 0.16, 0.0, 0.5)),
})
# both hands behind it, pushed off the forehead
TWO = lambda x: [(0, BOTH, HIP), (8, ((-0.7, -0.4, -0.55), (0.1, 0.9, 0.1)), (-0.9, -0.4, 0.2)), (14, ((-0.62, -0.45, -0.65), (0.15, 0.85, -0.45)), (-0.8, -0.1, 0.6)), (20, ((-0.6, -0.35, -0.7), (0.1, 0.9, -0.2)), (-0.8, -0.2, 0.5))]
UPBOTH = [(0, (-0.15, 1.08, 0.24), (0.1, 0.6, 0.8), (0.2, -0.8, 0.55)), (31, (-0.19, 1.04, 0.28), (0, 0.2, 0.98), (0.1, -0.95, 0.2)), (36, (-0.25, 0.86, 0.26), (0, 0.1, 0.99), (0.1, -0.95, 0.2)), (43, *READY[:3])]
BACK = [(0, (-0.30, 0.78, 0.18), (-0.4, 0.1, 0.9), (0.4, -0.85, 0.2)), (10, (-0.38, 0.74, 0.02), (-0.4, -0.6, 0.4), (0.6, -0.6, -0.3)), (15, (-0.32, 0.64, -0.20), (0.2, -0.8, -0.5), (0.7, 0.2, -0.6)), (30, (-0.28, 0.62, -0.18), (0.2, -0.8, -0.5), (0.7, 0.2, -0.6)), (43, *READY[:3])]


def make_raw():
    o = {}
    # ── a man's own form
    o["j_sling"] = dict(low=0.40, dip=0.40, start=(-0.16, 0.48, 0.18), sett=(-0.26, 0.90, 0.16), top=(-0.21, 1.08, 0.29), air="pin", side=0.35, tilt=-0.12, off=14,
        right=[(0, SIDE, HIP), (6, LOAD, HIP), (14, ((-0.55, -0.65, -0.5), (0.2, 0.55, 0.3)), (-0.5, -0.85, -0.1)), (20, ((-0.3, -0.55, -0.78), (0.1, 0.8, 0.2)), (-0.6, -0.7, 0.2))])
    o["j_heave"] = dict(low=0.37, sett=(0, 1.16, -0.03), top=(0, 1.19, 0.17), start=(0, 0.50, 0.22), air="sit", right=TWO(-1), left=TWO(1), guide=UPBOTH, off=0)
    o["j_pin"] = dict(low=0.46, dip=0.46, wide=0.085, stag=0.0, air="pin", sett=(-0.04, 1.17, 0.05), top=(-0.04, 1.21, 0.12), start=(-0.05, 0.54, 0.2))
    o["j_frog"] = dict(low=0.355, dip=0.34, air="frog", wide=0.21)
    o["j_star"] = dict(low=0.38, air="star", wide=0.20, guide=swing(20, 31, 43), off=6)
    o["j_heel"] = dict(low=0.385, air="heel", lean=-0.05, sett=(-0.075, 1.11, 0.12))
    o["j_onehand"] = dict(low=0.39, air="scissor", off=13, guide=BACK, sett=(-0.10, 1.10, 0.12), top=(-0.08, 1.18, 0.18))
    # ── going somewhere, or away from somebody
    o["j_left"] = dict(low=0.39, tilt=0.42, lean=0.12, air="outR", sett=(0.02, 1.08, 0.13), top=(0.06, 1.13, 0.19), guide=swing(20, 31, 43), off=8)
    o["j_right"] = dict(low=0.39, tilt=-0.42, lean=0.12, air="outL", sett=(-0.24, 1.05, 0.13), top=(-0.25, 1.11, 0.19), off=12)
    o["j_lean"] = dict(low=0.39, lean=-0.42, air="heel", land=0.08, sett=(-0.07, 1.04, 0.30), top=(-0.07, 1.09, 0.38), guide=swing(20, 31, 43), off=6)
    o["j_oneleg"] = dict(low=0.40, lean=0.44, air="one", land=0.05, sett=(-0.07, 1.11, 0.02), top=(-0.07, 1.16, 0.06), start=(-0.05, 0.62, 0.2), dip=0.55, off=9)
    o["j_apart"] = dict(L=9, R=21, N=32, E=44, low=0.37, lean=0.26, air="scissor", wide=0.19, stag=0.09, land=0.06, off=8)
    # stepped back and sat down on the air: both feet kicked out in front, leaning well away
    o["j_vsit"] = dict(L=9, R=21, N=32, E=44, low=0.36, lean=0.40, air="seat", wide=0.20, stag=0.08, land=0.08, off=10, guide=swing(21, 32, 44))
    # shown, pulled down under a hand, and up again
    o["j_double"] = dict(low=0.39, air="tuck", ball=[(0, (-0.07, 0.47, 0.22)), (4, (-0.10, 0.36, 0.21)), (8, (-0.07, 0.80, 0.24)), (11, (-0.07, 1.08, 0.18)), (14, (-0.04, 0.78, 0.27)), (17, (-0.07, 1.09, 0.15))],
        right=[(0, SIDE, HIP), (5, LOAD, HIP), (11, WAITER, (-0.5, -0.4, 0.75)), (14, BOTH, (-0.9, -0.4, 0.1)), (17, WAITER, (-0.45, -0.3, 0.85)), (20, PUSH, (-0.4, -0.3, 0.85))])
    # from the logo: all of him behind it, and he runs through the landing
    o["j_logo"] = dict(low=0.335, dip=0.30, lean=-0.18, air="kick", land=0.14, sett=(-0.09, 1.02, 0.20), top=(-0.07, 1.15, 0.28), start=(-0.10, 0.42, 0.2), wide=0.19, stag=0.10)
    return o


# (the core shot it stands in for, what the catalogue calls it)
NAMES = {
    "j_sling": ("j_side", "Slingshot"),
    "j_heave": ("j_high", "Two hands off the forehead"),
    "j_pin": ("j_high", "Straight as a pin"),
    "j_frog": ("j_tuck", "Frog legs"),
    "j_star": ("j_push", "Legs wide"),
    "j_heel": ("j_kick", "Heel up"),
    "j_onehand": ("j_kick", "One hand, the other behind him"),
    "j_left": ("j_fade", "Fades left"),
    "j_right": ("j_fade", "Fades right"),
    "j_lean": ("j_pull", "Leans in"),
    "j_oneleg": ("j_fade", "One-leg fade"),
    "j_apart": ("j_step", "Step back, legs split"),
    "j_vsit": ("j_step", "Sits down on the air"),
    "j_double": ("j_pull", "Double pump"),
    "j_logo": ("j_sweep", "From the logo"),
}


def make():
    was = rim.BALL, acts.BALL
    rim.BALL = acts.BALL = BALL
    try:
        return {k: settle(shot(down=LAND_OF.get(k), **v), True, 0.0) for k, v in {**make_raw(), **more()}.items()}
    finally:
        rim.BALL, acts.BALL = was


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    o = make()
    pack.write("nba-jumpers", {k: dict(o[k], like=a, name=b) for k, (a, b) in {**NAMES, **MORE}.items()})
