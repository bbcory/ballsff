"""Big men with their backs to the basket: he backs his man down, the other leans on him and gives, and a jump hook (the sweeping one is the core's j_hook). Written into pack nba-post.
Both men face away from the basket, the defender behind him: about 0.34 heights apart, back against chest. The ball is in his right hand, his left
shoulder in the man (the app mirrors it). Big shapes: from the game's camera two men on top of each other are one lump unless a hip, an elbow
and the ball stick out of it.
  python scripts/athlete/anim/arcade_post.py      (needs numpy: Blender's own python has it)"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade_dribble import *  # (finds the drawing kit)
import arcade
from arcade import Arc, dribble
from arcade_handle import pound
from arcade_moves import AIR, HIP, shot
from arcade import BALL
from arcade_dunks import held as settle
import acts, rim
from rim import BOTH, OUTR, PUSH, WAITER

V = 0.36  # heights a second, backwards: two and a third feet
T = 20    # one push, two short steps, one bounce

# his left arm (said as a right one, the kit turns it over): elbow out behind him, the forearm along the man's hip
FEEL = ((-0.265, 0.60, -0.115), (0.05, -0.80, -0.35), (0.2, 0.2, -0.95), (-0.95, 0.05, -0.25))
FEEL2 = ((-0.285, 0.635, -0.14), (0.0, -0.72, -0.45), (0.2, 0.2, -0.95), (-0.95, 0.10, -0.25))
OVER = (2.6, 1.10, -0.2)  # over that shoulder, at the basket


def back_feet(m, n, v, wide, duty=0.68, z=0.0, lift=0.055, turn=0.0):
    """Short flat steps backwards, never crossing: a foot on the floor stays where it is while he goes over it."""
    y, half = FL, v * n / 30 * duty / 2
    ks = [(0.0, wide, y, z - half, 0.25), (duty * 0.35, wide, y, z - half + 2 * half * 0.35, 0.05), (duty * 0.85, wide, y, z - half + 2 * half * 0.85, 0.0), (duty, wide, y, z + half, 0.05),
          (duty + (1 - duty) * 0.45, wide + 0.012, y + lift, z, 0.25), (duty + (1 - duty) * 0.82, wide, y + lift * 0.55, z - half * 1.04, 0.35)]
    m.feet(ks, near=0.2, knees=0.65, turn=np.full(n, turn))


def post():
    K = kit()
    arm, at, draw = K.arm, K.at, K.draw
    P = K.Pack("nba-post")

    # ── the man with the ball ─────────────────────────────────────────────────
    def backs():
        m = Arc(T)
        # (Every step is a shove: down in it, the seat into the man, and up a little as the other foot comes.)
        m.body([(0.10, -0.012, 0.375, -0.125, 0.30, 0.42, 0.05), (0.35, 0.0, 0.405, -0.085, 0.24, 0.36, 0.0), (0.60, 0.015, 0.375, -0.130, 0.31, 0.50, -0.03), (0.85, 0.0, 0.405, -0.085, 0.24, 0.36, 0.02)],
               [(0.1, 0.10, 0.10, 0.03), (0.6, 0.05, 0.22, -0.05)], [(0.1, 0.05, 0.05, 0), (0.6, 0.02, 0.12, -0.03)])
        back_feet(m, T, V, 0.225, turn=0.18)
        base = m.out(True, (0.0, -V))
        return dribble(base, T, (0.05, 0.36, 0.66), (-0.35, 0.415, 0.20), 0.085, [(0.1, *FEEL), (0.6, *FEEL2)], look=OVER, tilt=0.06)

    P("ps_back", "b_back", "Backs his man down: a shove with every step", v=(0, -V), tags=["post"])(backs)
    P("ps_set", "hset", "Holds his man off with the ball, back to the basket", tags=["post"])(
        lambda: pound(2, 0.385, [(-0.345, 0.42, 0.20), (-0.355, 0.42, 0.18)], [(0.0, *FEEL), (0.5, *FEEL2)], wide=0.245, stag=0.03, lean=0.26, bob=0.022, dip=0.05, sway=0.028, twist=0.44, back=0.06, z=-0.10, look=((0, OVER), (0.5, (2.0, 1.12, 0.6)))))

    # one shoulder into him: gathers, and all of it goes back at once
    P("ps_bump", "m_back", "Drops a shoulder into his man", tags=["post", "bump"])(
        lambda: play(18, [("r", [(0, R0), (3, (-0.34, 0.40, 0.22)), (5, (-0.35, 0.33, 0.22))]), (8, (-0.37, 0.24)), ("r", [(11, (-0.35, 0.34, 0.22)), (17, R0)])],
            [(4, -0.03, 0.335, 0.015, 0.40, 0.18, 0.06), (8, 0.03, 0.405, -0.20, 0.10, 0.74, -0.10), (13, 0.02, 0.385, -0.13, 0.22, 0.52, -0.03)],
            [(4, 0.26, -0.10, 0.04), (8, -0.10, 0.34, -0.10), (12, 0.05, 0.20, -0.03)], [(4, 0.08, -0.05, 0), (8, -0.05, 0.18, -0.04)],
            {"r": [(0, TOP, DN)]}, {"l": [(0, FEEL), (4, FEEL), (8, ((-0.30, 0.71, -0.17), (-0.1, -0.5, -0.75), (0.2, 0.2, -0.95), (-0.95, 0.25, -0.2))), (17, FEEL)]},
            look=((0, OVER), (4, (1.2, 0.9, 2)), (8, (2.8, 1.1, -0.8)), (17, OVER)), wide=0.245, stag=0.03))

    # ── the man behind him ────────────────────────────────────────────────────
    BAR = arm(-0.075, 0.665, 0.165, (0.96, 0.12, 0.15), (0.1, -0.75, 0.62), (-0.93, -0.32, 0.1))
    HAND = arm(-0.40, 0.90, 0.13, (-0.45, 0.82, 0.35), (0.25, -0.2, 0.95), (-0.45, -0.85, -0.2))
    LEAN = dict(B=(0.43, 0.015, 0.17, -0.10, 0.03, -0.045), s=(0.10, -0.06, 0), c=(0.02, -0.04, 0), L=BAR, R=HAND, e=(-1.3, 0.75, 2.2))
    # (Set against what comes: lower, further into him, the free hand down on his hip.)
    SUNK = dict(LEAN, B=(0.385, 0.03, 0.28, -0.06, 0.02, -0.05), R=arm(-0.29, 0.66, 0.17, (0.1, 0.3, 0.95), (0.35, -0.25, 0.9), (-0.8, -0.5, -0.2)))
    n = 40
    P("ps_lean", "guard", "Holds his ground behind a big man: forearm on his back, a hand out at the ball", tags=["post"])(lambda: draw(n, [
        (0, LEAN), (n / 4, dict(B=(0.42, 0.022, 0.20, -0.10, 0.045, -0.05), R=at(HAND, -0.02, 0.05, 0.03))), (n / 2, dict(B=(0.435, 0.012, 0.16, -0.13, 0.01, -0.04), L=at(BAR, 0.01, 0.015, -0.005), R=at(HAND, 0.03, -0.05, 0.03))), (n * 0.75, dict(B=(0.424, 0.02, 0.195, -0.08, 0.0, -0.045), R=at(HAND, -0.01, 0.02)))],
        right=[(0, 0.245, FL, -0.20, 0.35), (n / 2, 0.245, FL, -0.20, 0.45)], left=[(0, 0.225, FL, 0.05, 0.0), (n / 2, 0.225, FL, 0.05, 0.0)], loop=True, knees=0.7))

    def rides():
        m = Arc(T)
        # (He is moved: his feet go back flat and late, his chest stays on the man.)
        m.body([(0.15, -0.035, 0.418, -0.01, 0.19, -0.10, 0.03), (0.40, -0.045, 0.436, 0.02, 0.14, -0.08, 0.0), (0.65, -0.055, 0.418, -0.015, 0.20, -0.14, -0.03), (0.90, -0.045, 0.436, 0.02, 0.14, -0.08, 0.0)],
               [(0.15, 0.10, -0.06, 0), (0.65, 0.08, -0.08, 0)], [(0.15, 0.02, -0.04, 0), (0.65, 0.0, -0.05, 0)])
        back_feet(m, T, V, 0.225, z=-0.10, lift=0.065)
        # (Both arms on him now: he has no hand to spare for the ball.)
        PUSHES = arm(-0.25, 0.70, 0.19, (0.1, 0.75, 0.62), (0.2, -0.45, 0.87), (-0.85, -0.5, -0.1))
        m.arms([(0.15, *PUSHES), (0.65, *at(PUSHES, -0.01, 0.03, -0.02))], [(0.15, *BAR), (0.65, *at(BAR, 0.0, 0.02, -0.015))], True)
        m.look((-1.3, 0.75, 2.2))
        return m.out(True, (0.0, -V))

    P("ps_ride", "a_back", "Is backed down: leans on him and gives ground", v=(0, -V), tags=["post"])(rides)
    P("ps_give", "x_back", "A shoulder in the chest: knocked back a step", tags=["post", "bump"])(lambda: draw(27, [
        (5, SUNK), (9, dict(B=(0.42, -0.10, -0.12, -0.05, 0), s=(-0.14, 0, 0), c=(-0.10, 0, 0), L=arm(-0.24, 0.80, 0.22, (0.3, 0.6, 0.7), (0.4, -0.3, 0.86), (-0.85, -0.5, 0.0)), R=arm(-0.45, 0.86, 0.02, (-0.85, 0.35, 0.3), (0.1, -0.6, 0.8), (-0.3, -0.8, -0.5)), e=(0, 1.15, 2.4))),
        (14, dict(B=(0.40, -0.15, 0.02, -0.05, 0.05), s=(-0.02, 0, 0), c=(-0.02, 0, 0), L=arm(-0.33, 0.74, 0.16, (-0.3, 0.4, 0.85), (0.4, -0.5, 0.75), (-0.6, -0.7, -0.3)), R=arm(-0.43, 0.74, -0.02, (-0.8, -0.1, 0.5), (0.2, -0.8, 0.5), (-0.3, -0.7, -0.6)))),
        (20, dict(B=(0.41, -0.03, 0.20, -0.10, 0.02), L=at(BAR, -0.05, 0.02, 0.01), R=at(HAND, 0, -0.04)))],
        start=SUNK, end=SUNK, marks=[0, 7, 9, 20, 26], knees=0.7, live=0.5,
        right=[(0, 0.245, FL, -0.20, 0.35), (7, 0.245, FL, -0.20, 0.35), (9, 0.245, FL + 0.03, -0.24, 0.3), (12, 0.25, FL, -0.36, 0.1), (19, 0.25, FL, -0.36, 0.2), (22, 0.245, FL + 0.04, -0.28, 0.3), (25, 0.245, FL, -0.20, 0.35)],
        left=[(0, 0.225, FL, 0.05, 0), (11, 0.225, FL, 0.05, -0.05), (14, 0.23, FL + 0.05, -0.05, 0.1), (17, 0.235, FL, -0.10, 0.0), (21, 0.235, FL, -0.10, 0.0), (24, 0.23, FL + 0.04, -0.02, 0.2), (26, 0.225, FL, 0.05, 0)]))
    out = {k: {**f(), **m} for k, (f, m) in P.moves.items()}
    for m in out.values():
        m["v"] = m.get("v") if m.get("v") and np.hypot(*m["v"]) > 0.05 else (0, 0)

    # ── hooks: he starts with his back to the basket and turns into it ────────
    AIR.setdefault("one", ((0.13, 0.36, 0.24, 0.6), (0.11, 0.06, -0.06, 1.1)))
    wall = [(0, (-0.24, 0.86, 0.24), (0.3, 0.75, 0.5), (0.5, -0.3, 0.8)), (28, (-0.26, 0.84, 0.20), (0.1, 0.7, 0.6), (0.4, -0.4, 0.8)), (34, (-0.20, 0.50, 0.26), (0.05, 0.35, 0.93), (0.6, -0.45, 0.65)), (43, (-0.25, 0.62, 0.22), (0.0, 0.4, 0.9), (0.6, 0.0, 0.7))]
    out_ = ((-0.15, -0.3, -0.94), (-0.9, 0.1, 0.1))
    lefts = [(0, BOTH, OUTR), (5, ((-0.15, -0.3, 0.94), (0.9, 0.1, 0.1)), (-0.2, -0.7, 0.6)), (8, ((-0.15, -0.3, 0.94), (0.9, 0.1, 0.1)), (-0.2, -0.7, 0.6))]
    sweep = [(0, BOTH, OUTR), (5, out_, (-0.2, -0.6, -0.8)), (9, ((0.1, -0.95, -0.3), (-0.4, -0.2, -0.9)), (-0.2, -0.7, -0.7)), (13, ((0, -0.75, -0.65), (0, 0.6, -0.8)), (0.3, -0.7, -0.6)), (17, ((0, -0.45, -0.9), (0, 0.9, -0.45)), (0.3, -0.6, -0.7)), (20, PUSH, (-0.4, -0.3, 0.85))]
    hooks = {
        # quick, off both feet, the ball never lower than his ear: for a man right on him
        "j_hookjump": ("j_hook", "Jump hook off both feet", dict(L=9, low=0.41, air="plain", tilt=-0.14, turn=[(0, -1.28), (6, -1.32), (18, -1.2), (24, -0.8), (33, -0.15), (43, 0)], top=(-0.05, 1.20, 0.09),
            ball=[(0, (-0.10, 0.62, 0.2)), (4, (-0.24, 0.61, 0.06)), (8, (-0.23, 0.76, -0.09)), (13, (-0.10, 1.06, -0.16)), (17, (-0.05, 1.17, -0.08))], right=sweep, left=lefts, guide=wall, off=16)),
    }
    was = rim.BALL, acts.BALL
    rim.BALL = acts.BALL = BALL
    try:
        for k, (like, name, how) in hooks.items():
            out[k] = dict(settle(shot(**how), True, 0.0), like=like, name=name, tags=["post", "hook"])
    finally:
        rim.BALL, acts.BALL = was
    return out


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    pack.write("nba-post", post())
