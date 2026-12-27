"""Feel B for Park basketball (BB Players/FEEL.md): what his upper body and the ball do as his thumb changes. A third of a second each, from the waist up over his own
steps, one hard dribble in every one, so that the ball goes where he goes. All start in his right hand (the app turns them over)."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade_dribble import *


def feel():
    H = lambda f, x, y, z, bow, turn=0.0, tip=0.0: (f, x, y, z, bow, turn, tip)
    o = {}
    # the way his empty hand is: snatched across low in front of him, into the other one, shoulders already gone that way
    o["m_fcross"] = play(12, [("r", [(0, R0), (2, (-0.27, 0.38, 0.27))]), (4, (0.02, 0.36)), ("l", [(6, (0.28, 0.33, 0.27)), (11, L0)])],
        [H(3, 0.03, 0.375, 0.0, 0.48, 0.18, -0.16), H(6, 0.03, 0.37, 0.02, 0.54, 0.12, -0.14)], [(3, 0.24, 0.14, -0.08), (6, 0.28, 0.08, -0.06)], [(3, 0.05, 0.06, 0), (6, 0.05, 0.04, 0)],
        {"r": [(0, TOP, DN), (2, ACROSS, DN)], "l": [(6, CUP, DN), (9, TOP, DN)]}, {"l": [(0, OFF), (4, LOW)], "r": [(5, OUT), (11, OFF)]}, wide=0.23)
    # the way the ball is, or right round: pounded once beside him, as hard as he can, and it is there when he is
    o["m_fpound"] = play(12, [("r", [(0, R0), (2, (-0.35, 0.36, 0.22))]), (4, (-0.40, 0.30)), ("r", [(6, (-0.37, 0.33, 0.25)), (11, R0)])],
        [H(3, -0.03, 0.375, 0.0, 0.48, -0.18, 0.16), H(6, -0.03, 0.37, 0.02, 0.54, -0.12, 0.13)], [(3, 0.24, -0.14, 0.08), (6, 0.28, -0.08, 0.06)], [(3, 0.05, -0.06, 0), (6, 0.05, -0.04, 0)],
        free={"l": [(0, OFF), (4, OUT), (11, OFF)]}, wide=0.23)
    # out of standing: shoved out ahead of him, and he goes after it
    o["m_fgo"] = play(12, [("r", [(0, R0), (2, (-0.30, 0.42, 0.30))]), (5, (-0.28, 0.54)), ("r", [(7, (-0.30, 0.36, 0.36)), (11, R0)])],
        [H(3, 0.0, 0.39, 0.05, 0.60, 0.06), H(7, 0.0, 0.395, 0.05, 0.56, 0.04)], [(3, 0.32, 0.06, 0), (7, 0.28, 0.03, 0)], [(3, 0.06, 0.03, 0), (7, 0.05, 0, 0)],
        free={"l": [(0, OFF), (4, OUT), (11, OFF)]})
    # pulls up: the ball is stopped dead low under his hand, chest up, the other arm between it and anybody
    o["m_fstop"] = play(13, [("r", [(0, R0), (1, (-0.33, 0.37, 0.19))]), (3, (-0.36, 0.20)), ("r", [(5, (-0.35, 0.28, 0.16)), (8, (-0.35, 0.30, 0.15)), (12, R0)])],
        [H(3, 0.0, 0.36, -0.09, 0.22, -0.10), H(7, 0.0, 0.355, -0.07, 0.34, -0.12)], [(3, 0.08, -0.08, 0), (7, 0.18, -0.10, 0)], [(3, 0.0, -0.05, 0), (7, 0.02, -0.05, 0)],
        free={"l": [(0, OFF), (4, OUT), (12, OFF)]}, wide=0.25)
    return o


def threes():
    """The moment a three drops: his shooting hand is still up there, then one short gesture, arm and head only. He runs back under it."""
    K = kit()
    arm, at, OUT_, LOOSE = K.arm, K.at, K.OUT, K.LOOSE
    P = K.Pack("nba-feel")
    UP = arm(-0.12, 1.12, 0.18, (0.0, -0.45, 0.88), (0, -0.88, -0.45), (-0.85, -0.25, 0.1))  # the follow-through
    TALL, REST = dict(s=(-0.06, 0, 0), c=(-0.06, 0, 0)), dict(B=(0.50, -0.02, 0.08), s=(0.06, 0, 0), c=(0, 0, 0))
    go = lambda n, keys: K.draw(n, keys, wide=0.17, stag=0.05, knees=0.4, start=dict(B=(0.52, -0.01, 0.0), **TALL, R=UP, L=LOOSE, e=(0, 1.3, 3)), end=dict(**REST, A=K.READY, e=K.LOOK))
    # it stays up there, and he looks at whoever was guarding him
    W = arm(-0.44, 0.90, -0.05, (-0.95, 0.25, -0.1), (0.1, -0.95, 0.2), (-0.3, -0.9, -0.2))  # (the other one thrown out wide behind him)
    P("ef_wrist", "e_three", "Three: the hand stays up there")(lambda: go(24, [(6, dict(R=at(UP, 0, 0.03), L=W, B=(0.53, -0.02, -0.04, 0.25, 0.10), s=(-0.18, 0.20, 0.12), c=(-0.12, 0.05, 0), e=(2.0, 1.2, 2))), (19, dict(R=at(UP, 0.01, 0.0), L=at(W, 0, -0.02), s=(-0.18, 0.24, 0.12), e=(2.8, 1.05, 1.4)))]))
    # from up there down to his temple, and away
    T = arm(-0.105, 0.985, 0.17, (0.35, 0.93, 0.0), (0.5, 0.0, -0.85), (-0.85, -0.45, 0.2))
    HIP = arm(-0.20, 0.56, -0.13, (0.6, -0.6, -0.5), (0.3, 0.3, 0.9), (-0.9, -0.1, -0.4))
    P("ef_temple", "e_quiet", "Three: taps his temple", hands="point")(lambda: go(24, [(3, dict(R=UP)), (7, dict(R=T, L=HIP, B=(0.47, -0.04, 0.12, 0, -0.10), s=(0.22, -0.10, -0.16), c=(0.08, 0, 0), e=(-1.6, 0.95, 3))), (10, dict(R=at(T, -0.06, 0.02, 0.03))), (13, dict(R=T)), (18, dict(R=at(T, -0.03, 0.01, 0.02), L=HIP, s=(0.20, -0.10, -0.14)))]))
    # both palms down: calm, all of you
    C = arm(-0.24, 0.66, 0.31, (0.1, 0.1, 0.99), (0.05, -0.99, 0.1), (-0.8, -0.5, -0.3))
    P("ef_calm", "e_clap", "Three: calm down")(lambda: go(22, [(3, dict(R=UP)), (8, dict(A=at(C, 0, 0.09), s=(0.0, 0, 0))), (11, dict(A=at(C, 0, -0.02), s=(0.06, 0, 0))), (14, dict(A=at(C, 0, 0.07))), (17, dict(A=at(C, 0, -0.02)))]))
    # one fist pulled down hard, from where the hand was
    F = K.fist(-0.24, 0.70, 0.20, (0.2, 0.9, 0.35), (0.9, 0.0, -0.3), (-0.6, -0.75, -0.3))
    HI, DOWN_ = arm(-0.24, 0.98, 0.20, (0.2, 0.9, 0.3), (0.85, 0.0, 0.4), (-0.8, -0.6, 0.0)), K.fist(-0.41, 0.50, 0.03, (0.1, -0.6, 0.8), (0.95, 0.0, 0.1), (-0.6, -0.1, -0.8))
    P("ef_pull", "e_fist", "Three: pulls it down", hands="fist")(lambda: go(22, [(2, dict(R=UP)), (7, dict(R=DOWN_, L=HI, B=(0.43, -0.05, 0.28), s=(0.34, 0.22, 0.10), c=(0.12, 0.05, 0), e=(0, 0.7, 3))), (15, dict(R=at(DOWN_, 0, -0.01), L=at(HI, 0, -0.02), s=(0.32, 0.22, 0.10)))]))
    # the perfect one: he knew it before it was in. Arms open, chin up
    O = arm(-0.43, 0.80, 0.14, (-0.85, 0.05, 0.5), (0.1, 0.95, 0.3), (-0.4, -0.85, -0.3))
    P("ef_perfect", "e_pump", "Three, perfect: arms open")(lambda: go(27, [(3, dict(R=UP)), (9, dict(A=O, s=(-0.14, 0, 0), c=(-0.10, 0, 0), e=(0, 1.5, 3))), (14, dict(A=at(O, -0.01, 0.03))), (21, dict(A=O, s=(-0.12, 0, 0), e=(0, 1.4, 3)))]))
    out = {k: {**f(), **m, "v": (0, 0)} for k, (f, m) in P.moves.items()}
    return out


def slams():
    """He comes down off a dunk (feel B): the floor hits him, deep and wide, and what he makes of it comes up out of that. From the picture his feet are down."""
    K = kit()
    arm, at, fist = K.arm, K.at, K.fist
    P = K.Pack("nba-feel")
    CATCH = arm(-0.34, 0.50, 0.24, (-0.2, -0.3, 0.9), (0.1, -0.95, 0.2), (-0.7, -0.4, -0.5))
    FALL = dict(B=(0.47, -0.02, 0.10), s=(0.10, 0, 0), c=(0.02, 0, 0), A=arm(-0.36, 0.92, 0.12, (-0.5, 0.7, 0.4), (0.2, -0.6, 0.8), (-0.7, -0.6, -0.2)), e=(0, 0.6, 3))
    DEEP = dict(B=(0.315, -0.07, 0.52), s=(0.30, 0, 0), c=(0.12, 0, 0), A=CATCH, e=(0, 0.5, 2.5))
    go = lambda n, keys: K.draw(n, [(3, DEEP), *keys], wide=0.27, stag=0.06, knees=0.6, start=FALL, end=dict(B=(0.47, -0.04, 0.16), s=(0.08, 0, 0), c=(0.02, 0, 0), A=K.READY, e=K.LOOK))
    # both fists down past his knees, all of him in it, head up
    D = fist(-0.34, 0.42, 0.18, (0.2, -0.8, 0.5), (0.9, 0.0, 0.3), (-0.8, 0.1, -0.5))
    P("ef_slamroar", "e_roar", "Dunk: lands, both fists down", hands="fist")(lambda: go(21, [(8, dict(B=(0.40, -0.05, 0.40), A=D, s=(0.20, 0, 0), c=(0.02, 0, 0), e=(0, 1.1, 3))), (15, dict(B=(0.42, -0.05, 0.36), A=at(D, 0, 0.02), s=(0.16, 0, 0), e=(0, 1.15, 3)))]))
    # one fist up out of the crouch
    U = fist(-0.22, 1.16, 0.12, (0.0, 0.98, 0.1), (0.9, 0.0, 0.3), (-0.8, -0.3, 0.2))
    P("ef_slamfist", "e_fist", "Dunk: lands, and up with a fist", hands="fist")(lambda: go(21, [(9, dict(B=(0.52, 0.0, 0.0, 0.15, 0.06), R=U, L=fist(-0.26, 0.62, 0.10, (0.2, 0.4, 0.9), (0.9, 0, -0.3), (-0.7, -0.4, -0.6)), s=(-0.08, 0.10, 0.08), c=(-0.06, 0, 0), e=(0, 1.3, 3))), (15, dict(R=at(U, 0, -0.03), B=(0.51, 0.0, 0.0, 0.15, 0.06)))]))
    # one hand on the floor, the other thrown out behind him, and only then he looks up
    G, B_ = arm(-0.24, 0.10, 0.40, (0.0, -0.35, 0.94), (0.0, -0.94, -0.35), (-0.9, 0.2, -0.3)), arm(-0.52, 0.82, -0.10, (-0.9, 0.35, -0.2), (0.1, -0.9, 0.3), (-0.3, -0.9, -0.2))
    P("ef_slamhand", "e_what", "Dunk: lands, a hand on the floor")(lambda: go(23, [(6, dict(B=(0.30, -0.08, 0.72, 0.10, -0.08), R=G, L=B_, s=(0.34, 0.05, 0), c=(0.14, 0, 0), e=(0, 0.4, 2.5))), (13, dict(B=(0.31, -0.08, 0.68, 0.10, -0.08), R=G, L=at(B_, 0, 0.02), s=(0.30, 0.05, 0), c=(0.0, 0, 0), e=(0.4, 1.0, 3)))]))
    return {k: {**f(), **m, "v": (0, 0)} for k, (f, m) in P.moves.items()}


def passes():
    """The park's wind-ups for a pass, to be read on a phone: his free arm straight out at the man who gets it, the ball cocked high behind him in the other hand. On him
    by frame 8, like every wind-up (hoops2/reads.py), and only deeper after that. Drawn to his left with the ball in his right."""
    K = kit()
    P, N, FL, SIDE2 = K.Pack("nba-feel"), 24, K.FL, (-0.9, -0.4, -0.2)
    COCK = ((0.05, -0.62, -0.78), (0.10, 0.62, -0.78))  # (his palm under it and behind it, fingers back over the top)

    def far(id_, like, title, turn, ball, point, eye, right, left):
        """turn: how far his hips, back and chest are round to it; point: his other hand, as if it were the right one (x out is minus)."""
        body = lambda k, h: dict(B=(h, -0.05, 0.02, turn[0] * k, 0.05, -0.04), s=(-0.06, turn[1] * k, 0.06), c=(-0.05, turn[2] * k, 0.04), e=eye)

        def do():
            def balls(m):
                m.ball = K.curve([(0, (-0.10, 0.60, 0.22)), (4, (-0.24, 0.80, 0.14)), (8, ball), (N - 1, (ball[0] - 0.01, ball[1] + 0.02, ball[2] - 0.05))], N)
                K.held(m, "n", [(0, ((-0.9, 0.05, -0.4), (0.1, 0.45, 0.85)), SIDE2), (7, COCK, (-0.85, -0.2, -0.3)), (N - 1, COCK, (-0.85, -0.2, -0.3))], 99, [(0, *K.READY[:3])], 4)
                K.held(m, "p", [(0, ((-0.9, 0.05, -0.4), (0.1, 0.45, 0.85)), SIDE2), (2, ((-0.9, 0.05, -0.4), (0.1, 0.45, 0.85)), SIDE2)], 2, [(6, *point), (21, *point)], 4)

            return K.draw(N, [(0, dict(B=(0.44, -0.05, 0.26), s=(0.12, 0, 0), e=(0, 1.05, 5))), (8, body(0.92, 0.47)), (N - 1, body(1.0, 0.465))], balls=balls, marks=[0, 8, 12, 16, N - 1], start=None, end=None, live=0.5, right=right, left=left)

        P(id_, like, title, tags=["tell"])(do)

    foot = lambda x, z, t=0.0: [(0, 0.17, FL, 0.0, 0), (4, (0.17 + x) / 2, 0.09, z / 2, t / 2), (8, x, FL, z, t), (N - 1, x, FL, z, t)]
    still = lambda t: [(0, 0.17, FL, -0.04, 0), (8, 0.18, FL, -0.05, t), (N - 1, 0.18, FL, -0.05, t)]
    far("t_bpass", "m_hesi", "Winds up big: a pass straight ahead", (-0.25, -0.30, -0.20), (-0.27, 1.03, -0.10), ((-0.10, 0.86, 0.47), (0.0, 0.05, 1.0), (0.2, -0.95, 0.1)), (0, 1.05, 6), still(-0.3), foot(0.15, 0.18))
    far("t_bside", "m_hesi", "Winds up big: a pass to his left", (0.25, 0.30, 0.20), (-0.26, 1.05, 0.06), ((-0.49, 0.86, 0.12), (-1.0, 0.05, 0.2), (0.0, -0.95, 0.2)), (5, 1.0, 1.6), still(0.2), foot(0.31, 0.05, 0.3))
    far("t_bback", "m_hesi", "Winds up big: a pass behind him, to his left", (0.85, 0.50, 0.38), (-0.10, 1.05, 0.22), ((-0.40, 0.86, -0.30), (-0.8, 0.05, -0.6), (0.0, -0.95, 0.0)), (4, 1.05, -3), still(0.6), foot(0.22, 0.02, 0.5))
    return {k: {**f(), **m, "v": (0, 0)} for k, (f, m) in P.moves.items()}


def lost():
    """The park: he has lost him, to be read on a phone. No crouch in it: that is what guarding looks like. The ball has gone by on his left."""
    K = kit()
    P, FL, arm = K.Pack("nba-feel"), K.FL, K.arm
    LOW = dict(B=(0.38, -0.05, 0.34), s=(0.10, 0, 0), c=(0.02, 0, 0), A=arm(-0.42, 0.62, 0.22, (-0.6, -0.1, 0.8), (0.3, -0.6, 0.7), (-0.6, -0.6, -0.4)), e=(0, 1.0, 4))
    RUN = dict(B=(0.45, 0.0, 0.22, 0.25), s=(0.10, 0.15, 0), c=(0.02, 0.10, 0), A=K.READY, e=(3, 1.1, 2))
    # all his weight on the wrong foot, the other one in the air, a hand grabbing at where he was
    GRAB = arm(-0.50, 0.98, -0.22, (-0.85, 0.35, -0.4), (0.1, -0.6, 0.8), (-0.2, -0.95, 0.1))
    UP = arm(-0.47, 1.10, 0.04, (-0.6, 0.8, 0.1), (0.3, 0.2, 0.9), (-0.5, -0.8, -0.2))
    P("x_lost", "x_back", "Beaten: on the wrong foot, grabs at air")(lambda: K.draw(19, [(5, dict(B=(0.485, -0.08, -0.16, -0.25, -0.30, -0.14), s=(-0.14, -0.35, -0.12), c=(-0.08, -0.25, -0.06), L=GRAB, R=UP, e=(4, 1.1, -1.5))), (10, dict(B=(0.48, -0.09, -0.18, -0.20, -0.34, -0.15), s=(-0.14, -0.30, -0.12), c=(-0.06, -0.20, -0.05), L=K.at(GRAB, 0.02, -0.05, -0.05), R=K.at(UP, -0.01, 0.02, 0.0), e=(4, 1.1, -2)))],
        start=LOW, end=RUN, marks=[0, 5, 8, 12, 18], wide=0.24, knees=0.5, live=0.4, right=[(0, 0.24, FL, -0.04, 0), (1.5, 0.27, 0.11, -0.05, 0.1), (3.5, 0.31, FL, -0.07, 0.2), (13, 0.31, FL, -0.07, 0.2), (15.5, 0.25, 0.12, -0.02, 0), (18, 0.2, FL, -0.04, 0)],
        left=[(0, 0.24, FL, 0.04, 0), (1.5, 0.27, 0.12, 0.05, 0.2), (5, 0.36, 0.26, 0.10, 0.4), (10, 0.37, 0.28, 0.08, 0.4), (15, 0.24, FL, 0.10, 0.3), (18, 0.2, FL, 0.04, 0.2)]))
    # gone the other way altogether, and only his head has seen it
    BACK = arm(-0.36, 0.90, -0.40, (-0.5, 0.15, -0.85), (0.0, -0.8, 0.3), (-0.5, -0.8, 0.2))
    FLY = arm(-0.46, 0.92, 0.26, (-0.7, 0.4, 0.6), (0.2, -0.5, 0.85), (-0.4, -0.9, -0.1))
    P("x_wrong", "x_back", "Beaten: turned the wrong way, looks back at him")(lambda: K.draw(19, [(5, dict(B=(0.47, 0.0, 0.05, -0.45, -0.18, -0.10), s=(-0.02, -0.52, -0.06), c=(-0.04, -0.42, -0.04), L=BACK, R=FLY, e=(5, 1.15, 0.5))), (10, dict(B=(0.475, 0.0, 0.0, -0.40, -0.22, -0.12), s=(-0.06, -0.44, -0.08), c=(-0.05, -0.32, -0.04), L=K.at(BACK, 0, 0.05, -0.03), R=FLY, e=(5, 1.15, -1)))],
        start=LOW, end=RUN, marks=[0, 5, 8, 12, 18], wide=0.24, knees=0.5, live=0.4, turn=0.3, right=[(0, 0.24, FL, -0.04, 0), (1.5, 0.27, 0.14, -0.08, 0.2), (3, 0.30, FL, -0.12, 0.35), (12.5, 0.30, FL, -0.12, 0.35), (15.5, 0.24, 0.12, -0.04, 0.2), (18, 0.2, FL, -0.04, 0)],
        left=[(0, 0.24, FL, 0.04, 0), (3, 0.24, FL, 0.04, 0), (5.5, 0.25, 0.18, 0.13, -0.1), (11, 0.25, 0.19, 0.14, -0.1), (15, 0.22, FL, 0.05, 0.2), (18, 0.22, FL, 0.05, 0.2)]))
    return {k: {**f(), **m, "v": (0, 0)} for k, (f, m) in P.moves.items()}


def checks():
    """The Park, up top after a basket (nba/gameday/street.ts)."""
    K = kit()
    P, arm = K.Pack("nba-feel"), K.arm
    # on his way up there: the ball between his forearm and his hip. From the waist up; he walks as he walks
    FREE = arm(-0.26, 0.50, 0.10, (0.0, -0.75, 0.65), (0.85, 0.0, 0.3), (-0.6, 0.0, -0.8))
    pose = lambda u: dict(B=(0.52, 0, 0.03, 0, 0.03), s=(0.02, 0.05, 0.04), c=(0.0, 0.02, 0), L=K.at(FREE, 0, 0.01 * u, 0.05 * u), e=(0, 1.2, 5))

    def carry():
        N, UNDER = 30, ((-0.86, -0.42, 0.10), (0.25, -0.10, 0.96))

        def balls(m):
            m.ball = K.curve([(0, (-0.235, 0.630, 0.085)), (8, (-0.235, 0.637, 0.090)), (15, (-0.235, 0.630, 0.085)), (23, (-0.235, 0.624, 0.080)), (29, (-0.235, 0.630, 0.085))], N)
            K.held(m, "n", [(0, UNDER, (-0.75, 0.0, -0.65)), (29, UNDER, (-0.75, 0.0, -0.65))], 99, [(0, *K.READY[:3])], 4)

        return K.draw(N, [(0, pose(0)), (8, pose(1)), (15, pose(0)), (23, pose(-1)), (29, pose(0))], balls=balls, marks=[0, 8, 15, 23, 29], start=None, end=None, wide=0.17, stag=0.05)

    P("k_carry", "e_clap", "Walks up top, the ball on his hip", hands="ball", tags=["check"])(carry)
    # the exchange itself, two men on one clock, as in arcade_street.py (its kit, its stances, its way of drawing)
    import arcade_street as S
    two, at, HAVE, WAITS, SAT, GO, HIM = S.two, K.at, S.HAVE, S.WAITS, S.SAT, S.GO, S.HIM
    ck = lambda keys, start, end, **k: (lambda: S.ck(keys, start, end, **k))
    TALL = dict(B=(0.525, -0.01, 0.02, 0.10, 0.05), s=(-0.05, 0.05, 0), c=(-0.03, 0, 0))
    # he is ahead: he gets it, looks at him, takes it round behind his back and flips it to him from the other side
    P("k_flip_a", "e_clap", "Check, flipped: tosses it to him, and gets it back from behind his back", hands="ball", tags=["check"])(ck([(4, dict(B=(0.46, -0.05, 0.22), A=two(0.56, 0.25, -0.1))), (8, dict(B=(0.50, -0.01, 0.10), A=two(0.70, 0.37, 0.3))), (11, dict(A=two(0.71, 0.36, 0.4, -0.14))),
        (18, dict(TALL, A=S.HIPS, e=(0, 1.15, 3))), (26, dict(TALL, A=at(S.HIPS, 0, 0.01), e=(0, 0.9, 2.4))), (32, dict(B=(0.47, -0.03, 0.18), A=two(0.60, 0.33, 0.0, -0.15), e=(0, 0.7, 1.8))), (36, dict(B=(0.455, -0.04, 0.22), A=two(0.58, 0.31, 0.0)))], HAVE, GO, **S.EASE_))
    BACK, ROUND, FLIP = arm(-0.30, 0.56, -0.10, (0.35, -0.35, -0.87), (0.92, 0.1, 0.35), (-0.8, 0.0, -0.6)), arm(-0.05, 0.545, -0.215, (0.95, -0.1, 0.15), (0.05, 0.25, 0.97), (-0.75, 0.0, -0.65)), arm(0.10, 0.60, -0.17, (0.9, 0.25, 0.35), (-0.1, 0.35, 0.93), (-0.8, 0.1, -0.6))
    P("k_flip_b", "e_clap", "Check, flipped: takes it, round his back with it, and there you are", hands="ball", tags=["check"])(ck([(10, dict(B=(0.475, -0.03, 0.14), A=two(0.70, 0.32, 0.4, -0.14))), (14, dict(B=(0.475, -0.04, 0.12), A=two(0.70, 0.28, 0.3))), (18, dict(B=(0.51, -0.01, 0.04, 0.0, 0.03), R=two(0.62, 0.20, 0.1, -0.24), L=at(S.LOOSE, -0.03, 0.05, 0.02), e=(0, 1.15, 2))),
        (22, dict(B=(0.505, 0.0, 0.05, 0.20, -0.03), s=(0.02, 0.12, 0), R=BACK, L=at(S.LOOSE, -0.08, 0.08, 0.05), e=(0, 1.15, 2))), (25, dict(B=(0.50, 0.01, 0.07, 0.30, -0.05), s=(0.04, 0.18, 0), R=ROUND)), (28, dict(B=(0.495, 0.02, 0.09, 0.28, -0.06), s=(0.06, 0.18, 0), R=FLIP, L=at(S.LOOSE, -0.10, 0.12, 0.06))), (31, dict(R=at(FLIP, -0.02, 0.05, -0.02), L=at(S.OUTA, -0.03, 0.05), e=HIM)), (35.5, dict(B=(0.44, -0.03, 0.24, 0.10), s=(0.08, 0.06, 0), R=at(S.LOOSE, -0.20, 0.10, 0.0), L=at(S.OUTA, -0.04, 0.03, 0.02))), (41, dict(SAT))], WAITS, SAT, **S.STEPS_))
    # nobody needs to have it but him: a hand on the ball, a nod, and down
    TOUCH = arm(-0.10, 0.79, 0.40, (0.1, -0.55, 0.83), (0.05, -0.83, -0.55), (-0.8, -0.4, 0.2))
    P("k_nod_a", "e_what", "Check: holds it out, he may touch it", hands="ball", tags=["check"])(ck([(6, dict(TALL, A=two(0.76, 0.30, 0.1), e=(0, 1.15, 3))), (11, dict(B=(0.52, 0.0, 0.05, -0.15), s=(0.0, -0.10, 0), A=two(0.74, 0.385, 0.05), e=(0, 1.15, 3))), (14.5, dict(B=(0.51, 0.0, 0.07, -0.15), A=two(0.68, 0.38, -0.05), e=(0, 1.1, 3))),
        (19, dict(B=(0.52, -0.01, 0.04, -0.10), A=two(0.73, 0.34, 0.1), e=(0, 0.95, 3))), (25, dict(B=(0.52, -0.02, 0.03), A=two(0.70, 0.27, 0.1), e=(0, 1.2, 3))), (36, dict(GO))], HAVE, GO, **S.EASE_))
    P("k_nod_b", "e_clap", "Check: a slap on the ball, a nod", hands="open", tags=["check"])(ck([(6, dict(B=(0.485, -0.02, 0.12), R=at(TOUCH, -0.05, 0.12, -0.12), L=at(S.LOOSE, -0.02, 0.03, 0.03))), (11, dict(B=(0.47, 0.02, 0.20), R=at(TOUCH, 0, 0.09, -0.02), s=(0.08, 0.10, 0), e=(0, 0.75, 1.6))), (14, dict(B=(0.465, 0.03, 0.22), R=TOUCH, s=(0.10, 0.12, 0), e=(0, 0.8, 1.6))),
        (18, dict(B=(0.485, 0.0, 0.14), R=at(TOUCH, -0.08, -0.02, -0.14), e=(0, 1.15, 2.5))), (22, dict(B=(0.49, -0.02, 0.10), A=at(S.LOOSE, -0.03, 0.04, 0.03), e=(0, 0.75, 2.2))), (26, dict(e=(0, 1.15, 3))), (36, dict(SAT))], WAITS, SAT, **S.STEPS_))
    return {k: {**f(), **m, "v": (0, 0)} for k, (f, m) in P.moves.items()}


NAMES = dict(m_fcross=("m_cross", "Feel: snatched across as he turns"), m_fpound=("m_inout", "Feel: one hard pound as he turns"), m_fgo=("m_hesi", "Feel: shoved ahead, gone"), m_fstop=("m_hesi", "Feel: stopped dead"))
if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    o = feel()
    pack.write("nba-feel", {**{k: dict(o[k], like=a, name=b) for k, (a, b) in NAMES.items()}, **checks(), **threes(), **slams(), **passes(), **lost()})
