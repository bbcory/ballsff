"""Pack nba-more: company for the moves that are seen over and over in one game. The ball picked up after a basket, a body on somebody as a shot
goes up, a chest pass on the run.
  python scripts/athlete/hoops2/more.py"""
from kit import *
from defense import down
from passes import BOTH, BOTHS, PUNCH, after, put, take, throw

P = Pack("nba-more")

# ── after a basket ──────────────────────────────────────────────────────────


@P("n_get2", "catch", "Takes the ball after a basket: upright, one hand under it", tags=["inbound"])
def _():
    # he doesn't bend for it: his right hand goes out flat under it, lets it sink to his hip, and the left comes over the top
    u = ((-0.25, -0.93, -0.15), (0.05, -0.05, 1.0))
    left = [(0, arm(-0.29, 0.60, 0.10, (-0.15, -0.55, 0.82), (0.6, -0.55, 0.3), (-0.75, 0.0, -0.65))), (9, arm(-0.29, 0.66, 0.15, (-0.05, 0.05, 1.0), (0.5, -0.8, 0.2), (-0.8, -0.3, -0.5))), (14, arm(-0.22, 0.70, 0.22, (0.3, 0.1, 0.9), (0.4, -0.85, 0.2), (-0.85, -0.3, -0.3)))]
    return take([(0, dict(B=(0.485, 0.0, 0.03, 0.06), s=(-0.05, 0.02, 0), c=(-0.05, 0, 0), e=(0.2, 2.2, 1.6))), (8, dict(B=(0.470, -0.02, 0.09, 0.02), s=(0.04, 0.10, -0.05), c=(0, 0.05, 0), e=(-0.25, 0.8, 1.0))), (13, dict(B=(0.445, -0.03, 0.12, -0.12), s=(0.05, -0.06, 0.03), e=(-0.6, 0.8, 1.6))), (18, dict(B=(0.46, -0.03, 0.12, -0.20), s=(0.03, -0.12, 0), e=(-1.4, 1.1, 4)))],
        (-0.17, 0.83, 0.33), (-0.08, 0.60, 0.23), u, one="n", carry=(BOTH, BOTH), other={"p": left}, wide=0.17, stag=0.10, knees=0.4,
        feet=([(0, 0.16, FL, -0.03, 0), (6, 0.16, FL, -0.03, 0.1), (21, 0.17, FL, -0.03, 0)], [(0, 0.17, FL, 0.02, 0), (3, 0.18, 0.09, 0.09, 0.1), (7, 0.18, FL, 0.13, 0), (21, 0.18, FL, 0.13, 0)]))


@P("n_getgo", "catch", "Takes the ball after a basket on his way to the line", tags=["inbound", "run"])
def _():
    # already going: he reaches back over his right side for it, both hands, and brings it across to his left hip as he looks up the floor
    a = ((-0.86, 0.05, -0.40), (0.10, 0.45, 0.88))
    return take([(0, dict(B=(0.455, 0.02, 0.16, -0.18, 0, -0.03), s=(0.02, -0.18, -0.03), c=(0, -0.12, 0), e=(-1.0, 1.7, 1.6))), (8, dict(B=(0.435, 0.02, 0.24, -0.30, 0.02, -0.04), s=(0.08, -0.26, -0.06), c=(0.02, -0.16, 0), e=(-0.9, 0.8, 1.0))), (13, dict(B=(0.43, 0.0, 0.26, 0.05, 0, 0.01), s=(0.10, 0.06, 0.02), c=(0.02, 0.04, 0), e=(0.3, 0.9, 2.5))), (18, dict(B=(0.445, -0.02, 0.24, 0.22, 0, 0.02), s=(0.08, 0.16, 0.03), c=(0.0, 0.08, 0), e=(1.2, 1.1, 4)))],
        (-0.10, 0.80, 0.40), (0.12, 0.63, 0.19), a, wide=0.17, stag=0.16, knees=0.5,
        feet=([(0, 0.15, FL, -0.12, 0.5), (5, 0.14, 0.12, 0.02, 0.2), (10, 0.15, FL, 0.16, 0), (21, 0.15, FL, 0.13, 0)], [(0, 0.15, FL, 0.12, 0), (8, 0.15, FL, 0.02, 0.2), (13, 0.15, FL, -0.06, 0.7), (21, 0.15, FL, -0.06, 0.6)]))


# ── a body on somebody as a shot goes up (loops) ─────────────────────────────


@P("h_wide", "h_box", "Boxes out, arms wide", tags=["box"])
def _():
    # a gate: both arms long out behind his hips, palms back feeling for him; eyes up at the rim
    n = 36
    a = arm(-0.40, 0.70, -0.06, (-0.80, -0.35, 0.05), (-0.25, 0.1, -0.95), (-0.25, 0.3, -0.9))
    return down(n, 0.385, [(0, dict(R=a, L=at(a, 0.02, 0.05, 0.03), e=(0.2, 1.9, 2.6))), (n / 2, dict(R=at(a, 0.02, 0.05, 0.03), L=a, e=(-0.2, 1.9, 2.6)))], wide=0.255, lean=0.24, z=-0.10, back=-0.02)


@P("h_hip", "h_box", "Boxes out low, his hip in the man", tags=["box", "big"])
def _():
    # sideways on: seat right down and pushed out to his left, that forearm along his own ribs against him, the far hand up and ready
    n = 40
    near = arm(-0.29, 0.66, 0.02, (0.35, 0.75, 0.5), (0.75, 0.0, -0.6), (-0.95, -0.1, -0.35))
    far = arm(-0.33, 0.86, 0.20, (-0.35, 0.85, 0.4), (0.15, -0.35, 0.92), (-0.6, -0.8, -0.1))
    b0, b1 = (0.325, -0.10, 0.40, 0.10, 0.075, -0.13), (0.312, -0.115, 0.42, 0.13, 0.10, -0.16)
    return draw(n, [(0, dict(B=b0, s=(-0.04, -0.12, 0.10), c=(-0.03, -0.08, 0.05), R=far, L=near, e=(-0.5, 1.7, 2.6))), (n / 2, dict(B=b1, s=(-0.05, -0.15, 0.12), c=(-0.03, -0.10, 0.05), R=at(far, 0.0, 0.03, 0.01), L=at(near, -0.015, 0.01, -0.01), e=(-0.3, 1.8, 2.6)))],
        right=[(0, 0.27, FL, 0.04, 0), (n / 2, 0.27, FL, 0.04, 0)], left=[(0, 0.25, FL, -0.09, 0), (n / 2, 0.25, FL, -0.09, 0)], loop=True, knees=0.8)


# ── a pass ──────────────────────────────────────────────────────────────────
@P("p_chest", "pass", "Two-hand chest pass on the run", tags=["run"])
def _():
    # both hands behind it, straight out from his breastbone, thumbs down after it; his chest goes with it and he keeps going
    n = 24
    a = after(12, n, put(-0.105, 0.80, 0.475, (0.12, -0.22, 0.97), (-0.72, -0.66, 0.05)), hold=6)
    h = BOTHS((0, BOTH), (6, PUNCH), (12, ((-0.68, 0.12, -0.72), (-0.05, 0.45, 0.88))))
    return throw(n, [0, 6, 12, 17, 23], [(6, dict(B=(0.45, 0.0, 0.14), s=(0.0, 0, 0), c=(-0.04, 0, 0), e=(0, 1.05, 5))), (12, dict(B=(0.44, 0.06, 0.30), s=(0.12, 0, 0), c=(0.06, 0, 0), e=(0, 1.0, 5))), (18, dict(B=(0.44, 0.06, 0.28), s=(0.11, 0, 0), c=(0.05, 0, 0), e=(0, 1.0, 5)))],
        [(0, (0, 0.62, 0.20)), (6, (0, 0.735, 0.165)), (12, (0, 0.80, 0.475))], (h, a), (h, a),
        feet=([(0, 0.15, FL, 0.10, 0), (6, 0.14, FL, 0.0, 0.3), (12, 0.14, FL, -0.12, 0.9), (17, 0.14, FL, -0.12, 0.8), (23, 0.16, FL, -0.06, 0)], [(0, 0.15, FL, -0.04, 0), (5, 0.14, 0.12, 0.08, 0.2), (10, 0.14, FL, 0.24, 0), (18, 0.14, FL, 0.22, 0), (21, 0.15, 0.07, 0.13, 0.1), (23, 0.16, FL, 0.06, 0)]))


if __name__ == "__main__":
    P.write()
