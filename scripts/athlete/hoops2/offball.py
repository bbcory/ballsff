"""Off the ball: what a man does while somebody else has it, and between plays. All loops. Attackers wait tall and light (the deep
squat belongs to whoever is guarding), each shape its own: high hand, both hands, a point, folded arms, hands on knees…"""
from functools import partial

from kit import *

# (Nobody waiting sits: knees straight ahead, and only just bent.)
draw = partial(draw, knees=0.2)

P = Pack("nba-offball")
T = lambda h=0.505, z=-0.02, b=0.08, y=0, t=0, x=0: (h, z, b, y, t, x)


def sway(n, h=0.535, z=-0.012, b=0.05, x=0.022, dip=0.012, y=0.05):
    """Weight from one foot to the other and back: two keys of hips and what his back does about it."""
    return [(0, dict(B=(h, z, b, y, 0.05, x), s=(0.06, -y, -0.07), c=(0.03, -y * 0.6, -0.03))), (n * 0.25, dict(B=(h - dip, z, b + 0.03, 0, 0, 0))), (n * 0.5, dict(B=(h, z, b, -y, -0.05, -x), s=(0.06, y, 0.07), c=(0.03, y * 0.6, 0.03))), (n * 0.75, dict(B=(h - dip, z, b + 0.03, 0, 0, 0)))]


# ── while the ball is live ──────────────────────────────────────────────────
@P("w_loose", "idle", "Hands on his collar", tags=["live", "dead"])
def _():
    # both hands hooked in the neck of his shirt, rocking from foot to foot
    n = 66
    a = fist(-0.095, 0.745, 0.165, (0.8, 0.55, 0.05), (0.25, -0.1, -0.96), (-0.7, -1.0, 0.0))
    return draw(n, sway(n, 0.54, -0.01, 0.02, 0.026, 0.012, 0.09) + [(0, dict(A=a)), (n / 2, dict(A=at(a, -0.008, -0.012, 0.004)))], loop=True, wide=0.125, stag=0.09)


@P("w_toes", "idle", "Up on his toes", tags=["live", "guard"])
def _():
    # bouncing like a boxer, fists at his ribs
    n = 48
    lo = dict(B=T(0.50, -0.02, 0.12), s=(0.10, 0, 0), A=fist(-0.215, 0.66, 0.15, (0.15, 0.35, 0.93), (0.9, 0, 0), (-0.5, -0.4, -0.95)))
    hi = dict(B=T(0.565, 0.0, 0.02), s=(0.0, 0, 0), A=fist(-0.215, 0.74, 0.14, (0.15, 0.6, 0.8), (0.9, 0, 0), (-0.5, -0.4, -0.95)))
    ft = lambda s: [(a, 0.12, FL, s * 0.06, p) for a, p in ((0, 0), (12, 0.7), (24, 0), (36, 0.7))]
    return draw(n, [(0, lo), (12, hi), (24, lo), (36, hi)], right=ft(-1), left=ft(1), loop=True)


@P("w_hand", "i_call", "One hand up for it", tags=["live", "call"])
def _():
    n = 60
    u = lambda x, y=1.13: arm(-0.22 + x, y, 0.07, (2.0 * x, 1, 0.1), (0.1, -0.1, 0.98), (-0.85, -0.35, 0))
    return draw(n, sway(n, 0.54, -0.008, 0.02, 0.015) + [(0, dict(R=u(-0.03), L=at(MITT, 0.02, -0.06, -0.03))), (15, dict(R=u(0.03, 1.11))), (30, dict(R=u(-0.03), L=at(MITT, 0.0, -0.02, -0.02))), (45, dict(R=u(0.03, 1.11)))], loop=True, wide=0.13, stag=0.08)


@P("w_target", "i_ready", "Shows his shooting hand", tags=["live", "call"])
def _():
    # turned half open, one big palm out where he wants it, the other hand under
    n = 54
    a = arm(-0.33, 0.93, 0.19, (-0.15, 0.97, 0.15), (0.15, -0.1, 0.98), (-0.75, -0.65, 0))
    b = at(POCKET, 0.0, -0.05, 0.0)
    return draw(n, sway(n, 0.52, -0.02, 0.06, 0.018) + [(0, dict(R=a, L=b)), (n / 2, dict(R=at(a, -0.02, 0.05, 0.01), L=at(b, -0.01, 0.03, 0.01)))], loop=True, wide=0.14, stag=0.10)


@P("w_clapfor", "i_ready", "Claps for the ball", tags=["live", "call"])
def _():
    # two claps up by his chin, then both arms thrown open: give it here
    n = 72
    o = arm(-0.22, 0.77, 0.26, (0.1, 0.8, 0.55), (0.95, 0, 0.2), (-0.9, -0.42, 0))
    c = arm(-0.045, 0.79, 0.28, (0.1, 0.8, 0.55), (0.98, 0, 0.1), (-0.9, -0.42, 0))
    g = arm(-0.37, 0.80, 0.18, (-0.65, 0.35, 0.65), (0.45, 0.75, 0.45), (-0.4, -0.85, -0.3))
    return draw(n, sway(n, 0.535, -0.012, 0.04, 0.012) + [(0, dict(A=o)), (6, dict(A=c)), (12, dict(A=o)), (18, dict(A=c)), (28, dict(A=g, s=(-0.03, 0, 0), c=(-0.04, 0, 0))), (40, dict(A=at(g, 0.0, 0.04))), (54, dict(A=g))], loop=True, wide=0.135, stag=-0.07)


@P("w_lob", "i_call", "Points up for the lob", tags=["live", "call", "big"])
def _():
    n = 64
    u = arm(-0.27, 1.12, 0.10, (0.05, 0.99, 0.1), (0.3, 0, 0.95), (-0.85, -0.3, 0))
    return draw(n, sway(n, 0.54, -0.008, 0.02) + [(0, dict(R=u, L=at(OUT, 0.02, -0.02))), (12, dict(R=at(u, 0, -0.10, 0.03))), (22, dict(R=u)), (40, dict(R=at(u, 0.02, 0.02))), (32, dict(L=at(OUT, 0.0, 0.03, 0.05)))], loop=True, wide=0.135, stag=0.08)


@P("w_direct", "i_point", "Waves a man through", tags=["live"])
def _():
    n = 72
    a = arm(-0.33, 0.84, 0.18, (-0.7, 0.35, 0.6), (0.6, 0.1, 0.8), (-0.5, -0.8, -0.2))
    b = arm(-0.06, 0.82, 0.32, (0.75, 0.3, 0.55), (0.55, 0.1, -0.85), (-0.85, -0.5, 0.1))
    return draw(n, [(0, dict(B=T(0.535, -0.01, 0.04, -0.12, 0.05, 0.012), s=(0.05, -0.12, -0.04), R=a, L=at(HIPS, -0.022, 0.022, 0.004), e=(-2.0, 1.0, 3.5))), (16, dict(B=T(0.525, -0.012, 0.07, 0.12, -0.04, -0.012), s=(0.08, 0.16, 0.04), R=b)), (32, dict(B=T(0.535, -0.01, 0.04, -0.12, 0.05, 0.012), s=(0.05, -0.12, -0.04), R=a, e=(-2.0, 1.0, 3.5))), (48, dict(B=T(0.525, -0.012, 0.07, 0.12, -0.04, -0.012), s=(0.08, 0.16, 0.04), R=b, e=(1.2, 1.0, 4)))], loop=True, wide=0.135, stag=0.06)


@P("w_screen", "i_ready", "Setting a screen", tags=["screen"])
def _():
    n = 50
    r = arm(0.03, 0.715, 0.25, (0.9, 0.25, 0.2), (0.0, -0.25, -0.95), (-0.9, -0.4, 0.0))
    l = arm(0.05, 0.60, 0.24, (0.9, -0.05, 0.1), (0.0, 0.1, -0.98), (-0.9, -0.3, -0.1))
    return draw(n, [(0, dict(B=T(0.455, -0.05, 0.10, 0, 0.02, 0.01), s=(0.02, 0, 0), c=(-0.02, 0, 0), R=r, L=l, e=(0.6, 1.0, 4))), (25, dict(B=T(0.44, -0.05, 0.13, 0, -0.02, -0.01), s=(0.05, 0, 0), R=at(r, 0, 0.012, 0.01), L=at(l, 0, 0.012, 0.01), e=(-0.6, 1.0, 4)))], loop=True, wide=0.215, stag=0.02, knees=0.55)


@P("w_post", "i_call", "Backs in, hand up", tags=["post", "big"])
def _():
    n = 48
    u = arm(-0.34, 1.02, 0.10, (-0.35, 0.9, 0.25), (0.1, -0.2, 0.97), (-0.7, -0.6, 0))
    k = arm(-0.37, 0.70, -0.06, (-0.6, 0.55, -0.4), (0.2, 0.2, -0.95), (-0.5, -0.6, -0.6))
    return draw(n, [(0, dict(B=T(0.40, -0.10, 0.30, 0.10, 0.06, 0.02), s=(0.02, 0.08, -0.05), R=u, L=k, e=(-0.8, 1.0, 3))), (12, dict(B=T(0.385, -0.115, 0.32, 0.05, 0, 0))), (24, dict(B=T(0.40, -0.10, 0.30, -0.02, -0.06, -0.02), s=(0.06, 0, 0.05), R=at(u, -0.02, 0.05), L=at(k, 0, 0.03, 0.03), e=(0.4, 1.0, 3))), (36, dict(B=T(0.385, -0.115, 0.32, 0.05, 0, 0)))], loop=True, wide=0.235, stag=0.05, knees=0.75)


@P("w_peek", "idle", "Watches it round his man", tags=["live"])
def _():
    n = 80
    a, b = at(READY, 0.0, 0.04, 0.0), at(READY, 0.04, 0.10, 0.03)
    return draw(n, [(0, dict(B=T(0.505, -0.03, 0.12, 0.12, 0.12, 0.045), s=(0.12, 0.05, 0.10), R=a, L=b, e=(1.4, 0.95, 3))), (28, dict(B=T(0.505, -0.03, 0.12, 0.12, 0.13, 0.045), s=(0.12, 0.05, 0.12), e=(1.0, 0.95, 3))), (40, dict(B=T(0.52, -0.02, 0.08, -0.12, -0.12, -0.045), s=(0.10, -0.05, -0.10), R=b, L=a, e=(-1.4, 0.95, 3))), (68, dict(B=T(0.505, -0.03, 0.12, -0.12, -0.13, -0.045), s=(0.12, -0.05, -0.12), e=(-1.0, 0.95, 3)))], loop=True, wide=0.18, stag=0.05)


@P("w_shout", "i_talk", "Shouts and points", tags=["live", "dead"])
def _():
    # a hand to his mouth, the other arm says where
    n = 66
    pt = arm(-0.335, 0.86, 0.19, (-0.9, 0.2, 0.35), (0.2, -0.95, 0.1), (-0.4, -0.8, -0.4))
    return draw(n, [(0, dict(B=T(0.53, -0.012, 0.05, 0.10), s=(0.04, 0.06, 0), c=(0.0, 0, 0), R=MOUTH, L=pt, e=(1.6, 1.05, 4))), (12, dict(B=T(0.51, -0.015, 0.16, 0.14), s=(0.16, 0.10, 0), c=(0.06, 0, 0), R=at(MOUTH, 0, 0, 0.015), L=at(pt, -0.02, 0.05))), (24, dict(B=T(0.54, -0.01, 0.02, 0.10), s=(0.0, 0.06, 0), c=(-0.02, 0, 0), L=pt, e=(0.2, 1.05, 4))), (36, dict(B=T(0.51, -0.015, 0.16, 0.14), s=(0.16, 0.10, 0), c=(0.06, 0, 0), L=at(pt, -0.02, 0.05), e=(1.2, 1.05, 4))), (50, dict(B=T(0.54, -0.01, 0.02, 0.10), s=(0.0, 0.06, 0), R=at(MOUTH, -0.02, -0.03, 0.01), L=pt))], loop=True, wide=0.14, stag=0.06)


@P("w_rub", "idle", "Rubs his hands together", tags=["live"])
def _():
    # bent over them a little, looking about, one hand going over the other
    n = 72
    r = arm(-0.03, 0.706, 0.29, (0.55, 0.45, 0.7), (0.75, -0.6, -0.1), (-0.92, -0.3, -0.1))
    l = arm(-0.045, 0.660, 0.285, (0.55, 0.45, 0.7), (0.75, 0.55, 0.1), (-0.92, -0.3, -0.1))
    k = sway(n, 0.525, -0.03, 0.14, 0.02, 0.01, 0.06) + [(0, dict(s=(0.14, 0, -0.05), c=(0.05, 0, 0), e=(1.2, 0.9, 3))), (n / 2, dict(s=(0.14, 0, 0.05), e=(-1.2, 0.9, 3)))]
    for i in range(8):
        d = 0.022 if i % 2 else -0.022
        k.append((i * 9, dict(R=at(r, d * 0.5, d * 0.4, d), L=at(l, -d * 0.5, -d * 0.4, -d))))
    return draw(n, k, loop=True, wide=0.135, stag=0.08)


# ── when the play is over ───────────────────────────────────────────────────
@P("w_knees", "i_bent", "One hand on a knee, looks up", tags=["dead", "tired"])
def _():
    n = 76
    K = at(KNEES, 0.005, 0.02, 0.0)
    h = at(HIPS, -0.01, 0.0, -0.01)
    return draw(n, [(0, dict(B=T(0.50, -0.075, 0.46, 0.10, 0.05, 0.02), s=(0.30, 0, 0.12), c=(0.06, 0, 0.05), R=K, L=h, e=(0.4, 0.35, 1.8))), (19, dict(B=T(0.515, -0.07, 0.40, 0.08, 0.04, 0.02), s=(0.24, 0, 0.10))), (38, dict(B=T(0.50, -0.075, 0.42, 0.05, 0.04, 0.02), s=(0.24, 0, 0.12), c=(0.0, 0, 0.05), R=at(K, -0.01), L=h, e=(-0.9, 1.0, 3))), (57, dict(B=T(0.515, -0.07, 0.40, 0.08, 0.04, 0.02), s=(0.24, 0, 0.10), e=(-0.6, 1.0, 3)))], loop=True, wide=0.14, stag=0.06)


@P("w_head", "i_hips", "Hands behind his head", tags=["dead", "tired"])
def _():
    n = 72
    return draw(n, sway(n, 0.54, 0.0, -0.04, 0.02, 0.006, 0.03) + [(0, dict(s=(-0.06, -0.03, -0.07), c=(-0.08, 0, 0), A=BEHIND, e=(0.6, 1.25, 4))), (n / 2, dict(s=(-0.10, 0.03, 0.07), A=at(BEHIND, -0.015, 0.01, 0.01), e=(-0.6, 1.2, 4)))], loop=True, wide=0.145, stag=0.03)


@P("w_shorts", "i_bent", "Tugs his shorts", tags=["dead", "tired"])
def _():
    n = 60
    a = arm(-0.225, 0.50, 0.17, (0.25, -0.9, 0.3), (0.55, -0.1, -0.8), (-0.95, 0.05, -0.3))
    return draw(n, [(0, dict(B=T(0.49, -0.075, 0.42), s=(0.24, 0, 0), c=(0.06, 0, 0), A=a, e=(0.5, 0.7, 3))), (12, dict(B=T(0.505, -0.07, 0.38), s=(0.18, 0, 0), A=at(a, -0.03, 0.05, 0.0))), (22, dict(B=T(0.485, -0.075, 0.44), s=(0.26, 0, 0), A=a)), (40, dict(B=T(0.50, -0.07, 0.40), s=(0.22, 0.05, 0.03), A=at(a, -0.01, 0.01), e=(-0.7, 0.8, 3)))], loop=True, wide=0.17, stag=0.04)


@P("w_jersey", "i_wipe", "Wipes his face on his shirt", tags=["dead", "tired"])
def _():
    n = 78
    lo = arm(-0.10, 0.62, 0.20, (0.3, 0.55, -0.7), (0.3, 0.6, -0.7), (-0.95, -0.2, 0.0))
    hi = arm(-0.075, 0.86, 0.20, (0.45, 0.85, -0.1), (0.3, 0.05, -0.95), (-0.95, -0.25, 0.1))
    return draw(n, [(0, dict(B=T(0.52, -0.02, 0.05), s=(0.04, 0, 0), c=(0.0, 0, 0), A=lo, e=(0, 0.85, 3))), (14, dict(B=T(0.51, -0.03, 0.14), s=(0.16, 0, 0), c=(0.10, 0, 0), A=hi, e=(0, 0.45, 1.6))), (24, dict(A=at(hi, -0.02, 0.03), s=(0.14, 0.08, 0))), (34, dict(A=at(hi, 0.0, -0.02), s=(0.16, -0.08, 0))), (44, dict(B=T(0.51, -0.03, 0.14), A=hi, e=(0, 0.45, 1.6))), (60, dict(B=T(0.525, -0.015, 0.03), s=(0.0, 0, 0), c=(-0.04, 0, 0), A=at(lo, -0.02, -0.02), e=(0.6, 1.1, 3)))], loop=True, wide=0.15, stag=0.03)


@P("w_argue", "i_talk", "What was that?", tags=["dead"])
def _():
    # chest out at somebody, both arms up and open, twice
    n = 72
    a = arm(-0.37, 0.90, 0.13, (-0.75, 0.55, 0.35), (0.35, 0.65, 0.65), (-0.35, -0.9, -0.25))
    d = arm(-0.34, 0.66, 0.14, (-0.6, -0.2, 0.75), (0.2, 0.75, 0.6), (-0.45, -0.75, -0.45))
    return draw(n, [(0, dict(B=T(0.525, -0.02, 0.10, 0.06, 0.04, 0.012), s=(0.08, 0, 0), c=(0.02, 0, 0), A=d, e=(0.6, 1.1, 3))), (11, dict(B=T(0.545, 0.0, -0.02, 0.10, 0.03, 0.012), s=(-0.08, 0.06, 0), c=(-0.06, 0, 0), A=a)), (24, dict(A=at(a, -0.01, 0.02), s=(-0.08, 0.06, 0))), (33, dict(B=T(0.525, -0.02, 0.10, 0.0, 0, 0), s=(0.08, 0, 0), c=(0.02, 0, 0), A=d)), (42, dict(B=T(0.545, 0.0, -0.02, -0.05, -0.03, -0.012), s=(-0.08, -0.06, 0), c=(-0.06, 0, 0), A=a, e=(0.9, 1.15, 3))), (56, dict(A=at(a, 0, -0.02), s=(-0.06, -0.06, 0)))], loop=True, wide=0.145, stag=0.07)


@P("w_folded", "i_tall", "Arms folded", tags=["dead"])
def _():
    n = 80
    r = arm(0.075, 0.70, 0.185, (0.92, 0.30, -0.15), (0.05, -0.1, -0.98), (-0.75, -0.6, 0.3))
    l = arm(0.045, 0.645, 0.225, (0.92, 0.10, -0.1), (0.05, 0.0, -0.98), (-0.75, -0.6, 0.25))
    return draw(n, sway(n, 0.54, 0.0, -0.01, 0.02, 0.005, 0.02) + [(0, dict(s=(-0.02, 0, -0.06), c=(-0.03, 0, 0), R=r, L=l, e=(0.9, 1.0, 3.5))), (n / 2, dict(s=(-0.03, 0, 0.06), R=at(r, 0, 0.01, 0.004), L=at(l, 0, 0.01, 0.004), e=(-0.9, 1.0, 3.5)))], loop=True, wide=0.15, stag=0.03)


@P("w_shoe", "i_shake", "Wipes his soles", tags=["dead"])
def _():
    n = 84
    lift = lambda f: [(0, 0.13, FL, 0.0, 0), (f, 0.13, FL, 0, 0), (f + 9, 0.13, 0.30, -0.04, 0.95), (f + 21, 0.13, 0.30, -0.04, 0.95), (f + 30, 0.13, FL, 0, 0)]
    reach = arm(-0.245, 0.435, -0.015, (0.2, -0.75, -0.6), (0.6, 0.55, -0.4), (-0.9, 0.0, -0.45))
    bal = arm(-0.31, 0.72, 0.09, (-0.6, 0.0, 0.8), (0.1, -0.95, 0.2), (-0.4, -0.7, -0.5))
    st = dict(B=T(0.52, -0.01, 0.06), s=(0.05, 0, 0), A=at(LOOSE, -0.03, 0.03, 0.0), e=(0, 0.8, 3))
    dn = lambda x: dict(B=T(0.49, -0.03, 0.24, 0, x * 0.10, x * 0.085), s=(0.22, 0, -x * 0.16), c=(0.06, 0, -x * 0.05), e=(-x * 0.5, 0.2, 1.2))
    return draw(n, [(0, st), (11, dict(dn(1), R=reach, L=bal)), (20, dict(dn(1), R=at(reach, -0.02, 0.02, 0.02), L=bal)), (42, st), (53, dict(dn(-1), L=reach, R=bal)), (62, dict(dn(-1), L=at(reach, -0.02, 0.02, 0.02), R=bal))], right=lift(2), left=lift(44), loop=True, knees=0.5)


@P("w_board", "i_tall", "Looks up at the scoreboard", tags=["dead"])
def _():
    n = 78
    shade = arm(-0.115, 0.985, 0.17, (0.9, 0.35, 0.1), (0.1, -0.85, 0.3), (-0.9, -0.3, 0.2))
    return draw(n, sway(n, 0.54, -0.005, -0.03, 0.022, 0.006, 0.04) + [(0, dict(s=(-0.08, -0.04, -0.06), c=(-0.10, 0, 0), R=shade, L=HIPS, e=(0.8, 2.3, 3))), (n / 2, dict(s=(-0.10, 0.04, 0.06), R=at(shade, -0.01, 0.01), L=at(HIPS, -0.01, 0.01), e=(0.3, 2.3, 3)))], loop=True, wide=0.15, stag=0.04)


@P("w_reach", "i_shake", "Stretches an arm across", tags=["dead", "sub"])
def _():
    n = 88
    a = arm(0.15, 0.80, 0.22, (0.97, 0.05, 0.2), (0.0, -0.4, -0.9), (-0.6, -0.5, 0.6))
    b = arm(-0.04, 0.74, 0.31, (0.75, 0.65, 0.0), (0.1, 0.1, -0.98), (-0.7, -0.7, 0.1))
    p = lambda k, x: {k: a, "RL"[k == "R"]: b, "B": T(0.53, 0, 0.0, x * 0.08, x * 0.03, x * 0.012), "s": (0.0, x * 0.14, 0), "c": (0, x * 0.10, 0), "e": (-x * 0.7, 1.0, 3)}
    q = dict(B=T(0.525, 0, 0.02), s=(0.02, 0, 0), c=(0, 0, 0), A=at(LOOSE, -0.02, 0.04, 0.06), e=(0, 1, 4))
    return draw(n, [(0, q), (13, p("R", 1)), (29, p("R", 1.25)), (44, q), (57, p("L", -1)), (73, p("L", -1.25))], loop=True, wide=0.15, stag=0.03)


@P("w_in", "i_shake", "Tips his neck, shoulders up and down", tags=["dead", "sub"])
def _():
    # shoulders hunched up to his ears and dropped, head over to one side and then the other
    n = 80
    hi, lo = arm(-0.33, 0.60, 0.02, (-0.45, -0.85, 0.25), (0.85, -0.4, 0.2), (-0.8, 0.25, -0.5)), arm(-0.27, 0.49, 0.02, (0.0, -0.98, 0.15), (0.95, 0, 0.1), (-0.7, 0.1, -0.7))
    b = lambda h, x: T(h, -0.008, 0.02, 0, 0.05 * x, 0.02 * x)
    return draw(n, [(0, dict(B=b(0.535, 0), s=(0.03, 0, 0), c=(0.02, 0, 0), A=lo, e=(0, 1.0, 3))), (14, dict(B=b(0.55, 1), s=(-0.06, 0, -0.14), c=(-0.10, 0, -0.14), A=hi, e=(-1.6, 1.4, 2))), (24, dict(A=at(hi, -0.02, 0.02))), (40, dict(B=b(0.535, 0), s=(0.03, 0, 0), c=(0.02, 0, 0), A=lo, e=(0, 0.9, 3))), (54, dict(B=b(0.55, -1), s=(-0.06, 0, 0.14), c=(-0.10, 0, 0.14), A=hi, e=(1.6, 1.4, 2))), (64, dict(A=at(hi, -0.02, 0.02)))], loop=True, wide=0.13, stag=0.04)


@P("w_out", "i_hips", "Coming off, blown", tags=["sub", "tired"])
def _():
    # one hand on top of his head, the other on his hip, bent back for air
    n = 72
    w = arm(-0.05, 1.105, 0.02, (0.92, -0.15, 0.1), (0.0, -0.98, 0.1), (-0.9, 0.3, 0.2))
    return draw(n, sway(n, 0.54, 0.0, -0.02, 0.028, 0.008, 0.05) + [(0, dict(s=(-0.04, 0, -0.10), c=(-0.06, 0, -0.05), L=HIPS, R=w, e=(0.7, 0.9, 3))), (n / 2, dict(s=(-0.10, 0, 0.05), c=(-0.08, 0, 0.03), R=at(w, 0.01, 0.01), L=at(HIPS, -0.01, 0.01), e=(-0.4, 1.4, 3)))], loop=True, wide=0.14, stag=0.05)


# ── on the bench (career, All modes' scene) ──────────────────────────────────
# (He is where his feet are: the seat is a quarter of his height up, its middle 0.23 of it behind them. Standing up, he is where he will walk from.)
SEAT = 0.305
BENT = dict(B=T(SEAT, -0.225, 0.42), s=(0.32, 0, 0), c=(0.15, 0, 0), e=(0, 0.75, 4))
FOOT = (0.145, FL, 0.0, 0)


def bench(n, keys, right, left, feet=(None, None), loop=False, **k):
    """keys: his body. right, left: his hands where they are in the room, not against his chest: (frame, place, fingers, palm, elbow towards)."""
    def do(m):
        for s, ks in (("n", right), ("p", left)):
            f = flip if s == "p" else (lambda v: v)
            ks = sorted(((a[0] / n if loop else a[0]), *[f(v) for v in a[1:]]) for a in ks)
            c, t = (ring, spin) if loop else (curve, turns)
            m.arm(s, c([(a[0], a[1]) for a in ks], n), t([(a[0], a[2], a[3]) for a in ks], n), c([(a[0], a[4]) for a in ks], n))
    o = draw(n, keys, right=feet[0] or [(0, *FOOT)], left=feet[1] or [(0, *FOOT)], loop=loop, balls=do, start=None, end=None, knees=0.25, **k)
    # (No ball in it.)
    return {a: b for a, b in o.items() if a not in ("ball", "grip")}


# a hand hung between his knees, its forearm along his thigh
OUTW = (-0.95, 0.42, -0.25)
hung = lambda f, x=-0.050, y=0.322, z=0.105, fw=(0.30, -0.45, 0.84): (f, (x, y, z), fw, (0.90, -0.05, -0.35), OUTW)


@P("b_sit", "i_hips", "On the bench, elbows on his knees", tags=["bench"])
def _():
    # watching it go up and down the floor: his head follows, his hands rub, one knee can't keep still
    n = 150
    look = [(0, (-1.8, 0.8, 4)), (32, (-0.6, 0.85, 4)), (62, (1.9, 0.8, 3.6)), (92, (2.1, 0.75, 3.6)), (122, (0.2, 0.85, 4))]
    body = [(0, dict(BENT, e=look[0][1])), (38, dict(B=T(SEAT, -0.225, 0.44, 0.03, 0.01, 0.010), s=(0.33, 0.02, 0.01), c=(0.14, 0.02, 0), e=look[1][1])), (74, dict(B=T(SEAT + 0.003, -0.225, 0.43, -0.04, -0.02, -0.010), s=(0.31, -0.03, 0), c=(0.12, -0.03, 0), e=look[2][1])), (112, dict(B=T(SEAT, -0.225, 0.42, 0, 0.01, 0.006), s=(0.32, 0, -0.01), c=(0.14, 0, 0), e=look[4][1]))]
    rub = [(0, 0), (8, 1), (16, -1), (24, 1), (32, -1), (42, 0), (56, 0.45), (70, -0.3), (84, 0.4), (98, -0.35), (112, 0.4), (125, -0.3), (138, 0.3)]
    r = [hung(f, y=0.322 + 0.003 * v, z=0.105 + 0.020 * v) for f, v in rub]
    l = [hung(f, x=-0.050, y=0.306 - 0.003 * v, z=0.108 - 0.020 * v) for f, v in rub]
    tap = [(0, *FOOT), (52, *FOOT)] + [(f, 0.145, FL, 0.0, 0.26 if (f // 4) % 2 else 0.03) for f in range(56, 105, 4)] + [(110, *FOOT)]
    return bench(n, body, r, l, feet=(None, tap), loop=True, live=1.0)


SIT0 = dict(BENT, e=(-1.0, 0.8, 4))


@P("b_react", "i_hips", "On the bench: claps for a basket", tags=["bench"])
def _():
    # up off his knees, three claps in front of his chest, and down on them again
    n = 50
    o = lambda f, x=-0.13, y=0.555, z=0.09: (f, (x, y, z), (0.30, 0.62, 0.72), (0.92, 0.10, -0.38), (-0.8, -0.5, -0.2))
    c = lambda f: (f, (-0.022, 0.555, 0.105), (0.10, 0.70, 0.70), (0.99, 0.0, -0.10), (-0.85, -0.5, -0.1))
    keys = [(0, SIT0), (7, dict(B=T(SEAT, -0.225, 0.02, 0, 0, 0.014), s=(0.0, 0, 0), c=(-0.06, 0, 0), e=(0, 0.95, 4))), (18, dict(B=T(SEAT, -0.225, -0.05, 0, 0, -0.014), s=(-0.06, 0, 0), c=(-0.10, 0, 0), e=(0.4, 1.0, 4))), (32, dict(B=T(SEAT, -0.225, 0.03, 0, 0, 0.012), s=(0.0, 0, 0), c=(-0.05, 0, 0), e=(0, 0.95, 4))), (n - 1, SIT0)]
    mid = [o(7), c(12), o(17), c(22), o(27), c(32), o(37, -0.10, 0.50, 0.12)]
    return bench(n, keys, [hung(0), *mid, hung(46), hung(n - 1)], [hung(0, -0.050, 0.306, 0.108), *mid, hung(46, -0.050, 0.306, 0.108), hung(n - 1, -0.050, 0.306, 0.108)], feet=([(0, *FOOT), (9, 0.145, FL, 0.0, 0.18), (36, 0.145, FL, 0.0, 0.14), (45, *FOOT)], [(0, *FOOT), (14, 0.145, FL, 0.0, 0.20), (24, 0.145, FL, 0.0, 0.05), (34, 0.145, FL, 0.0, 0.20), (43, *FOOT)]), live=1.0)


@P("b_up", "i_hips", "Gets up off the bench", tags=["bench"])
def _():
    # hands on his knees, his weight goes forward over his feet, he pushes, and is standing there with his arms down
    n = 48
    knee = lambda f, y=0.325, z=-0.005: (f, (-0.150, y, z), (0.25, -0.35, 0.90), (0.15, -0.93, -0.33), (-0.85, 0.2, -0.5))
    down = lambda f, y=0.475, z=0.02: (f, (-0.215, y, z), (0.0, -0.98, 0.18), (0.95, 0, 0.15), (-0.6, 0.0, -0.8))
    keys = [(0, SIT0), (9, dict(B=T(SEAT, -0.215, 0.62), s=(0.26, 0, 0), c=(0.06, 0, 0), e=(0, 0.6, 3))), (17, dict(B=T(0.355, -0.150, 0.70, 0.10), s=(0.20, 0, 0), c=(0.03, 0, 0), e=(0, 0.7, 3))), (27, dict(B=T(0.470, -0.050, 0.34, 0.20), s=(0.12, 0, 0), c=(0.02, 0, 0), e=(0, 0.9, 4))), (37, dict(B=T(0.532, -0.008, 0.04, 0.12), s=(0.04, 0, 0), c=(0.02, 0, 0), e=(0, 1.0, 4))), (n - 1, dict(B=T(0.535, -0.008, 0.02), s=(0.03, 0, 0), c=(0.02, 0, 0), e=(0, 1.0, 4)))]
    arm_ = [knee(8), knee(16), (24, (-0.195, 0.43, 0.06), (0.05, -0.75, 0.66), (0.75, -0.45, -0.4), (-0.8, 0.1, -0.6)), down(34), down(n - 1)]
    return bench(n, keys, [hung(0), *arm_], [hung(0, -0.050, 0.306, 0.108), *arm_], feet=([(0, *FOOT)], [(0, *FOOT), (11, *FOOT), (16, 0.14, 0.075, 0.03, 0), (21, 0.13, FL, 0.07, 0), (n - 1, 0.13, FL, 0.07, 0)]), live=0.6)


if __name__ == "__main__":
    P.write()
