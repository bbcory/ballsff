"""Defense that can be felt (Basketball gameplay's rules): he stays with him, he stops him, a hand in his eyes, he comes out hard, he gets back. Written into
pack nba-guard. Big shapes: from the game's camera a man is a quarter of a phone high, and two men are on top of each other.
  python scripts/athlete/anim/arcade_guard.py"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arcade_dribble import *  # (finds the drawing kit)


def guards():
    K = kit()
    import arcade

    arm, at, FL, draw = K.arm, K.at, K.FL, K.draw
    P = K.Pack("nba-guard")
    half = lambda a, y: [(0.0, *a), (0.5, *at(a, 0, y, 0.01))]
    # one arm down where the ball is, the other one high and wide: a wall with a hand in it
    LOWOUT = arm(-0.43, 0.60, 0.20, (-0.75, -0.25, 0.6), (0.35, 0.35, 0.87), (-0.4, -0.5, -0.75))
    HIGHOUT = arm(-0.40, 0.98, 0.10, (-0.65, 0.7, 0.3), (0.2, -0.05, 0.97), (-0.35, -0.85, -0.4))
    SET = dict(B=(0.385, -0.05, 0.34), s=(0.10, 0, 0), c=(0.02, 0, 0), R=HIGHOUT, L=LOWOUT, e=(0, 1.05, 3))
    P("sl_stay", "g_side", "Slides with him: low and wide, an arm down at the ball", tags=["slide"])(lambda: arcade.side(12, 1.5, 0.345, 0.44, 0.245, half(HIGHOUT, 0.05), half(LOWOUT, -0.04)))

    # two more ways to slide, each a man's own (acts2.ts slideOf): from the game's camera they differ in height and in where the arms are
    # sat right down and wide, one hand flicking at the ball twice a step, the other arm long out to the side and low
    DIG = arm(-0.16, 0.56, 0.40, (0.1, -0.15, 0.98), (0.3, 0.93, 0.2), (-0.85, -0.45, -0.2))
    FEEL = arm(-0.49, 0.58, 0.0, (-0.95, -0.2, 0.2), (0.05, -0.7, 0.7), (-0.3, -0.6, -0.75))
    P("sl_dig", "g_side", "Slides sat right down, a hand flicking at the ball", tags=["slide"], v=(1.5, 0))(lambda: arcade.side(12, 1.5, 0.335, 0.50, 0.252,
        [(0.0, *DIG), (0.25, *at(DIG, 0.02, 0.14, 0.02)), (0.5, *DIG), (0.75, *at(DIG, 0.02, 0.14, 0.02))], half(FEEL, 0.03)))
    # a big man's: nearly upright, short quick steps, a forearm across in front of him and the other hand high
    FORE = arm(-0.27, 0.80, 0.24, (0.85, 0.12, 0.5), (0.2, -0.2, 0.96), (-0.95, -0.2, 0.0))
    TALL = arm(-0.30, 1.10, 0.05, (-0.25, 0.96, 0.1), (0.15, 0.05, 0.98), (-0.8, -0.55, 0.0))
    P("sl_bar", "g_side", "Slides upright, a forearm on him and a hand high", tags=["slide"], v=(1.3, 0))(lambda: arcade.side(12, 1.3, 0.43, 0.10, 0.215, half(TALL, -0.04), half(FORE, 0.02)))

    # beaten by a step: the foot on that side goes back and his hips open after it, and he is square again
    def drop():
        m = arcade.Arc(24)
        y = 0.0418
        m.body([(0, 0, 0.385, -0.05, 0.34, 0, 0), (5, 0.02, 0.40, -0.09, 0.20, 0.3, -0.02), (10, 0.09, 0.34, -0.15, 0.36, 1.05, -0.04), (16, 0.05, 0.375, -0.11, 0.30, 0.55, -0.02), (23, 0, 0.385, -0.05, 0.34, 0, 0)], [(0, 0.12, 0, 0), (10, 0.14, 0.15, 0), (23, 0.12, 0, 0)], [(0, 0.03, 0, 0)], False)
        m.feet({"p": [(0, 0.24, y, 0.0, 0.0), (3, 0.24, y + 0.02, -0.03, 0.2), (7, 0.25, y + 0.06, -0.20, 0.25), (10, 0.25, y, -0.30, 0.0), (16, 0.25, y, -0.30, 0.1), (19, 0.24, y + 0.06, -0.14, 0.2), (22, 0.24, y, 0.0, 0.0), (23, 0.24, y, 0.0, 0.0)],
                "n": [(0, 0.24, y, 0.0, 0.0), (23, 0.24, y, 0.0, 0.0)]}, False)
        LONGB = arm(-0.46, 0.62, -0.22, (-0.7, -0.45, -0.55), (0.6, -0.1, -0.79), (-0.2, -0.7, -0.6))
        HIGHF = arm(-0.24, 1.05, 0.20, (-0.1, 0.95, 0.3), (0.2, -0.2, 0.96), (-0.8, -0.55, 0.0))
        m.arms([(0, *LOWOUT), (9, *HIGHF), (15, *HIGHF), (23, *LOWOUT)], [(0, *HIGHOUT), (9, *LONGB), (15, *LONGB), (23, *HIGHOUT)], False)
        m.look((0.5, 0.8, 5))
        return m.out(False, (0.0, 0.0), marks=[0, 3, 10, 18, 23])

    P("x_drop", "x_back", "Beaten by a step: drops his foot back and squares up", tags=["beaten"])(drop)

    # run into: he is there first. Both arms straight up so that everybody sees them, all of it on his chest, and his feet don't go anywhere
    UP = arm(-0.27, 1.14, 0.05, (-0.2, 0.97, 0.05), (0.15, 0.05, 0.98), (-0.75, -0.55, 0.1))
    P("x_chest", "x_back", "Drive stopped: on his chest, both arms up", tags=["bump", "wall"])(lambda: draw(27, [
        (2.5, dict(B=(0.43, 0.0, 0.06), s=(-0.02, 0, 0), c=(-0.05, 0, 0), A=at(UP, -0.06, -0.10, 0.03), e=(0, 1.15, 2))),
        (6, dict(B=(0.415, -0.075, -0.13), s=(-0.18, 0, 0), c=(-0.14, 0, 0), A=at(UP, -0.03, 0.0, -0.05), e=(0, 1.3, 2))),
        (11, dict(B=(0.43, -0.02, 0.05), s=(-0.02, 0, 0), c=(-0.06, 0, 0), A=UP, e=(0, 1.1, 2))),
        (19, dict(B=(0.425, -0.02, 0.07), s=(0.0, 0, 0), c=(-0.04, 0, 0), A=at(UP, -0.02, -0.02), e=(0, 1.05, 2)))],
        start=SET, end=SET, marks=[0, 3, 6, 19, 26], wide=0.26, stag=0.05, knees=0.6, live=0.5))

    # not stopped, but not alone either: hip and forearm on him, going along
    BAR = arm(-0.30, 0.70, 0.22, (0.55, 0.25, 0.8), (0.3, -0.35, 0.89), (-0.9, -0.3, 0.0))
    AWAY = arm(-0.46, 0.80, -0.08, (-0.9, 0.2, -0.1), (0.1, -0.5, 0.85), (-0.3, -0.7, -0.65))
    P("x_ride", "x_back", "Rides along with him on his left: forearm and hip", tags=["bump", "side"])(lambda: draw(22, [
        (3, dict(B=(0.40, -0.02, 0.24, 0.25, 0.16), s=(0.06, 0.12, 0.10), c=(0.02, 0.10, 0.06), L=BAR, R=AWAY, e=(1.6, 1.1, 1.8))),
        (7, dict(B=(0.405, -0.02, 0.22, 0.30, 0.22), s=(0.04, 0.16, 0.14), c=(0.0, 0.12, 0.08), L=at(BAR, 0.03, 0.02, -0.03), R=at(AWAY, -0.02, 0.05), e=(1.8, 1.1, 1.5))),
        (15, dict(B=(0.40, -0.02, 0.26, 0.25, 0.16), s=(0.08, 0.12, 0.08), L=BAR, R=AWAY, e=(1.6, 1.05, 1.8)))],
        start=SET, end=SET, marks=[0, 3, 7, 15, 21], wide=0.22, knees=0.6, live=0.6))

    # up on his toes, all of one arm in front of his eyes, the other one out: no jump in it
    EYES = arm(-0.12, 1.16, 0.22, (0.05, 0.93, 0.36), (0.0, -0.36, 0.93), (-0.8, -0.5, 0.0))
    WIDE = arm(-0.46, 0.80, 0.04, (-0.95, 0.15, 0.25), (0.1, -0.2, 0.97), (-0.3, -0.8, -0.5))
    n = 28
    P("h_face", "h_up", "A hand up in his eyes, on his toes", tags=["up"])(lambda: draw(n, [
        (0, dict(B=(0.52, 0.0, 0.10, 0.10, 0.05), s=(0.02, 0.10, 0.08), c=(0.0, 0.08, 0.05), R=EYES, L=WIDE, e=(0, 1.2, 3))),
        (n / 4, dict(R=at(EYES, 0.07, -0.01, 0.02))), (n / 2, dict(B=(0.535, 0.01, 0.12, 0.10, 0.07), R=at(EYES, 0.02, 0.02, 0.03), L=at(WIDE, 0, 0.05))), (n * 0.75, dict(R=at(EYES, -0.05, 0.0, 0.01)))],
        right=[(0, 0.17, FL, 0.05, 0.35), (n / 2, 0.17, FL, 0.05, 0.6)], left=[(0, 0.20, FL, -0.06, 0.25), (n / 2, 0.20, FL, -0.06, 0.45)], loop=True, knees=0.35))

    # comes flying out at him and has to stop: seat back, feet chopping, one hand already up
    COMES = dict(B=(0.49, 0.06, 0.36), s=(0.12, 0, 0), c=(0.02, 0, 0), R=arm(-0.24, 0.72, 0.24, (0.1, 0.7, 0.7), (0.9, 0, 0.3), (-0.6, -0.7, -0.4)), L=arm(-0.31, 0.62, 0.05, (-0.3, -0.3, 0.9), (0.7, -0.05, 0.7), (-0.5, -0.3, -0.8)), e=(0, 1.15, 4))
    HAND = arm(-0.18, 1.10, 0.20, (0.0, 0.95, 0.3), (0.05, -0.3, 0.95), (-0.8, -0.55, 0.0))
    ch = lambda z0, k: [(0, 0.17, FL, z0, 0.2)] + [q for i, f in enumerate(range(k, 14, 5)) for q in ((f, 0.22 + 0.012 * i, FL, 0.02, 0), (f + 1.7, 0.225, 0.085, 0.04, 0.1), (f + 3.4, 0.235, FL, 0.05, 0))] + [(20, 0.24, FL, 0.05, 0)]
    P("x_close", "x_back", "Comes out at him: chops his feet, a hand up", tags=["closeout"])(lambda: draw(21, [
        (4, dict(B=(0.40, -0.15, -0.02), s=(-0.10, 0, 0), c=(-0.06, 0, 0), R=arm(-0.25, 0.94, 0.20, (-0.1, 0.85, 0.5), (0.4, -0.25, 0.88), (-0.75, -0.6, -0.1)), L=arm(-0.40, 0.70, -0.04, (-0.6, -0.2, 0.75), (0.5, -0.1, 0.86), (-0.4, -0.5, -0.75)), e=(0, 1.2, 3))),
        (9, dict(B=(0.385, -0.13, 0.12), s=(0.02, 0, 0), c=(0.0, 0, 0), R=at(HAND, 0.02, 0.03), L=at(WIDE, 0, -0.04))),
        (14, dict(B=(0.38, -0.10, 0.24), s=(0.06, 0, 0), R=at(HAND, -0.03, -0.02), L=at(WIDE, 0.02, -0.08)))],
        start=COMES, end=SET, marks=[0, 4, 9, 14, 20], knees=0.65, live=0.6, right=ch(0.10, 3), left=ch(-0.08, 5)))

    # gone by on his left: he throws himself round, and that arm goes long after the ball. From the waist up, he is running
    LONG = arm(-0.44, 0.74, 0.24, (-0.6, -0.15, 0.78), (0.3, 0.55, 0.78), (-0.4, -0.7, -0.6))
    PUMP = arm(-0.26, 0.82, 0.16, (0.15, 0.8, 0.55), (0.95, 0, 0.2), (-0.6, -0.7, -0.4))
    BACK = arm(-0.32, 0.62, -0.20, (-0.1, -0.6, 0.7), (0.95, 0.1, 0.2), (-0.5, 0.0, -0.85))
    P("x_past", "x_back", "Beaten to his left: round, and long after the ball", tags=["beaten", "chase"])(lambda: draw(24, [
        (4, dict(B=(0.44, 0.0, 0.40, 0.55, -0.12), s=(0.14, 0.30, -0.08), c=(0.05, 0.22, -0.04), L=LONG, R=BACK, e=(3, 1.0, 1.2))),
        (9, dict(B=(0.46, 0.03, 0.50, 0.30, -0.10), s=(0.18, 0.22, -0.06), c=(0.06, 0.16, 0), L=at(LONG, 0.02, 0.02, 0.10), R=PUMP, e=(2, 1.0, 2.2))),
        (15, dict(B=(0.47, 0.03, 0.46, 0.18, -0.05), s=(0.16, 0.12, 0), c=(0.04, 0.10, 0), L=at(LONG, 0.03, -0.02, 0.05), R=BACK, e=(1.4, 1.0, 2.6)))],
        start=SET, end=dict(B=(0.48, 0.02, 0.32), s=(0.12, 0, 0), c=(0.02, 0, 0), A=K.READY, e=K.LOOK), marks=[0, 4, 9, 15, 23], wide=0.22, knees=0.6, live=0.5))
    out = {k: {**f(), **m} for k, (f, m) in P.moves.items()}
    for k, m in out.items():
        m["v"] = (1.5, 0) if k in ("sl_stay", "sl_dig") else (1.3, 0) if k == "sl_bar" else (0, 0)
    return out


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    pack.write("nba-guard", guards())
