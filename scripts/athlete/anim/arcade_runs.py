"""How different men run (docs/arcade-moves-catalog.md, pack nba-runs). The core's strides (arcade.py) with another body in them: as
long and as quick as the core's, to the frame, so arcade-walk.ts mixes them the same way and his feet stay where they land.
(Nobody is at a sprint for long on this floor: that one stays the core's.) Arms: never straight up, nor straight back behind him."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade import stride

#            T     v     duty  front rear                    (the core's own; the rest is the man)
BASE = {
    "walk": (0.92, 0.80, 0.53, 0.23, 0.25),
    "jog": (0.70, 1.45, 0.48, 0.20, 0.27),
    "run": (0.60, 2.3, 0.42, 0.21, 0.33),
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


def make():
    o = {}
    for man, ways in MEN.items():
        for way, (kick, knee, hip, bob, lean, twist, fwd, back, wide, roll) in ways.items():
            m = stride(*BASE[way], kick, knee, hip, bob, lean, twist, fwd, back, wide=wide, roll=roll)
            o[f"r_{man}_{way}"] = dict(m, like=f"a_{way}", name=f"{SAYS[man]} {way}", tags=[man])
    return o


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    pack.write("nba-runs", make())
