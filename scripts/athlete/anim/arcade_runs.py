"""How different men run (docs/arcade-moves-catalog.md, pack nba-runs). The core's strides (arcade.py) with another body in them: as
long and as quick as the core's, to the frame, so arcade-walk.ts mixes them the same way and his feet stay where they land.
(At a sprint each of them is the core's.) Then the ways a man runs for a reason (WHY), sprint and all, and what he does with his arms over a
run when it went in (OVER: waist up, his legs are the stride's). Arms: never straight up, nor straight back behind him."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade import stride
from arcade_moves import FL, READY, act, free, out

#            T     v     duty  front rear                    (the core's own; the rest is the man)
BASE = {
    "walk": (0.92, 0.80, 0.53, 0.23, 0.25),
    "jog": (0.70, 1.45, 0.48, 0.20, 0.27),
    "run": (0.60, 2.3, 0.42, 0.21, 0.33),
    "sprint": (0.54, 3.2, 0.36, 0.25, 0.40),
}
#        kick  knee  hip    bob    lean  twist fwd                    back                    + wide, roll
MEN = {
    # wide and heavy, rocking from foot to foot, arms like a bear's
    "big": {
        "walk": (0.07, 0.05, 0.485, 0.018, 0.26, 0.30, (-0.19, 0.66, 0.26), (-0.33, 0.55, 0.0), 0.150, 0.16),
        "jog": (0.11, 0.09, 0.455, 0.034, 0.44, 0.44, (-0.21, 0.72, 0.25), (-0.34, 0.56, -0.10), 0.135, 0.13),
        "run": (0.18, 0.14, 0.450, 0.040, 0.60, 0.54, (-0.17, 0.80, 0.25), (-0.35, 0.58, -0.16), 0.130, 0.11),
    },
    # tall and easy, heels up behind him, hands low: it costs him nothing
    "glide": {
        "walk": (0.15, 0.13, 0.530, 0.006, -0.06, 0.10, (-0.16, 0.76, 0.20), (-0.20, 0.52, -0.06), 0.070, 0.02),
        "jog": (0.29, 0.14, 0.510, 0.014, 0.08, 0.18, (-0.18, 0.62, 0.24), (-0.23, 0.52, -0.06), 0.075, 0.03),
        "run": (0.36, 0.20, 0.495, 0.018, 0.30, 0.30, (-0.16, 0.72, 0.24), (-0.26, 0.57, -0.17), 0.080, 0.03),
    },
    # knees up to his chest, fists by his chin
    "pump": {
        "jog": (0.17, 0.22, 0.495, 0.040, 0.12, 0.42, (-0.13, 0.94, 0.21), (-0.27, 0.64, -0.13), 0.100, 0.05),
        "run": (0.24, 0.24, 0.485, 0.044, 0.24, 0.48, (-0.14, 0.90, 0.23), (-0.28, 0.62, -0.15), 0.100, 0.05),
    },
    # all shoulders, arms swinging loose and wide of him
    "loose": {
        "walk": (0.10, 0.08, 0.500, 0.022, 0.02, 0.66, (-0.30, 0.56, 0.30), (-0.38, 0.54, -0.14), 0.100, 0.15),
        "jog": (0.19, 0.12, 0.480, 0.030, 0.22, 0.60, (-0.27, 0.60, 0.27), (-0.35, 0.54, -0.12), 0.100, 0.11),
        "run": (0.29, 0.18, 0.470, 0.034, 0.40, 0.66, (-0.24, 0.68, 0.28), (-0.36, 0.56, -0.18), 0.100, 0.09),
    },
    # down low, chest out over his toes, like something hunting
    "prowl": {
        "jog": (0.13, 0.10, 0.425, 0.016, 0.72, 0.30, (-0.22, 0.62, 0.30), (-0.30, 0.50, -0.06), 0.125, 0.06),
        "run": (0.23, 0.16, 0.420, 0.020, 0.90, 0.40, (-0.19, 0.70, 0.30), (-0.32, 0.52, -0.12), 0.115, 0.05),
    },
    # nothing left: folded, arms hanging, feet hardly off the floor
    "tired": {
        "walk": (0.06, 0.05, 0.455, 0.020, 0.86, 0.14, (-0.23, 0.58, 0.27), (-0.24, 0.56, 0.19), 0.120, 0.10),
        "jog": (0.10, 0.06, 0.455, 0.032, 0.64, 0.30, (-0.22, 0.48, 0.26), (-0.27, 0.46, 0.02), 0.120, 0.11),
    },
}
SAYS = {"big": "Big man's", "glide": "Glider's", "pump": "High-knee", "loose": "Loose-armed", "prowl": "Low", "tired": "Tired"}


# ── for a reason ────────────────────────────────────────────────────────────
#          kick  knee  hip    bob    lean  twist fwd                   back
FAST = {
    "jog": (0.23, 0.17, 0.468, 0.030, 0.36, 0.28, (-0.13, 0.86, 0.22), (-0.25, 0.64, -0.10)),
    "run": (0.28, 0.20, 0.475, 0.030, 0.46, 0.44, (-0.13, 0.88, 0.22), (-0.28, 0.62, -0.18)),
    "sprint": (0.36, 0.28, 0.465, 0.034, 0.64, 0.48, (-0.12, 0.90, 0.22), (-0.28, 0.58, -0.18)),
}
# one arm up, the ball here: it bobs with the stride, elbow never quite straight
UP = [(0.0, (-0.235, 1.060, 0.115), (0.05, 0.97, 0.2), (0.35, -0.2, 0.9), (-0.9, -0.3, 0.1)), (0.5, (-0.245, 1.090, 0.095), (-0.05, 0.98, 0.15), (0.35, -0.2, 0.9), (-0.9, -0.3, 0.1))]
over = lambda x: (x * 4.6, 1.15, 1.6)
# (To his left; arcade-walk.ts turns them over for the other side.)
WHY = {
    "back": ("Getting back, an eye on it over his shoulder", dict(open=0.52, eye=over(1))),
    "lane": ("Up the sideline, a hand up for it", dict(open=0.34, eye=over(1), left=UP)),
}

# ── over a run ──────────────────────────────────────────────────────────────
f_ = lambda x, y, z, f=(0, 0.95, 0.3), p=(0.95, 0, 0), e=(-0.85, -0.45, 0): ((x, y, z), f, p, e)
FWD, BACK = ((-0.14, 0.86, 0.22), (0.25, 0.88, 0.4), (0.9, -0.2, 0.1), (-0.75, -0.75, -0.2)), ((-0.28, 0.60, -0.12), (0.1, -0.5, 0.85), (0.95, 0.1, 0.1), (-0.55, 0.35, -0.95))
# (the arm he isn't using keeps running)
RUN = lambda n, a=0: [(i, (FWD, BACK)[(i // 8 + a) % 2]) for i in range(0, n, 8)]
COCK, PUNCH = f_(-0.24, 0.70, 0.17, (0.1, 0.5, 0.85), e=(-0.6, -0.4, -0.8)), f_(-0.20, 1.10, 0.13)
TAP, OPEN = ((-0.03, 0.735, 0.175), (0.9, 0.3, 0.1), (0.1, -0.1, -0.98), (-0.85, -0.35, 0.2)), ((-0.16, 0.80, 0.30), (0.6, 0.6, 0.5), (0.3, -0.2, -0.9), (-0.85, -0.45, 0.1))
SKY = ((-0.21, 1.11, 0.12), (-0.05, 0.98, 0.15), (0.3, -0.1, 0.95), (-0.9, -0.3, 0))
OUTY = ((-0.38, 0.80, 0.12), (-0.8, 0.35, 0.45), (0.1, 0.9, -0.3), (-0.4, -0.85, -0.3))
EAR = ((-0.155, 0.985, 0.045), (0.1, 0.95, 0.15), (0.5, -0.1, 0.85), (-0.95, -0.2, -0.1))
OVER = {
    "er_fist": ("e_fist", "On the run: fist, twice", 30, [(0, 0.04, 0, 0), (5, 0.24, -0.22, 0), (10, -0.18, 0.26, 0), (16, 0.22, -0.20, 0), (21, -0.18, 0.26, 0), (29, 0.04, 0, 0)], [(0, READY), (5, COCK), (10, PUNCH), (16, COCK), (21, PUNCH), (29, READY)], [(0, READY), (5, PUNCH), (10, COCK), (16, PUNCH), (21, COCK), (29, READY)]),
    "er_point": ("e_point", "On the run: one finger up", 30, [(0, 0.04, 0, 0), (9, -0.12, 0.08, 0), (21, -0.12, 0.08, 0), (29, 0.04, 0, 0)], [(0, READY), (9, SKY), (15, ((-0.215, 1.09, 0.14), *SKY[1:])), (21, SKY), (29, READY)], RUN(30, 1)),
    "er_tap": ("e_chest", "On the run: taps his chest", 30, [(0, 0.04, 0, 0), (6, -0.04, 0.10, 0), (22, -0.04, 0.10, 0), (29, 0.04, 0, 0)], [(0, READY), (6, TAP), (10, OPEN), (14, TAP), (18, OPEN), (22, TAP), (29, READY)], [(0, READY), (7, OUTY), (14, ((-0.39, 0.85, 0.10), *OUTY[1:])), (22, OUTY), (29, READY)]),
    "er_arms": ("e_pump", "On the run: arms out, palms up", 28, [(0, 0.04, 0, 0), (8, -0.14, 0, 0), (19, -0.14, 0, 0), (27, 0.04, 0, 0)], [(0, READY), (8, OUTY), (13, ((-0.38, 0.86, 0.12), *OUTY[1:])), (19, OUTY), (27, READY)], [(0, READY), (8, OUTY), (13, ((-0.38, 0.86, 0.12), *OUTY[1:])), (19, OUTY), (27, READY)]),
    "er_ear": ("e_quiet", "On the run: a hand to his ear", 30, [(0, 0.04, 0, 0), (8, 0.0, -0.22, 0.10), (21, 0.0, -0.22, 0.10), (29, 0.04, 0, 0)], [(0, READY), (8, EAR), (21, EAR), (29, READY)], RUN(30)),
}


def make():
    o = {}
    for man, ways in MEN.items():
        for way, (kick, knee, hip, bob, lean, twist, fwd, back, wide, roll) in ways.items():
            m = stride(*BASE[way], kick, knee, hip, bob, lean, twist, fwd, back, wide=wide, roll=roll)
            o[f"r_{man}_{way}"] = dict(m, like=f"a_{way}", name=f"{SAYS[man]} {way}", tags=[man])
    for man, (says, kw) in WHY.items():
        for way, own in FAST.items():
            m = stride(*BASE[way], *own, **kw)
            o[f"r_{man}_{way}"] = dict(m, like=f"a_{way}", name=f"{says} ({way})", tags=[man])
    for k, (like, says, n, chest, right, left) in OVER.items():
        # (his own legs only show if he pulls up in the middle of it: he is jogging on the spot)
        beat = lambda a: [(0, 0.12, FL, 0, 0)] + [k for i in range(a, n - 7, 16) for k in ((i, 0.12, FL, 0, 0), (i + 4, 0.12, 0.17, -0.05, 0.6), (i + 8, 0.12, FL, 0, 0))][1 if a == 0 else 0 :]
        m = act(n, [(i, 0.012 * (-1) ** (i // 8), 0.475 + 0.03 * (i // 4 % 2), -0.02, 0.26, 0.12 * (-1) ** (i // 8), 0) for i in range(0, n, 4)], [(0, 0.12, 0, 0)], chest, right=beat(0), left=beat(8))
        free(m, "n", right)
        free(m, "p", left)
        o[k] = dict(out(m, None, [(0, (0, 1.0, 4))]), like=like, name=says, tags=["over"])
    return o


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    pack.write("nba-runs", make())
