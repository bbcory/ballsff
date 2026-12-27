"""More of the arcade's jump shots (pack nba-jumpers; written with the others by arcade_jumpers.py)."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade_moves import AIR, DOWN, HIP, READY, shot, swing
from rim import BOTH, BOTHUP, LOAD, OUTR, PUSH, SIDE, WAITER

AIR.update({
    "knock": ((0.05, 0.20, -0.24, 1.2), (0.05, 0.20, -0.24, 1.2)),
    "cross": ((0.055, 0.14, 0.16, 0.7), (0.055, 0.08, -0.18, 1.1)),
    "stride": ((0.10, 0.14, 0.34, 0.1), (0.10, 0.20, -0.32, 1.3)),
    "high": ((0.17, 0.30, 0.16, 0.6), (0.17, 0.30, 0.16, 0.6)),
    "flare": ((0.36, 0.26, -0.10, 0.9), (0.10, 0.08, -0.05, 1.1)),
    "flareL": ((0.10, 0.08, -0.05, 1.1), (0.36, 0.26, -0.10, 0.9)),
    "jab": ((0.105, 0.20, 0.32, 0.0), (0.12, 0.24, -0.24, 1.15)),
    "back": ((0.12, 0.34, -0.36, 1.3), (0.12, 0.34, -0.36, 1.3)),
    "hang": ((0.09, 0.03, -0.06, 1.2), (0.16, 0.24, 0.10, 0.7)),
})
# the empty arm: a fist by his hip; up like a wing; out in front, pointing at it
FIST = lambda R, N, E: [(0, (-0.24, 0.80, 0.22), (-0.1, 0.5, 0.85), (0.5, -0.6, 0.6)), (R, (-0.27, 0.62, 0.10), (0.0, -0.2, 0.98), (0.9, -0.2, 0.2)), (N - 2, (-0.27, 0.62, 0.10), (0.0, -0.2, 0.98), (0.9, -0.2, 0.2)), (N + 3, *DOWN), (E, *READY[:3])]
WING = lambda R, N, E: [(0, (-0.26, 0.92, 0.20), (-0.2, 0.8, 0.5), (0.3, -0.5, 0.8)), (R, (-0.29, 0.96, 0.13), (-0.2, 0.92, 0.3), (0.0, -0.25, 0.96)), (N - 2, (-0.29, 0.92, 0.13), (-0.3, 0.88, 0.3), (0.0, -0.25, 0.96)), (N + 3, *DOWN), (E, *READY[:3])]
POINT = lambda R, N, E: [(0, (-0.18, 0.96, 0.28), (0.0, 0.6, 0.8), (0.6, -0.6, 0.5)), (R, (-0.12, 0.94, 0.34), (0.05, 0.5, 0.86), (0.3, -0.8, 0.5)), (N - 3, (-0.14, 0.90, 0.34), (0.05, 0.4, 0.9), (0.3, -0.8, 0.5)), (N + 3, *DOWN), (E, *READY[:3])]
# (the palm that made the room, left out there between them)
STOP = lambda R, N, E: [(0, (-0.19, 0.86, 0.36), (0.0, 0.75, 0.65), (0.25, -0.5, 0.83)), (R, (-0.20, 0.78, 0.41), (-0.05, 0.72, 0.68), (0.1, -0.55, 0.83)), (N - 3, (-0.22, 0.74, 0.36), (-0.05, 0.6, 0.8), (0.1, -0.7, 0.7)), (N + 3, *DOWN), (E, *READY[:3])]
G = (20, 31, 43)
LATE = dict(L=8, R=24, N=34, E=46)
G2 = (24, 34, 46)


def more():
    o = {}
    # ── a man's own form
    # out in front of his chest, flicked, quick
    o["j_flick"] = dict(low=0.42, dip=0.52, start=(-0.06, 0.58, 0.24), sett=(-0.09, 0.94, 0.26), top=(-0.07, 1.08, 0.32), air="pinned", wide=0.13, off=8, guide=POINT(*G))
    # from behind his head
    o["j_behind"] = dict(low=0.38, sett=(-0.05, 1.14, -0.10), top=(-0.05, 1.21, 0.08), air="back", lean=-0.05, off=9, guide=WING(*G))
    # down in the cellar first, and slow
    o["j_cellar"] = dict(low=0.325, dip=0.29, start=(-0.08, 0.42, 0.24), air="hang", wide=0.215, stag=0.07, off=5)
    # ankles crossed on the way up
    o["j_ankles"] = dict(low=0.40, air="cross", wide=0.14, sett=(-0.10, 1.10, 0.12), top=(-0.08, 1.18, 0.18), off=8, guide=FIST(*G))
    # knees right up
    o["j_knees"] = dict(low=0.36, air="high", wide=0.17, lean=-0.10, off=6, guide=POINT(*G))
    # shoulders square to the side, off his far hip
    o["j_archer"] = dict(low=0.39, side=0.5, tilt=-0.06, sett=(-0.20, 1.04, 0.10), top=(-0.16, 1.14, 0.22), start=(-0.18, 0.50, 0.12), stag=0.12, air="stride", off=17, guide=POINT(*G))
    # ── his feet doing something
    o["j_split"] = dict(low=0.37, air="stride", lean=0.08, off=8, guide=WING(*G))
    o["j_flare"] = dict(low=0.385, air="flare", tilt=0.10, off=9, guide=FIST(*G))
    o["j_twist"] = dict(low=0.385, air="flareL", side=-0.25, turn=[(0, 0.5), (8, 0.35), (20, 0), (43, 0)], own=True, off=9, guide=swing(*G))
    # ── away from him, or into him
    o["j_fadeup"] = dict(low=0.38, lean=0.56, air="high", land=0.09, sett=(-0.06, 1.10, 0.0), top=(-0.06, 1.17, 0.06), off=8, guide=WING(*G))
    o["j_onelegl"] = dict(low=0.40, lean=0.30, tilt=0.30, air="flare", land=0.05, sett=(-0.03, 1.10, 0.06), top=(0.0, 1.15, 0.11), start=(-0.05, 0.60, 0.2), dip=0.54, off=9, guide=FIST(*G))
    o["j_onelegr"] = dict(low=0.40, lean=0.26, tilt=-0.34, air="flareL", land=0.05, sett=(-0.18, 1.06, 0.06), top=(-0.18, 1.12, 0.12), start=(-0.08, 0.60, 0.2), dip=0.54, off=11, guide=WING(*G))
    o["j_into"] = dict(low=0.37, lean=-0.55, air="back", land=0.12, sett=(-0.08, 1.00, 0.32), top=(-0.07, 1.04, 0.42), off=9, guide=FIST(*G))
    o["j_away"] = dict(L=9, R=21, N=32, E=44, low=0.365, lean=0.40, air="hang", wide=0.21, stag=0.10, land=0.10, off=7, guide=swing(21, 32, 44))
    # one hard hop back off his front foot: that leg kicked out straight at the man, a palm held out to him, the shot over both
    o["j_room"] = dict(L=9, R=21, N=32, E=44, low=0.345, dip=0.33, lean=0.34, air="jab", wide=0.19, stag=0.13, land=0.09, off=12, guide=STOP(21, 32, 44), sett=(-0.09, 1.10, 0.06), top=(-0.08, 1.17, 0.12))
    o["j_sidestep"] = dict(L=9, R=21, N=32, E=44, low=0.37, tilt=0.26, lean=0.05, air="flareL", wide=0.22, stag=0.02, off=9, guide=POINT(21, 32, 44), sett=(-0.02, 1.08, 0.13), top=(0.0, 1.15, 0.18))
    o["j_spinaway"] = dict(L=10, R=22, N=33, E=45, low=0.385, lean=0.22, air="flare", turn=[(0, 2.5), (3, 2.2), (8, 0.6), (12, 0), (45, 0)], own=True, off=15, sett=(-0.07, 1.12, 0.06), top=(-0.06, 1.18, 0.12),
        ball=[(0, (-0.05, 0.60, 0.24)), (4, (-0.06, 0.58, 0.26)), (8, (-0.06, 0.70, 0.27)), (11, (-0.06, 0.92, 0.24)), (16, (-0.07, 1.12, 0.06)), (20, (-0.06, 1.15, 0.10))],
        right=[(0, BOTH, HIP), (8, BOTH, HIP), (12, ((-0.25, -0.8, -0.55), (0.05, 0.95, 0.1)), (-0.6, -0.7, 0.3)), (16, WAITER, (-0.45, -0.3, 0.85)), (22, PUSH, (-0.4, -0.3, 0.85))], guide=WING(22, 33, 45))
    # ── on his own time
    # hangs until the man has gone by, and lets it go on the way down
    o["j_hang"] = dict(**LATE, low=0.37, air="high", sett=(-0.08, 1.12, 0.10), top=(-0.07, 1.17, 0.18), off=8, guide=WING(*G2))
    # up, under the arm, and out the other side
    o["j_under"] = dict(**LATE, low=0.38, air="stride", tilt=-0.22, lean=-0.14, off=14, guide=FIST(*G2),
        ball=[(0, (-0.07, 0.47, 0.22)), (4, (-0.10, 0.36, 0.21)), (8, (-0.06, 0.78, 0.26)), (12, (-0.04, 0.90, 0.28)), (16, (-0.20, 0.86, 0.26)), (20, (-0.24, 1.06, 0.18))], sett=(-0.24, 1.0, 0.18), top=(-0.22, 1.12, 0.22),
        right=[(0, SIDE, HIP), (5, LOAD, HIP), (12, BOTH, (-0.9, -0.4, 0.1)), (20, WAITER, (-0.5, -0.5, 0.7)), (24, PUSH, (-0.4, -0.3, 0.85))])
    # no dip: from where he caught it
    o["j_snap"] = dict(low=0.45, start=(-0.05, 0.86, 0.24), dip=0.84, sett=(-0.07, 1.08, 0.18), top=(-0.06, 1.15, 0.22), air="pinned", wide=0.13, stag=0.09, off=5, guide=FIST(*G))
    # everything thrown at it from the far end
    o["j_heave2"] = dict(low=0.35, dip=0.40, lean=-0.34, land=0.16, air="stride", start=(-0.16, 0.50, 0.12), sett=(-0.24, 1.00, 0.0), top=(-0.10, 1.12, 0.30), side=0.2, off=13, guide=swing(*G))
    # hand left up there all the way down, and after
    o["j_pose"] = dict(low=0.385, air="hang", late=3, sett=(-0.06, 1.13, 0.10), top=(-0.05, 1.20, 0.16), off=7, guide=FIST(*G))
    # a small man's, thrown up nearly straight
    o["j_rainbow"] = dict(low=0.36, dip=0.34, lean=0.14, sett=(-0.07, 1.10, 0.08), top=(-0.06, 1.22, 0.06), air="cross", tilt=0.08, off=6, guide=WING(*G))
    return o


AIR["pinned"] = ((0.07, 0.07, 0.03, 0.9), (0.07, 0.07, -0.07, 1.1))

# (the core shot it stands in for, what the catalogue calls it)
MORE = {
    "j_flick": ("j_push", "Flicked from his chest"),
    "j_behind": ("j_high", "From behind his head"),
    "j_cellar": ("j_pure", "Slow and deep"),
    "j_ankles": ("j_pure", "One foot behind the other"),
    "j_knees": ("j_tuck", "Knees up"),
    "j_archer": ("j_side", "The archer"),
    "j_split": ("j_sweep", "Long stride"),
    "j_flare": ("j_kick", "Leg out to the side"),
    "j_twist": ("j_side", "Twists square"),
    "j_fadeup": ("j_fade", "Fade, knees up"),
    "j_onelegl": ("j_fade", "One leg, going left"),
    "j_onelegr": ("j_fade", "One leg, going right"),
    "j_into": ("j_pull", "Into his chest"),
    "j_away": ("j_step", "Long step back"),
    "j_room": ("j_step", "Step back, the front leg kicked out at him"),
    "j_sidestep": ("j_step", "Side step"),
    "j_spinaway": ("j_turn", "Turns the other way"),
    "j_hang": ("j_pull", "Hangs and waits"),
    "j_under": ("j_pull", "Under his arm"),
    "j_snap": ("j_catch", "Straight off the catch"),
    "j_heave2": ("j_sweep", "From a long way out"),
    "j_pose": ("j_pure", "Holds the pose"),
    "j_rainbow": ("j_high", "Rainbow"),
}
