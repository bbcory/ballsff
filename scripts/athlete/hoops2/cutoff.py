"""Pack nba-cutoff: a man who slides with the ball and stays in front of it. The small bump when he is run into, and the moment he is beaten and
has to turn and run. (The slides themselves are defense.py's, the big wall reads.py's.)
  python scripts/athlete/hoops2/cutoff.py"""
from kit import *
from defense import BAL, LOW, STUN

P = Pack("nba-cutoff")
GATE = arm(-0.345, 0.70, 0.17, (-0.6, 0.35, 0.72), (0.2, -0.1, 0.97), (-0.45, -0.75, -0.5))


@P("x_bump", "x_back", "Takes it on his chest and stays low", tags=["bump"])
def _():
    # chest gives, seat drops, heels take it; arms off him the whole time. A small thing: over before anybody has fallen
    return draw(16, [(2.5, dict(B=(0.385, -0.03, 0.22), s=(0.02, 0, 0), c=(-0.02, 0, 0), A=GATE, e=(0, 1.15, 2))), (5, dict(B=(0.375, -0.15, -0.04), s=(-0.20, 0, 0), c=(-0.17, 0, 0), A=at(GATE, -0.05, 0.10, -0.06), e=(0, 1.2, 2.2))), (9, dict(B=(0.36, -0.10, 0.36), s=(0.16, 0, 0), c=(0.0, 0, 0), A=at(GATE, 0, -0.01, 0.02), e=(0, 1.15, 2)))],
        right=[(0, 0.2, FL, -0.04, 0), (2.5, 0.2, FL, -0.04, 0), (5, 0.215, 0.045, -0.09, 0), (7, 0.225, FL, -0.115, 0), (11, 0.225, FL, -0.115, 0), (13.5, 0.21, 0.05, -0.07, 0), (15, 0.2, FL, -0.04, 0)], left=[(0, 0.2, FL, 0.04, 0), (15, 0.2, FL, 0.04, 0)], marks=[0, 3, 5, 9, 15], wide=0.22, knees=0.75, start=LOW, end=LOW, live=0.5)


@P("x_brush", "x_back", "Takes it on his left shoulder and stays with him", tags=["bump", "side"])
def _():
    # turned by it, not pushed: that shoulder goes back, the other arm comes across in front of him, eyes on the man all the time
    l, r = arm(-0.36, 0.76, -0.02, (-0.7, 0.3, 0.6), (0.2, -0.2, 0.95), (-0.4, -0.7, -0.7)), arm(-0.16, 0.74, 0.27, (0.5, 0.35, 0.78), (0.35, -0.6, 0.7), (-0.8, -0.6, -0.2))
    return draw(16, [(2.5, dict(B=(0.385, -0.04, 0.30, 0.08, -0.05), s=(0.10, 0.08, -0.04), A=GATE, e=(1.2, 1.1, 1.8))), (5.5, dict(B=(0.37, -0.09, 0.20, 0.34, 0.14, -0.03), s=(0.02, 0.24, 0.12), c=(-0.03, 0.14, 0.06), L=l, R=r, e=(1.8, 1.1, 1.4))), (10, dict(B=(0.365, -0.07, 0.36, 0.10, 0.02), s=(0.15, 0.06, 0.02), A=at(GATE, 0, -0.01, 0.02), e=(1.0, 1.1, 1.9)))],
        right=[(0, 0.2, FL, -0.04, 0), (15, 0.2, FL, -0.04, 0)], left=[(0, 0.2, FL, 0.04, 0), (3, 0.21, 0.05, 0.0, 0), (5.5, 0.22, FL, -0.05, 0), (11, 0.22, FL, -0.05, 0), (13.5, 0.21, 0.05, 0.0, 0), (15, 0.2, FL, 0.04, 0)], marks=[0, 3, 6, 10, 15], wide=0.22, knees=0.75, start=LOW, end=LOW, live=0.5)


@P("x_brace", "x_back", "Run into at full speed: rocked back, arms out, and there he is again", tags=["bump", "hard"])
def _():
    # all of his chest, his chin comes up, both arms fly out for balance; then he drops under it lower than he was
    out = arm(-0.44, 0.92, 0.02, (-0.85, 0.45, 0.1), (0.1, -0.3, 0.95), (-0.3, -0.8, -0.5))
    return draw(21, [(2, dict(B=(0.385, -0.02, 0.20), s=(0.0, 0, 0), c=(-0.03, 0, 0), A=GATE, e=(0, 1.2, 2))), (5.5, dict(B=(0.40, -0.17, -0.20, 0.05), s=(-0.30, 0.04, 0.03), c=(-0.24, 0, 0), A=out, e=(0, 1.6, 2.2))), (8, dict(B=(0.385, -0.17, -0.08), s=(-0.18, 0, 0), c=(-0.12, 0, 0), A=at(out, 0.02, -0.05, 0.04))), (13, dict(B=(0.345, -0.10, 0.46), s=(0.20, 0, 0), c=(0.05, 0, 0), A=at(GATE, 0, -0.05, 0.05), e=(0, 1.0, 2)))],
        right=[(0, 0.2, FL, -0.04, 0), (3, 0.2, 0.06, -0.08, 0), (5.5, 0.22, FL, -0.20, 0.3), (14, 0.22, FL, -0.20, 0.3), (17.5, 0.21, 0.06, -0.10, 0), (20, 0.2, FL, -0.04, 0)], left=[(0, 0.2, FL, 0.04, 0), (4, 0.2, FL, 0.04, 0), (7, 0.22, 0.05, 0.0, 0), (9, 0.23, FL, -0.02, 0), (16, 0.23, FL, -0.02, 0), (20, 0.2, FL, 0.04, 0)], marks=[0, 3, 6, 13, 20], wide=0.23, knees=0.75, start=LOW, end=LOW, live=0.4)


@P("x_open", "x_back", "Beaten to his left: opens up, pushes off and runs", tags=["beaten", "chase"])
def _():
    # head first, then the hip swings open and the far foot drives across; from there he is running
    drive, back = arm(-0.20, 0.80, 0.24, (0.15, 0.75, 0.64), (0.95, -0.05, 0.2), (-0.6, -0.7, -0.4)), arm(-0.30, 0.62, -0.12, (-0.1, -0.6, 0.75), (0.95, 0.1, 0.2), (-0.5, 0.0, -0.85))
    run = dict(B=(0.485, 0.03, 0.42, 0.10, 0.0, 0.0), s=(0.12, -0.05, 0), c=(0.02, 0, 0), R=back, L=drive, e=(0.6, 1.1, 2.6))
    return draw(20, [(2.5, dict(B=(0.375, -0.05, 0.38, 0.15, 0.12, -0.03), s=(0.14, 0.14, 0), R=BAL, L=OUT, e=(2.4, 1.0, 0.8))), (6, dict(B=(0.385, 0.0, 0.52, 0.75, -0.14, 0.04), s=(0.18, 0.22, -0.04), c=(0.05, 0.12, 0), R=drive, L=back, e=(2.6, 1.0, -0.2))), (10.5, dict(B=(0.43, 0.04, 0.60, 1.05, -0.08, 0.07), s=(0.18, 0.02, 0), c=(0.04, 0, 0), R=back, L=drive, e=(2.6, 1.05, -0.4))), (15, dict(B=(0.47, 0.04, 0.52, 0.60, -0.03, 0.04), s=(0.15, 0.04, 0), R=drive, L=back, e=(2.0, 1.1, 1.4)))],
        right=[(0, 0.2, FL, -0.04, 0), (4, 0.22, FL, -0.05, 0.9), (6.5, 0.08, 0.20, 0.06, 0.5), (9.5, -0.24, FL, 0.14, 0), (13, -0.20, FL, 0.04, 0.9), (16, -0.02, 0.22, -0.06, 0.9), (19, 0.10, 0.17, 0.10, 0.2)], left=[(0, 0.2, FL, 0.04, 0), (2, 0.22, 0.07, 0.02, 0), (4.5, 0.30, FL, -0.05, 0), (9.5, 0.30, FL, -0.05, 1.0), (12.5, 0.36, 0.22, -0.06, 0.7), (16, 0.20, FL, 0.16, 0), (19, 0.12, FL, 0.0, 0.5)], marks=[0, 3, 6, 11, 19], knees=0.6, start=LOW, end=run)


if __name__ == "__main__":
    P.write()
