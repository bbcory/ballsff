"""Defense and boards. Stances and slides that don't all look the same, contests that go up round and not across, blocks, rebounds,
hands at the ball, stumbles. Marks are those of the core move each stands in for: contests, blocks and boards leave the floor at 2, are
highest at 9, land at 17."""
from kit import *
from arcade import side

P = Pack("nba-defense")
M = [0, 2, 9, 17, 24]
LOW = dict(B=(0.40, -0.07, 0.38), s=(0.16, 0, 0), c=(0.05, 0, 0), A=READY, e=(0, 1.4, 1.8))

# ── guarding a man ──────────────────────────────────────────────────────────
HI = arm(-0.36, 0.92, 0.20, (-0.35, 0.9, 0.25), (0.2, -0.2, 0.95), (-0.55, -0.8, -0.1))
FACE = arm(-0.235, 0.97, 0.19, (-0.1, 0.93, 0.35), (0.1, -0.35, 0.93), (-0.75, -0.7, -0.05))
LANE = arm(-0.29, 0.67, 0.15, (-0.85, 0.05, 0.5), (0.3, 0.55, 0.75), (-0.3, -0.85, -0.45))
MIRROR = arm(-0.28, 0.60, 0.29, (-0.15, -0.1, 0.98), (0.35, 0.88, 0.2), (-0.7, -0.65, -0.35))


def down(n, h, keys, wide=0.235, stag=0.05, lean=0.42, z=-0.09, bob=0.012, chop=0.028, beats=2, back=0.10):
    """Down in it: seat low, feet chopping, never still."""
    k = []
    for i in range(beats * 2):
        f = n * i / (beats * 2)
        x = (0.018 if i % 4 < 2 else -0.018) if beats > 1 else 0.018 * (1 - 2 * i)
        k.append((f, dict(B=(h + (bob if i % 2 else -bob), z, lean, 0, x * 1.6, x), s=(back, 0, -x * 2), c=(0.03, 0, 0))))
    lift = lambda s: [(f, wide, FL + y, s * stag, p) for i in range(beats) for f, y, p in ((n * i / beats + (n / beats) * (0.0 if s < 0 else 0.5), 0, 0), (n * i / beats + (n / beats) * (0.25 if s < 0 else 0.75), chop, 0.2), (n * i / beats + (n / beats) * (0.5 if s < 0 else 1.0) - 0.5, 0, 0))]
    return draw(n, k + keys, right=[(f % n, *r) for f, *r in lift(-1)], left=[(f % n, *r) for f, *r in lift(1)], loop=True, knees=0.75)


@P("gd_high", "guard", "One hand in his face", tags=["guard"])
def _():
    n = 36
    return down(n, 0.385, [(0, dict(R=FACE, L=LANE, e=(0, 0.95, 4))), (n / 2, dict(R=at(FACE, -0.03, 0.05, 0.0), L=at(LANE, 0.02, 0.04, 0.02)))], lean=0.36)


@P("gd_low", "guard", "Digs at the ball", tags=["guard"])
def _():
    # one hand flicking up under it, the other arm wide behind him for balance
    n = 36
    d = arm(-0.10, 0.53, 0.37, (0.1, -0.2, 0.97), (0.3, 0.93, 0.2), (-0.85, -0.45, -0.2))
    w = arm(-0.37, 0.76, 0.0, (-0.85, 0.1, 0.35), (0.05, -0.6, 0.8), (-0.3, -0.6, -0.75))
    return down(n, 0.355, [(0, dict(R=d, L=w, e=(0, 0.6, 3))), (n / 4, dict(R=at(d, 0.02, 0.08, 0.03))), (n / 2, dict(R=d, L=at(w, 0.0, 0.05))), (n * 0.75, dict(R=at(d, 0.02, 0.08, 0.03)))], wide=0.255, lean=0.50)


@P("gd_wide", "guard", "Arms out like a net", tags=["guard", "big"])
def _():
    n = 40
    a = arm(-0.375, 0.84, 0.13, (-0.8, 0.35, 0.5), (0.15, 0.1, 0.97), (-0.3, -0.75, -0.6))
    return down(n, 0.40, [(0, dict(R=a, L=at(a, 0.01, -0.09, 0.03), e=(0, 0.95, 4))), (n / 2, dict(R=at(a, 0.01, -0.09, 0.03), L=a))], wide=0.25, lean=0.30, back=0.05)


@P("gd_chest", "guard", "Chest up, hands back", tags=["guard", "big"])
def _():
    n = 40
    a = arm(-0.33, 1.02, -0.02, (-0.35, 0.93, -0.05), (0.15, 0.05, 0.98), (-0.75, -0.6, -0.2))
    return down(n, 0.42, [(0, dict(A=a, e=(0, 0.95, 3))), (n / 2, dict(A=at(a, -0.015, 0.04, 0.0)))], wide=0.225, lean=0.16, z=-0.05, back=-0.02)


@P("gd_back", "guard", "Sits back and measures him", tags=["guard"])
def _():
    # one arm long at him, the other cocked: turned side on, a stride between his feet
    n = 44
    a = arm(-0.17, 0.83, 0.34, (0.0, 0.6, 0.8), (0.1, -0.75, 0.65), (-0.75, -0.65, 0.0))
    b = arm(-0.35, 0.74, -0.03, (-0.5, 0.75, 0.4), (0.3, -0.3, 0.9), (-0.5, -0.65, -0.6))
    return down(n, 0.39, [(0, dict(R=a, L=b, e=(0, 0.9, 4))), (n / 2, dict(R=at(a, 0.0, 0.05, -0.04), L=at(b, 0.0, 0.04, 0.03)))], wide=0.20, stag=-0.12, lean=0.26, z=-0.10)


@P("gd_slap", "guard", "Slaps the floor", tags=["guard", "once"])
def _():
    # both palms on the wood, twice, then up into it
    n = 84
    dn = arm(-0.08, 0.44, 0.39, (0.0, -0.75, 0.65), (0.0, -0.65, -0.75), (-0.9, 0.1, 0.1))
    up_ = arm(-0.33, 0.66, 0.24, (-0.3, 0.3, 0.9), (0.2, -0.75, 0.6), (-0.6, -0.7, -0.35))
    lo, md, st = (0.30, -0.12, 0.80), (0.35, -0.11, 0.60), (0.385, -0.09, 0.42)
    return draw(n, [(0, dict(B=st, s=(0.12, 0, 0), c=(0.03, 0, 0), A=up_, e=(0, 0.9, 4))), (9, dict(B=(0.42, -0.07, 0.25), s=(0.04, 0, 0), A=at(up_, -0.02, 0.18, 0.0))), (18, dict(B=lo, s=(0.34, 0, 0), c=(0.10, 0, 0), A=dn, e=(0, 0.7, 3))), (25, dict(B=md, s=(0.24, 0, 0), c=(0.06, 0, 0), A=at(dn, -0.03, 0.14, 0.0))), (32, dict(B=lo, s=(0.34, 0, 0), c=(0.10, 0, 0), A=dn)), (44, dict(B=st, s=(0.10, 0, 0), c=(0.03, 0, 0), A=up_, e=(0, 0.95, 4))), (58, dict(B=(0.395, -0.09, 0.42, 0, 0.03, 0.02), A=at(up_, -0.03, 0.04))), (70, dict(B=(0.38, -0.09, 0.42, 0, -0.03, -0.02), A=at(up_, 0.0, 0.0)))], loop=True, wide=0.275, stag=0.04, knees=1.0)


def slide(right, left, hip, lean, wide):
    keep = rim.BALL
    k = [(0.0, *right), (0.5, (right[0][0], right[0][1] + 0.05, right[0][2] + 0.01), *right[1:])]
    j = [(0.0, *left), (0.5, (left[0][0], left[0][1] - 0.04, left[0][2] + 0.01), *left[1:])]
    rim.BALL = keep
    return side(12, 1.5, hip, lean, wide, k, j)


@P("sl_low", "g_side", "Slides, arms out like a net", tags=["slide"], v=(1.5, 0))
def _():
    a = arm(-0.37, 0.90, 0.10, (-0.7, 0.6, 0.35), (0.15, 0.1, 0.97), (-0.3, -0.8, -0.5))
    return slide(a, a, 0.365, 0.40, 0.222)


@P("sl_high", "g_side", "Slides with a hand up", tags=["slide"], v=(1.5, 0))
def _():
    return slide(at(FACE, -0.02, 0.02), LANE, 0.375, 0.36, 0.222)


# ── hands up on a shooter, a body on somebody ───────────────────────────────
@P("h_tall", "h_up", "Straight up, both arms", tags=["up"])
def _():
    n = 32
    a = arm(-0.15, 1.145, 0.10, (0.0, 0.99, 0.1), (0.1, -0.1, 0.98), (-0.9, -0.2, 0.1))
    return draw(n, [(0, dict(B=(0.50, -0.03, 0.02), s=(-0.02, 0, 0), c=(-0.03, 0, 0), A=a, e=(0, 1.2, 4))), (n / 2, dict(B=(0.525, -0.015, 0.0), A=at(a, -0.01, 0.02)))], right=[(0, 0.16, FL, -0.02, 0.0), (n / 2, 0.16, FL, -0.02, 0.45)], left=[(0, 0.16, FL, 0.02, 0.0), (n / 2, 0.16, FL, 0.02, 0.45)], loop=True, knees=0.35)


@P("h_wave", "h_up", "One arm up, one out", tags=["up"])
def _():
    n = 34
    a, b = arm(-0.21, 1.12, 0.12, (0, 0.98, 0.2), (0, -0.2, 0.97), (-0.85, -0.4, 0)), arm(-0.34, 0.88, 0.13, (-0.75, 0.5, 0.4), (0.1, -0.1, 0.98), (-0.3, -0.85, -0.4))
    return down(n, 0.42, [(0, dict(R=a, L=b, e=(0, 1.2, 4))), (n / 2, dict(R=at(a, -0.05, -0.01), L=at(b, 0.0, 0.07)))], lean=0.12, z=-0.05, wide=0.21, back=0.0)


@P("h_seat", "h_box", "Sits on him, elbows wide", tags=["box", "big"])
def _():
    n = 32
    a = arm(-0.27, 0.80, 0.14, (0.2, 0.93, 0.3), (0.85, -0.2, 0.4), (-0.95, -0.1, -0.3))
    return down(n, 0.345, [(0, dict(A=a, e=(0, 1.1, 3.5))), (n / 2, dict(A=at(a, -0.02, 0.03, 0.0)))], wide=0.265, lean=0.36, z=-0.13, back=-0.06)


@P("h_wedge", "h_box", "Forearm back, hand up", tags=["box"])
def _():
    n = 32
    b = arm(-0.33, 0.70, -0.13, (-0.2, 0.75, -0.6), (-0.4, -0.2, -0.9), (-0.55, -0.6, -0.6))
    u = arm(-0.27, 1.03, 0.16, (-0.1, 0.95, 0.25), (0.1, -0.25, 0.95), (-0.8, -0.55, 0))
    return down(n, 0.375, [(0, dict(R=u, L=b, e=(0.3, 1.7, 2.4))), (n / 2, dict(R=at(u, 0, 0.04), L=at(b, 0.0, 0.03)))], wide=0.24, stag=-0.07, lean=0.26, z=-0.11, back=0.0)


# ── off the floor ───────────────────────────────────────────────────────────
def leap(keys, right, left, look=(0, 1.4, 1.6), twist=0.0, land=None, wide=0.19):
    """keys: poses while he is up (3 to 14). right, left: (out, up, forward, toes) of each foot under him at the top. It starts low, as
    if he had been guarding, and lands deep."""
    a, b = right, left
    ft = lambda k, z, j: [(0, wide, FL, z, 0), (2, wide - 0.015, FL, z, 0.8), (7, *k), (12, *k[:3], k[3] * 0.85), (15.4, wide, 0.085, z, 0.4), (17, wide + 0.012, FL, z, 0), (24, wide + 0.012, FL, z, 0)]
    up_ = [(2, dict(B=(0.53, 0.0, 0.06, twist * 0.15))), (8, dict(B=(0.562, 0, -0.02, twist))), (14, dict(B=(0.558, 0, 0.0, twist * 1.0)))]
    k = [(f, dict(p)) for f, p in up_]
    for f, p in keys:
        hit = [q for g, q in k if g == f]
        (hit[0].update(p) if hit else k.append((f, dict(p))))
    k += land or [(17, dict(B=(0.535, -0.01, 0.06, twist))), (20, dict(B=(0.385, -0.085, 0.42, twist * 0.8), s=(0.24, 0, 0), c=(0.05, 0, 0), A=OUT, e=(0, 1.2, 2.5)))]
    return draw(25, k, right=ft(a, -0.03, 0), left=ft(b, 0.03, 1), up=(2, 17), start=LOW, end=dict(B=(0.44, -0.06, 0.28, twist * 0.75), s=(0.14, 0, 0), c=(0.05, 0, 0), A=READY, e=(0, 1.0, 3)), marks=M, turn=1.0, live=0.6)


HANG, KICK, TUCK, OPEN = (0.13, 0.13, -0.13, 1.1), (0.12, 0.28, -0.26, 1.2), (0.12, 0.33, 0.17, 0.4), (0.26, 0.19, -0.04, 0.8)
# an arm on its way up: out to the side of him first, never across
RISE = arm(-0.33, 0.93, 0.19, (-0.35, 0.85, 0.35), (0.1, -0.3, 0.95), (-0.75, -0.6, -0.1))
TALL = arm(-0.14, 1.165, 0.12, (0.0, 0.97, 0.22), (0, -0.25, 0.96), (-0.88, -0.15, 0.1))
BAL = arm(-0.29, 0.70, 0.04, (-0.45, -0.15, 0.88), (0.3, -0.92, 0.1), (-0.7, -0.3, -0.75))


@P("g_late", "g_high", "Late, falls away from him", tags=["contest"])
def _():
    return leap([(4, dict(R=RISE, L=OUT)), (8, dict(B=(0.562, 0, -0.16, 0, 0.16), s=(-0.18, 0, 0.14), c=(-0.08, 0, 0.08), R=at(TALL, -0.06), L=BAL)), (14, dict(B=(0.558, 0, -0.12, 0, 0.12), s=(-0.10, 0, 0.10), R=at(TALL, -0.06, -0.02), L=BAL))], TUCK, (0.12, 0.13, 0.12, 0.4))


@P("g_long", "g_fly", "Reaches across the shot", tags=["contest", "wide"])
def _():
    a = arm(-0.06, 1.15, 0.20, (0.35, 0.88, 0.3), (0.0, -0.35, 0.93), (-0.9, 0.0, 0.2))
    return leap([(4, dict(R=RISE, L=OUT)), (8, dict(B=(0.562, 0, 0.06, 0.35, -0.22), s=(0.0, 0.18, -0.20), c=(0.0, 0.16, -0.10), R=a, L=BAL)), (14, dict(B=(0.558, 0, 0.08, 0.38, -0.16), s=(0.05, 0.18, -0.12), R=at(a, 0.02, -0.04), L=BAL))], KICK, OPEN, twist=0.35)


@P("g_turn", "g_wall", "Turns by him, arms tucked", tags=["contest", "wall"])
def _():
    a = arm(-0.17, 1.13, -0.02, (0.05, 0.98, -0.15), (0.1, 0.1, 0.98), (-0.9, 0.0, 0.25))
    return leap([(4, dict(A=RISE)), (8, dict(B=(0.562, 0, -0.10, -0.75), s=(-0.12, 0, 0), c=(-0.06, 0, 0), A=a)), (14, dict(B=(0.558, 0, -0.06, -0.9), s=(-0.06, 0, 0), A=at(a, -0.02, -0.02)))], (0.10, 0.20, -0.20, 1.15), (0.10, 0.23, -0.21, 1.15), twist=-0.8, land=[(17, dict(B=(0.535, -0.01, 0.06, -0.6))), (20, dict(B=(0.385, -0.08, 0.42, -0.35), s=(0.24, 0, 0), c=(0.05, 0, 0), A=OUT, e=(0, 1.2, 2.5)))])


@P("g_spike", "g_block", "Spikes it like a volleyball", tags=["block"])
def _():
    c = arm(-0.25, 1.09, -0.13, (-0.1, 0.85, -0.5), (0.1, 0.45, 0.88), (-0.8, 0.1, 0.35))
    d = arm(-0.07, 0.88, 0.30, (0.1, 0.0, 1.0), (0.1, -1.0, 0.0), (-0.85, -0.35, 0.0))
    aim = arm(-0.23, 1.02, 0.22, (-0.05, 0.85, 0.5), (0.2, -0.5, 0.85), (-0.8, -0.55, 0))
    return leap([(3, dict(R=RISE, L=RISE)), (6.5, dict(B=(0.562, 0, -0.18, -0.30), s=(-0.28, -0.22, 0), c=(-0.12, -0.15, 0), R=c, L=aim)), (9.5, dict(B=(0.562, 0, 0.0, 0.1), s=(0.0, 0.1, 0), R=at(TALL, 0.02))), (11.5, dict(R=arm(-0.09, 1.05, 0.29, (0.05, 0.6, 0.8), (0.05, -0.8, 0.6), (-0.86, -0.2, 0.05)))), (14, dict(B=(0.56, 0, 0.26, 0.25), s=(0.34, 0.2, 0), c=(0.12, 0.12, 0), R=d, L=BAL)), (16, dict(R=at(d, 0.06, -0.12, -0.05), L=BAL))], (0.13, 0.30, -0.24, 1.2), (0.13, 0.27, -0.22, 1.15))


@P("g_pin", "g_block", "Pins it with two hands", tags=["block", "big"])
def _():
    a = arm(-0.12, 1.15, 0.17, (0.1, 0.90, 0.4), (0.15, -0.35, 0.92), (-0.92, -0.15, 0))
    return leap([(4, dict(A=RISE)), (9, dict(B=(0.562, 0, 0.06), s=(-0.10, 0, 0), c=(-0.05, 0, 0), A=a)), (12, dict(A=at(a, 0.01, -0.01, 0.03))), (15, dict(A=arm(-0.16, 0.90, 0.29, (0.05, 0.7, 0.7), (0.3, -0.6, 0.7), (-0.9, -0.4, 0)), s=(0.12, 0, 0)))], (0.22, 0.24, 0.07, 0.6), (0.22, 0.24, 0.07, 0.6))


# rebounds
RIP = arm(-0.155, 0.80, 0.22, (0.3, 0.75, 0.55), (0.9, 0.1, -0.1), (-0.98, 0.1, -0.15))


@P("r_snatch", "r_two", "Rips it down, elbows out", tags=["board", "big"])
def _():
    a = arm(-0.10, 1.16, 0.13, (0.1, 0.93, 0.3), (0.75, -0.1, 0.55), (-0.92, 0.0, 0.1))
    return leap([(4, dict(A=RISE)), (8, dict(B=(0.562, 0, -0.06), s=(-0.12, 0, 0), c=(-0.06, 0, 0), A=a)), (10.5, dict(A=a)), (15, dict(B=(0.558, 0, 0.12), s=(0.16, 0, 0), c=(0.05, 0, 0), A=RIP))], OPEN, OPEN, look=(0, 1.8, 1.2),
        land=[(17, dict(B=(0.53, -0.01, 0.10), A=RIP)), (20, dict(B=(0.37, -0.09, 0.40, 0.25), s=(0.20, 0.2, 0), c=(0.05, 0.1, 0), A=at(RIP, 0, -0.04), e=(1.5, 0.9, 3)))], wide=0.215)


@P("r_tip", "r_one", "Tips it to himself", tags=["board"])
def _():
    a = arm(-0.10, 1.17, 0.12, (0.05, 0.98, 0.15), (0.3, 0.5, 0.8), (-0.88, 0.0, 0.15))
    return leap([(4, dict(R=RISE, L=OUT)), (8, dict(B=(0.562, 0, -0.04, 0, -0.20), s=(-0.06, 0, -0.18), c=(-0.04, 0, -0.10), R=a, L=BAL)), (11, dict(R=at(a, 0.03, -0.06, 0.03))), (14, dict(B=(0.558, 0, 0, 0, -0.10), s=(0.0, 0, -0.08), R=a, L=at(OUT, 0.04, 0.12, 0.10)))], (0.12, 0.10, -0.07, 1.0), TUCK)


@P("r_fly", "r_one", "Flies in for it", tags=["board", "run"])
def _():
    a = arm(-0.15, 1.13, 0.25, (0.05, 0.85, 0.5), (0.5, -0.3, 0.8), (-0.88, -0.2, 0.0))
    return leap([(4, dict(A=RISE)), (8, dict(B=(0.562, 0, 0.22, 0.12), s=(-0.05, 0, 0), c=(-0.03, 0, 0), R=a, L=at(a, -0.05, -0.07))), (13, dict(B=(0.558, 0, 0.14, 0.12), R=at(a, 0, -0.04), L=at(a, -0.03, -0.08)))], (0.12, 0.26, -0.34, 1.25), (0.11, 0.34, 0.22, 0.3))


@P("r_wide", "r_two", "Up over two men", tags=["board", "big"])
def _():
    a = arm(-0.22, 1.13, 0.10, (-0.15, 0.95, 0.2), (0.65, -0.1, 0.75), (-0.8, -0.4, 0.0))
    return leap([(4, dict(A=RISE)), (8, dict(B=(0.562, 0, -0.14), s=(-0.20, 0, 0), c=(-0.10, 0, 0), A=a)), (13, dict(B=(0.56, 0, -0.04), s=(-0.05, 0, 0), A=at(a, 0.10, 0.0, 0.05)))], (0.17, 0.30, 0.10, 0.5), (0.17, 0.33, 0.08, 0.55), wide=0.21)


# ── a hand at the ball ──────────────────────────────────────────────────────
def swipe(keys, feet=None, **k):
    return draw(13, keys, right=feet, start=dict(LOW, e=(0, 0.6, 2)), end=dict(LOW, e=(0, 0.8, 3)), live=0.3, **k)


@P("s_rip", "s_poke", "Up from under it", tags=["steal"])
def _():
    lo = arm(-0.20, 0.42, 0.25, (0.1, -0.2, 0.97), (0.2, 0.95, 0.2), (-0.9, 0.0, -0.4))
    hi = arm(-0.10, 0.86, 0.32, (0.2, 0.75, 0.6), (0.3, 0.6, -0.7), (-0.85, -0.5, 0.0))
    return swipe([(3, dict(B=(0.35, -0.04, 0.52, 0.12), s=(0.24, 0.1, 0), R=lo, L=OUT)), (6, dict(B=(0.42, -0.02, 0.26, 0.28), s=(0.06, 0.2, 0), c=(0, 0.1, 0), R=hi, L=BAL)), (8, dict(R=at(hi, 0.03, 0.03)))], marks=[0, 4, 5, 8, 12], wide=0.22, knees=0.7)


@P("s_lunge", "s_poke", "Lunges at it", tags=["steal"])
def _():
    a = arm(-0.10, 0.62, 0.40, (0.1, -0.15, 0.98), (0.75, -0.6, 0.1), (-0.85, -0.3, 0.0))
    return swipe([(2, dict(R=at(READY, -0.04, 0.03, -0.12))), (5, dict(B=(0.345, 0.05, 0.62, 0.35), s=(0.20, 0.22, 0), c=(0.05, 0.15, 0), R=a, L=at(BAL, 0, 0, -0.08))), (8, dict(B=(0.355, 0.04, 0.58, 0.32), R=at(a, 0.03, 0.0, -0.02), L=BAL))], [(0, 0.2, FL, -0.05, 0), (2.5, 0.17, 0.09, 0.10, 0), (5, 0.16, FL, 0.24, 0), (8, 0.16, FL, 0.24, 0), (10, 0.18, 0.08, 0.10, 0.2), (12, 0.2, FL, -0.05, 0)], marks=[0, 4, 5, 8, 12], wide=0.2, knees=0.6)


@P("s_two", "s_swipe", "Two hands in the lane", tags=["steal"])
def _():
    a = arm(-0.10, 0.80, 0.38, (0.05, 0.35, 0.93), (0.6, -0.5, 0.6), (-0.9, -0.42, 0))
    return swipe([(2, dict(A=at(READY, -0.06, 0.05, -0.05))), (5, dict(B=(0.41, 0.0, 0.44), s=(0.18, 0, 0), A=a)), (8, dict(A=at(a, 0.03, -0.05, -0.04)))], marks=[0, 3, 5, 8, 12], wide=0.23, knees=0.7)


# ── beaten ──────────────────────────────────────────────────────────────────
MILL = lambda a, r=0.33: arm(-0.22 - r * 0.6 * abs(np.cos(a)), 0.80 + r * np.sin(a), 0.02 + 0.18 * np.cos(a), (-0.6, 0.3 + 0.5 * np.sin(a), 0.6), (0.2, -0.8, 0.5), (-0.5, -0.6, -0.5))
STUN = [0, 6, 13, 20, 26]


@P("x_grab", "x_back", "Grabs at air", tags=["beaten"])
def _():
    a = arm(0.03, 0.72, 0.33, (0.75, -0.1, 0.65), (0.5, 0.1, -0.85), (-0.85, -0.4, 0.2))
    return draw(27, [(4, dict(R=at(OUT, 0, 0.10, -0.03), L=OUT)), (9, dict(B=(0.37, 0.0, 0.55, 0.45, -0.18, 0.05), s=(0.22, 0.3, -0.10), c=(0.05, 0.2, 0), R=a, L=BAL, e=(1.6, 0.8, 2))), (15, dict(B=(0.38, -0.02, 0.50, 0.55, -0.14, 0.05), R=at(a, 0.03, -0.04), L=BAL)), (21, dict(B=(0.42, -0.05, 0.28, 0.15, 0.04, 0), s=(0.12, 0, 0), A=OUT))], marks=STUN, wide=0.22, knees=0.6, start=LOW, end=LOW, turn=None)


@P("x_skate", "x_back", "Feet go from under him", tags=["beaten"])
def _():
    ft = lambda s: [(0, 0.2, FL, -s * 0.04, 0), (3, 0.2, FL, -s * 0.04, 0)] + [(f, 0.17, FL + (0.085 if (i + (s > 0)) % 2 else 0), (0.10 if (i + (s > 0)) % 2 else -0.06), 0.1 if (i + (s > 0)) % 2 else 0.45) for i, f in enumerate((6, 10, 14, 18))] + [(22, 0.21, FL, -s * 0.04, 0), (26, 0.2, FL, -s * 0.04, 0)]
    return draw(27, [(5, dict(B=(0.42, -0.10, -0.10, 0, 0.10), s=(-0.12, 0, 0.12), R=MILL(1.2), L=MILL(2.6))), (10, dict(B=(0.44, -0.12, 0.10, 0, -0.10), s=(0.04, 0, -0.12), R=MILL(2.8), L=MILL(4.2))), (15, dict(B=(0.42, -0.10, -0.06, 0, 0.08), s=(-0.08, 0, 0.10), R=MILL(4.4), L=MILL(5.8))), (20, dict(B=(0.37, -0.08, 0.46), s=(0.22, 0, 0), A=OUT))], right=ft(-1), left=ft(1), marks=STUN, start=LOW, end=LOW, knees=0.6)


@P("x_plant", "x_back", "Catches himself on a hand", tags=["beaten", "bad"])
def _():
    h = arm(-0.30, 0.37, 0.12, (-0.3, -0.75, 0.5), (0.1, -0.7, -0.7), (-0.9, 0.2, -0.3))
    return draw(27, [(4, dict(B=(0.385, -0.04, 0.32, 0, 0.24, -0.04), s=(0.10, 0, 0.22), R=OUT, L=at(OUT, 0, 0.12))), (10, dict(B=(0.30, -0.06, 0.48, -0.10, 0.42, -0.11), s=(0.20, 0, 0.32), c=(0.05, 0, 0.12), R=h, L=arm(-0.36, 1.02, 0.0, (-0.6, 0.8, 0.1), (0.1, -0.3, 0.95), (-0.6, -0.5, -0.4)), e=(0.5, 0.7, 2.5))), (15, dict(B=(0.29, -0.06, 0.48, -0.08, 0.42, -0.12), R=at(h, 0, 0.01), L=arm(-0.38, 0.95, 0.0, (-0.7, 0.7, 0.1), (0.1, -0.3, 0.95), (-0.6, -0.5, -0.4)), e=(1.0, 0.8, 2.5))), (21, dict(B=(0.37, -0.07, 0.40, 0, 0.10, -0.03), s=(0.18, 0, 0.05), A=OUT))], marks=STUN, wide=0.23, stag=0.07, start=LOW, end=LOW, knees=0.75)


@P("g_slide", "g_high", "Late closeout, one hand up, the other leg trailing", tags=["contest"])
def _():
    h = arm(-0.20, 1.13, 0.28, (-0.05, 0.92, 0.38), (0.1, -0.4, 0.9), (-0.85, -0.4, 0.05))
    l = arm(-0.42, 0.60, -0.02, (-0.8, -0.2, 0.55), (0.35, -0.8, 0.45), (-0.4, -0.5, -0.75))
    return leap([(4, dict(R=RISE, L=l)), (8, dict(B=(0.548, 0.03, 0.26, 0.20, -0.14), s=(0.06, 0.10, -0.10), c=(0.02, 0.08, -0.05), R=h, L=l)), (14, dict(B=(0.542, 0.02, 0.22, 0.18, -0.12), R=at(h, 0.02, -0.05), L=l))], (0.11, 0.14, 0.10, 0.7), (0.34, 0.09, -0.22, 0.9), twist=0.2)


@P("r_outlet", "r_two", "Two hands, turns to throw it out", tags=["board"])
def _():
    a = arm(-0.11, 1.15, 0.14, (0.08, 0.94, 0.3), (0.75, -0.1, 0.55), (-0.92, 0.0, 0.1))
    chest = arm(-0.14, 0.72, 0.22, (0.35, 0.15, 0.92), (0.9, 0.05, -0.2), (-0.85, -0.35, -0.35))
    return leap([(4, dict(A=RISE)), (8, dict(B=(0.562, 0, -0.04, 0.10), s=(-0.08, 0, 0), c=(-0.04, 0, 0), A=a)), (11, dict(A=a)), (15, dict(B=(0.558, 0, 0.08, 0.60), s=(0.10, 0.25, 0), c=(0.04, 0.18, 0), A=chest))], OPEN, HANG, look=(1.4, 1.5, 2.0),
        land=[(17, dict(B=(0.53, -0.01, 0.10, 0.90), A=chest)), (20, dict(B=(0.39, -0.08, 0.34, 1.0), s=(0.16, 0.30, 0), c=(0.04, 0.2, 0), A=chest, e=(2.0, 1.1, 2.5)))], wide=0.21)


@P("h_face2", "h_up", "Face up, staggered: one hand high, one at the ball", tags=["up"])
def _():
    n = 40
    hi = arm(-0.31, 1.06, 0.16, (-0.2, 0.93, 0.3), (0.15, -0.3, 0.94), (-0.75, -0.65, -0.1))
    dig = arm(0.02, 0.56, 0.36, (0.35, -0.1, 0.93), (0.15, 0.97, 0.15), (-0.8, -0.55, -0.2))
    return down(n, 0.415, [(0, dict(R=hi, L=dig, e=(0, 0.9, 3.5))), (n / 2, dict(R=at(hi, 0.05, -0.08, 0.04), L=at(dig, -0.06, 0.06, 0.02)))], wide=0.20, stag=0.17, lean=0.24, z=-0.02, bob=0.016, chop=0.02, beats=1)


if __name__ == "__main__":
    P.write()
