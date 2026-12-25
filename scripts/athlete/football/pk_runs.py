"""Pack nfl-runs: how a man runs, by who he is and what is round him: high knees, low pads, a glide, a rumble, two hands on it in traffic,
a look back, tired legs, on tiptoe by the sideline. One round of two steps each, left foot down at the start, and each covers the same
ground in the same time as the core stride it is like, so it mixes with the others and never skates. The ball arm is the game's: the
stage tucks it. What is drawn here is the rest of him, and the free arm (his left).
  python scripts/athlete/football/pk_runs.py      (Blender's own Python is enough; nothing here needs Blender)"""
import importlib.util, os, sys

HERE_R = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE_R, os.path.join(HERE_R, ".."), os.path.join(HERE_R, "../anim")]
import numpy as np
import astand
from bodymath import *

# (Wrists within human range, arms round one bent elbow: the kit basketball's second chat draws with.)
_s = importlib.util.spec_from_file_location("hands_kit", os.path.join(HERE_R, "../hoops2/kit.py"))
K = importlib.util.module_from_spec(_s)
_s.loader.exec_module(K)
arm, fist, at = K.arm, K.fist, K.at

BASE = dict(goJog=(22, 1.00), goRun=(18, 1.28), goSprint=(16, 1.52), goPound=(20, 1.16))
MOVES = {}


def run(id_, like, title, swing, stance, high, bounce, bow, wide, lift, heel, tuck, arms, free=None, both=None, ball=None, sway2=0.0, nod=None, look=None, **k):
    """free: his left arm, as keys round the loop (0…1); both: the same for each arm, half a round apart; ball: his right arm."""
    n, far = BASE[like]
    astand.SWING[id_] = swing

    def f():
        r = astand.gait(id_, n, far, stance, high, bounce, bow, wide, lift, heel, tuck, arms, **k)
        astand.STRIDE.pop(id_, None)
        m = K.Man(n)
        m.q, m.h, m.c = np.array(r["q"], float), np.array(r["h"], float), np.array(r["c"]).astype(int)
        m.up = np.zeros(n, bool)
        w = 2 * np.pi * np.arange(n) / n
        if sway2:
            # shoulders over one foot and then the other, hips the other way
            m.q[:, ID["spine"]] = mul(m.q[:, ID["spine"]], axis([0, 0, 1], sway2 * np.sin(w)))
            m.q[:, ID["chest"]] = mul(m.q[:, ID["chest"]], axis([0, 0, 1], sway2 * 0.8 * np.sin(w - 0.3)))
        if free or both or ball:
            g, c = m.chestwise()
            for s, ks in (("p", free or both), ("n", ball or both)):
                if not ks:
                    continue
                fl = K.flip if s == "p" else (lambda v: v)
                o = 0.5 if s == "n" and both and not ball else 0.0
                a = sorted([((t + o) % 1.0, *[fl(v) for v in p]) for t, p in ks], key=lambda y: y[0])
                m.arm(s, c + rot(g, K.ring([(y[0], y[1]) for y in a], n) - JP[ID["chest"]]), mul(g, K.spin([(y[0], y[2], y[3]) for y in a], n)), rot(g, K.ring([(y[0], y[4]) for y in a], n)))
        if look:
            e = K.ring([(t, p) for t, p in look], n)
            m.head([(i, tuple(e[i])) for i in range(n)], 0.92)
        return dict(q=same_side(norm(m.q)), h=m.h, c=m.c, v=(0.0, far * 30 / n), loop=True, like=like, name=title)

    MOVES[id_] = f


# his free arm (keys: 0 = left foot landing, so his left arm is back)
PUMP = lambda up, bk: [(0.0, bk), (0.5, up)]
CHIN = fist(-0.17, 0.90, 0.22, (0.15, 0.9, 0.35), (0.9, -0.1, 0.2), (-0.75, -0.75, -0.1))
POCKET = fist(-0.27, 0.60, -0.10, (0.1, -0.15, 0.98), (0.95, 0.1, 0.1), (-0.55, 0.25, -0.95))
WIDE = arm(-0.30, 0.68, 0.14, (-0.4, -0.05, 0.9), (0.35, -0.9, 0.2), (-0.7, -0.35, -0.7))
FEEL = arm(-0.20, 0.72, 0.31, (0.05, 0.45, 0.9), (0.1, -0.7, 0.7), (-0.8, -0.55, -0.1))
OVER = arm(-0.03, 0.655, 0.235, (0.75, 0.15, 0.6), (0.15, -0.15, -0.98), (-0.9, -0.35, -0.1))
HANG = arm(-0.27, 0.56, 0.05, (0.0, -0.75, 0.65), (0.95, 0.0, 0.1), (-0.7, 0.1, -0.75))
TUCKED = [(0.0, arm(-0.175, 0.665, 0.19, (0.35, 0.5, 0.8), (0.75, 0.1, -0.65), (-0.8, -0.45, -0.55))), (0.5, arm(-0.175, 0.68, 0.195, (0.35, 0.5, 0.8), (0.75, 0.1, -0.65), (-0.8, -0.45, -0.55)))]
# (Bent right over, it rides higher: his knee comes up to it.)
HIGHER = [(t, at(a, -0.015, 0.125, 0.055)) for t, a in TUCKED]
SIDE_ = arm(-0.275, 0.605, 0.055, (0.5, -0.5, 0.7), (0.75, 0.25, -0.6), (-1.0, 0.0, -0.4))
SKY = arm(-0.23, 1.10, 0.06, (0.0, 0.99, 0.1), (0.4, 0, 0.9), (-0.85, -0.3, 0))

# ── a back's run ────────────────────────────────────────────────────────────
run("rnHigh", "goRun", "High knees", (1.75, 2.35, 0.13), 0.34, 0.492, 0.044, 0.20, 0.095, 0.24, 0.20, 1.1, 1.0, coil=0.50, tip=0.06, back=0.02, split=0.16, free=PUMP(at(CHIN, 0, 0.03), POCKET))
run("rnLow", "goRun", "Pads down", (0.95, 1.85, 0.06), 0.38, 0.437, 0.022, 0.74, 0.13, 0.11, 0.20, 1.0, 0.8, coil=0.40, tip=0.06, back=0.20, split=0.15, eye=0.55, ball=HIGHER, free=PUMP(at(CHIN, -0.02, -0.01, 0.03), at(POCKET, -0.05, 0.12, -0.04)))
run("rnGlide", "goRun", "Long easy glide", (1.15, 1.75, 0.07), 0.33, 0.505, 0.022, 0.16, 0.075, 0.13, 0.20, 1.0, 0.75, coil=0.38, tip=0.03, back=0.0, split=0.20, free=PUMP(at(HANG, 0.05, 0.14, 0.16), at(HANG, 0, 0.02, -0.10)))
run("rnChop", "goRun", "Quick choppy steps", (0.95, 1.7, 0.055), 0.44, 0.435, 0.018, 0.46, 0.16, 0.10, 0.12, 0.8, 0.5, coil=0.24, tip=0.04, back=0.14, split=0.10, free=[(0.0, WIDE), (0.5, at(WIDE, 0.03, 0.06, 0.06))])
run("rnSway", "goRun", "Shoulders swaying, ready to cut", (1.25, 1.95, 0.08), 0.38, 0.465, 0.030, 0.30, 0.135, 0.16, 0.18, 1.0, 0.6, coil=0.62, sway=0.045, tip=0.12, back=0.05, split=0.14, sway2=0.20, free=[(0.0, at(WIDE, 0.0, -0.03)), (0.5, at(WIDE, 0.05, 0.10, 0.08))])
run("rnCover", "goRun", "Both arms on it in traffic", (0.98, 1.85, 0.06), 0.39, 0.450, 0.022, 0.60, 0.13, 0.13, 0.18, 1.0, 0.5, coil=0.26, tip=0.05, back=0.24, split=0.13, eye=0.6, ball=HIGHER, free=[(0.0, at(OVER, -0.01, 0.07, 0.03)), (0.5, at(OVER, -0.01, 0.082, 0.04))])
run("rnLook", "goRun", "Looks back over his shoulder", (1.22, 1.95, 0.08), 0.35, 0.478, 0.032, 0.30, 0.095, 0.15, 0.22, 1.1, 0.9, coil=0.52, tip=0.06, back=0.04, split=0.16, free=[(0.0, at(WIDE, 0.0, 0.0, -0.16)), (0.5, at(WIDE, 0.02, 0.05, -0.02))], look=[(0.0, (3.2, 1.0, -0.6)), (0.5, (3.0, 1.0, 0.0))])
run("rnBounce", "goRun", "Springs off every step", (1.45, 2.1, 0.10), 0.29, 0.500, 0.062, 0.28, 0.10, 0.20, 0.22, 1.15, 0.95, coil=0.55, tip=0.05, back=0.05, split=0.18, sway2=0.10, free=[(0.0, at(WIDE, -0.03, 0.05, -0.03)), (0.5, at(WIDE, -0.02, 0.20, 0.02))])
# ── wide open ───────────────────────────────────────────────────────────────
run("spHigh", "goSprint", "Flat out, knees to his chest", (1.80, 2.45, 0.13), 0.28, 0.486, 0.040, 0.34, 0.09, 0.27, 0.27, 1.25, 1.0, coil=0.62, tip=0.05, back=0.02, split=0.21, both=PUMP(at(CHIN, 0, 0.05), at(POCKET, -0.05, 0.08, -0.05)))
run("spLean", "goSprint", "Leaning into it, all stretch", (1.42, 2.1, 0.09), 0.29, 0.438, 0.026, 0.88, 0.09, 0.18, 0.30, 1.25, 0.9, coil=0.60, tip=0.05, back=0.10, split=0.23, eye=0.75, free=PUMP(at(CHIN, 0, -0.03, 0.04), at(POCKET, 0, 0.03, -0.04)))
run("spBack", "goSprint", "Chest out, head back", (1.50, 2.15, 0.11), 0.28, 0.498, 0.034, 0.12, 0.09, 0.22, 0.30, 1.25, 0.95, coil=0.56, tip=0.05, back=-0.10, split=0.21, eye=1.6, free=PUMP(at(CHIN, -0.02, 0.0, -0.02), POCKET))
run("spLook", "goSprint", "Away with it, checking behind", (1.45, 2.1, 0.10), 0.28, 0.476, 0.034, 0.40, 0.09, 0.20, 0.28, 1.2, 0.85, coil=0.52, tip=0.06, back=0.02, split=0.20, free=[(0.0, WIDE), (0.5, at(WIDE, 0.04, 0.08, 0.05))], look=[(0.0, (3.2, 1.1, -1.2)), (0.5, (3.2, 1.1, -0.7))])
run("spCoast", "goSprint", "Home free, arm up", (1.35, 2.0, 0.09), 0.28, 0.494, 0.036, 0.20, 0.09, 0.19, 0.26, 1.2, 0.8, coil=0.40, tip=0.06, back=-0.04, split=0.19, eye=1.2, free=[(0.0, SKY), (0.5, at(SKY, -0.03, 0.02))])
# ── big men ─────────────────────────────────────────────────────────────────
run("pdRumble", "goPound", "Rumbles from side to side", (1.05, 1.55, 0.06), 0.43, 0.452, 0.034, 0.30, 0.175, 0.12, 0.14, 0.9, 0.7, coil=0.46, sway=0.07, tip=0.20, back=0.08, out=0.24, split=0.11, sway2=0.10, free=[(0.0, at(WIDE, 0.0, -0.05, -0.08)), (0.5, at(WIDE, 0.03, 0.10, 0.08))])
run("pdHigh", "goPound", "Big man, big knees", (1.55, 2.0, 0.10), 0.40, 0.478, 0.044, 0.06, 0.17, 0.20, 0.16, 1.0, 1.0, coil=0.44, sway=0.06, tip=0.20, back=-0.04, out=0.2, split=0.13, sway2=0.10, free=PUMP(at(WIDE, -0.02, 0.22, 0.02), at(WIDE, 0.0, 0.0, -0.10)))
run("pdLow", "goPound", "Lowers the boom", (0.88, 1.6, 0.05), 0.45, 0.420, 0.022, 0.80, 0.17, 0.10, 0.14, 0.9, 0.7, coil=0.32, sway=0.03, tip=0.09, back=0.24, out=0.2, split=0.11, eye=0.5, ball=HIGHER, free=[(0.0, at(POCKET, -0.05, 0.16, 0.0)), (0.5, fist(-0.14, 0.78, 0.26, (0.3, 0.75, 0.6), (0.8, -0.1, -0.5), (-0.85, -0.5, 0)))])
run("pdTwo", "goPound", "Wraps it up with both arms", (1.05, 1.6, 0.06), 0.43, 0.462, 0.030, 0.22, 0.18, 0.12, 0.14, 0.9, 0.5, coil=0.22, sway=0.07, tip=0.22, back=0.10, out=0.24, split=0.11, eye=0.9, ball=TUCKED, sway2=0.08, free=[(0.0, at(OVER, -0.02, 0.07, 0.0)), (0.5, at(OVER, -0.02, 0.085, 0.012))])
run("pdTired", "goPound", "Out of gas, a hand on his side", (0.80, 1.35, 0.04), 0.48, 0.468, 0.018, 0.40, 0.15, 0.06, 0.10, 0.7, 0.4, coil=0.40, sway=0.055, tip=0.15, back=0.28, out=0.18, split=0.07, eye=0.45, free=[(0.0, SIDE_), (0.5, at(SIDE_, -0.01, 0.012, 0.0))])
# ── not at full speed ───────────────────────────────────────────────────────
run("jgPatient", "goJog", "Patient, a hand on his blocker", (0.90, 1.6, 0.05), 0.46, 0.440, 0.018, 0.40, 0.135, 0.08, 0.12, 0.8, 0.5, coil=0.24, sway=0.02, tip=0.05, back=0.12, split=0.08, free=[(0.0, FEEL), (0.5, at(FEEL, -0.01, 0.03, 0.02))], look=[(0.0, (1.4, 0.9, 4)), (0.5, (-1.4, 0.9, 4))])
run("jgTired", "goJog", "Heavy legs, head back for air", (0.78, 1.35, 0.035), 0.47, 0.490, 0.014, 0.08, 0.11, 0.05, 0.10, 0.7, 0.4, coil=0.36, sway=0.040, tip=0.12, back=-0.08, split=0.07, eye=1.7, free=[(0.0, at(HANG, 0, 0.0, -0.05)), (0.5, at(HANG, 0.02, 0.06, 0.10))])
run("jgTiptoe", "goJog", "On tiptoe down the sideline", (0.95, 1.6, 0.06), 0.40, 0.515, 0.020, 0.10, 0.045, 0.09, 0.12, 0.6, 0.5, coil=0.20, sway=0.012, tip=0.03, back=0.0, split=0.08, land=0.55, out=0.0, free=[(0.0, at(WIDE, -0.01, 0.10, 0.0)), (0.5, at(WIDE, -0.01, 0.16, 0.03))], look=[(0.0, (0.5, 0.3, 2.5))])
run("jgStrut", "goJog", "Struts it in", (1.25, 1.8, 0.08), 0.44, 0.500, 0.028, 0.02, 0.10, 0.15, 0.13, 0.8, 0.6, coil=0.60, sway=0.03, tip=0.10, back=-0.08, split=0.10, sway2=0.08, eye=1.1, free=[(0.0, at(HANG, 0, 0.03, -0.12)), (0.5, at(HANG, 0.04, 0.22, 0.17))])


if __name__ == "__main__":
    import pack

    out = {}
    for k, f in MOVES.items():
        out[k] = f()
    pack.write("nfl-runs", out)
