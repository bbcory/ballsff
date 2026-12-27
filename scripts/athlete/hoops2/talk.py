"""Pack nba-talk: people who talk to each other (career's story). Ways of standing and sitting that go round, and three things done with the arms; everything the
head does by itself (a nod, a no, a look away) is laid over whichever of them it is (src/components/rebuild/athlete/talk.ts). Every one of them can follow on every other.
  python scripts/athlete/hoops2/talk.py"""
from kit import *

P = Pack("nba-talk")
T = lambda h=0.54, z=-0.01, b=0.01, y=0, t=0, x=0: (h, z, b, y, t, x)
LOOKS = (0, 1.0, 4)
# standing there with nothing to do: arms down, his weight a little on one leg
DOWN = arm(-0.262, 0.475, 0.035, (0.02, -0.96, 0.28), (0.97, 0.0, 0.1), (-0.75, 0.1, -0.65))
EASY = dict(B=T(), s=(0.0, 0, 0), c=(-0.02, 0, 0), A=DOWN, e=LOOKS)


def shift(n, x=0.018, y=0.05, h=0.54, lean=0.0):
    """His weight goes over to one leg, stays there, and comes back. Slow: nobody rocks who is listening."""
    a = lambda k: dict(B=T(h - 0.004 * abs(k), -0.01, 0.01 + lean, y * k, 0.045 * k, x * k), s=(0.01, -y * 0.6 * k, -0.055 * k), c=(-0.02, -y * 0.3 * k, -0.02 * k))
    return [(0, a(1)), (n * 0.30, a(0.85)), (n * 0.46, a(-0.8)), (n * 0.78, a(-1)), (n * 0.93, a(0.7))]


stand = lambda n, keys, **k: draw(n, keys, loop=True, wide=0.13, stag=0.035, knees=0.3, look=0.8, **k)


@P("tl_easy", "idle", "Listens: arms down, weight from one leg to the other", tags=["talk"])
def _():
    n = 126
    return stand(n, shift(n) + [(0, dict(A=DOWN, e=LOOKS)), (n * 0.46, dict(R=at(DOWN, 0.012, 0.006, 0.02), L=at(DOWN, -0.008, 0.0, -0.01)))])


@P("tl_folded", "i_tall", "Arms crossed", tags=["talk"])
def _():
    n = 120
    r = arm(0.075, 0.700, 0.185, (0.92, 0.30, -0.15), (0.05, -0.1, -0.98), (-0.75, -0.6, 0.3))
    l = arm(0.045, 0.645, 0.225, (0.92, 0.10, -0.1), (0.05, 0.0, -0.98), (-0.75, -0.6, 0.25))
    return stand(n, shift(n, 0.020, 0.06, lean=-0.02) + [(0, dict(R=r, L=l, e=LOOKS)), (n / 2, dict(R=at(r, 0, 0.008, 0.004), L=at(l, 0, 0.008, 0.004)))])


@P("tl_hips", "i_hips", "Hands on his hips", tags=["talk"])
def _():
    n = 114
    return stand(n, shift(n, 0.024, 0.07, 0.542, -0.02) + [(0, dict(A=HIPS, e=LOOKS)), (n / 2, dict(A=at(HIPS, -0.006, 0.006)))])


@P("tl_phone", "i_tall", "Looks at his phone", tags=["talk"], hands="open")
def _():
    # held in his right hand in front of his chest, the other thumb goes over it, his head is down in it
    n = 108
    r = arm(-0.075, 0.700, 0.245, (0.35, 0.62, 0.70), (0.10, 0.70, -0.70), (-0.75, -0.65, -0.1))
    l = arm(-0.045, 0.655, 0.275, (0.55, 0.45, 0.70), (0.15, 0.65, -0.74), (-0.75, -0.65, -0.1))
    tap = [(f, dict(L=at(l, 0.0, 0.012 if k % 2 else 0.0, -0.006 if k % 2 else 0.0))) for k, f in enumerate((0, 9, 17, 26, 34, 52, 61, 69, 78, 87))]
    return stand(n, shift(n, 0.014, 0.03, 0.535, 0.02) + tap + [(0, dict(R=r, e=(-0.06, 0.62, 0.42))), (n / 2, dict(R=at(r, 0, 0.004), e=(-0.03, 0.64, 0.42)))])


@P("tl_shrug", "e_shrug", "Shrugs: how would I know", tags=["talk"], hands="open")
def _():
    n = 36
    up = arm(-0.345, 0.745, 0.130, (-0.80, 0.25, 0.54), (0.15, 0.95, 0.25), (-0.25, -0.90, -0.35))
    return draw(n, [(5, dict(B=T(0.533, -0.01, 0.03), A=at(DOWN, -0.01, 0.05, 0.05))), (11, dict(B=T(0.546, -0.015, -0.02, 0, 0.03), s=(-0.02, 0, 0.03), c=(-0.05, 0, 0.03), A=at(up, 0.0, 0.03), e=(0, 1.05, 3))), (20, dict(B=T(0.544, -0.015, -0.02, 0, 0.03), s=(-0.02, 0, 0.03), c=(-0.05, 0, 0.03), A=up)), (28, dict(B=T(0.537), A=at(DOWN, -0.02, 0.05, 0.04)))], start=EASY, end=EASY, wide=0.13, stag=0.035, knees=0.3, look=0.8)


@P("tl_open", "i_talk", "Explains it with one hand", tags=["talk"], hands="open")
def _():
    n = 54
    a = arm(-0.150, 0.640, 0.270, (0.05, 0.30, 0.95), (0.95, 0.15, -0.1), (-0.80, -0.60, -0.1))
    over = arm(-0.185, 0.610, 0.275, (0.00, 0.10, 0.99), (0.30, 0.94, -0.1), (-0.75, -0.65, -0.1))
    lean = lambda k: dict(B=T(0.537, 0.004, 0.05, 0.05 * k), s=(0.05, 0.05 * k, 0))
    return draw(n, [(9, dict(lean(1), R=a)), (14, dict(R=at(a, 0, -0.045, 0.012))), (20, dict(R=at(a, 0, 0.018))), (25, dict(R=at(a, 0, -0.045, 0.012))), (34, dict(lean(-0.6), R=over)), (40, dict(R=at(over, -0.01, -0.012))), (47, dict(R=at(DOWN, -0.01, 0.06, 0.08)))], start=EASY, end=EASY, wide=0.13, stag=0.035, knees=0.3, look=0.8)


# ── on a bench: he is where his feet are, the seat a quarter of his height up and its middle 0.23 of it behind them (offball.py has it so) ──
SEAT, FOOT = 0.305, (0.145, FL, 0.0, 0)
OUTW = (-0.95, 0.42, -0.25)
hung = lambda f, x=-0.050, y=0.322, z=0.105, fw=(0.30, -0.45, 0.84): (f, (x, y, z), fw, (0.90, -0.05, -0.35), OUTW)
thigh = lambda f, x=-0.135, y=0.352, z=-0.055: (f, (x, y, z), (0.20, -0.20, 0.96), (0.12, -0.97, -0.18), (-0.85, 0.1, -0.55))
UPRIGHT = dict(B=T(SEAT, -0.225, 0.06), s=(0.06, 0, 0), c=(0.0, 0, 0), e=LOOKS)
BENT = dict(B=T(SEAT, -0.225, 0.44), s=(0.34, 0, 0), c=(0.17, 0, 0), e=(0, 0.25, 0.75))


def bench(n, keys, right, left, feet=(None, None), loop=False, **k):
    def do(m):
        for s, ks in (("n", right), ("p", left)):
            f = flip if s == "p" else (lambda v: v)
            ks = sorted(((a[0] / n if loop else a[0]), *[f(v) for v in a[1:]]) for a in ks)
            c, t = (ring, spin) if loop else (curve, turns)
            m.arm(s, c([(a[0], a[1]) for a in ks], n), t([(a[0], a[2], a[3]) for a in ks], n), c([(a[0], a[4]) for a in ks], n))
    o = draw(n, keys, right=feet[0] or [(0, *FOOT)], left=feet[1] or [(0, *FOOT)], loop=loop, balls=do, start=None, end=None, knees=0.25, look=0.8, **k)
    return {a: b for a, b in o.items() if a not in ("ball", "grip")}


@P("tl_sit", "i_hips", "Sits there and listens, hands on his thighs", tags=["talk", "bench"])
def _():
    n = 132
    b = lambda k: dict(B=T(SEAT + 0.001 * k, -0.225, 0.06 + 0.02 * k, 0.03 * k, 0.0, 0.006 * k), s=(0.06 + 0.02 * k, -0.02 * k, 0), c=(0.0, -0.02 * k, 0), e=LOOKS)
    return bench(n, [(0, b(1)), (40, b(0.6)), (66, b(-0.8)), (104, b(-1))], [thigh(0), thigh(66, z=-0.047)], [thigh(0, z=-0.048), thigh(66)], loop=True)


@P("tl_towel", "i_hips", "Sits bent over, a towel over his head", tags=["talk", "bench"])
def _():
    n = 138
    tap = [(0, *FOOT), (40, *FOOT)] + [(f, 0.145, FL, 0.0, 0.22 if (f // 5) % 2 else 0.03) for f in range(45, 126, 5)] + [(131, *FOOT)]
    b = lambda k: dict(BENT, B=T(SEAT + 0.003 * k, -0.225, 0.44 + 0.035 * k, 0.03 * k, 0, 0.006 * k), s=(0.34 + 0.03 * k, -0.02 * k, 0), c=(0.17 + 0.03 * k, -0.02 * k, 0))
    return bench(n, [(0, b(1)), (34, b(-0.8)), (69, b(0.8)), (103, b(-1))], [hung(0), hung(70, z=0.112)], [hung(0, -0.050, 0.306, 0.108), hung(70, -0.050, 0.306, 0.100)], feet=(None, tap), loop=True)


@P("tl_down", "i_hips", "Sits down on the bench behind him", tags=["talk", "bench"])
def _():
    n = 40
    dn = lambda f, y=0.475, z=0.035: (f, (-0.250, y, z), (0.0, -0.97, 0.24), (0.97, 0, 0.1), (-0.7, 0.1, -0.7))
    keys = [(0, dict(EASY)), (8, dict(B=T(0.515, -0.05, 0.28), s=(0.12, 0, 0), c=(0.03, 0, 0), e=(0, 0.8, 3.5))), (18, dict(B=T(0.385, -0.165, 0.55), s=(0.16, 0, 0), c=(0.03, 0, 0), e=(0, 0.7, 3.5))), (25, dict(B=T(SEAT, -0.225, 0.34), s=(0.12, 0, 0), c=(0.0, 0, 0), e=(0, 0.85, 4))), (n - 1, dict(UPRIGHT))]
    keys = [(f, {k: v for k, v in p.items() if k != "A"}) for f, p in keys]
    a = [dn(0), dn(7, 0.45, 0.06), (17, (-0.165, 0.375, 0.03), (0.15, -0.45, 0.88), (0.2, -0.9, -0.35), (-0.85, 0.15, -0.5)), thigh(26), thigh(n - 1)]
    return bench(n, keys, a, a, feet=([(0, 0.13, FL, -0.035, 0), (5, 0.13, FL, -0.035, 0), (9, 0.14, 0.07, -0.02, 0), (13, *FOOT)], [(0, 0.13, FL, 0.035, 0), (13, 0.13, FL, 0.035, 0), (17, 0.14, 0.065, 0.02, 0), (21, *FOOT)]), live=0.5)



# ── his seat before a game (career): the towel comes off, a shoe is laced, the coach stops by ──
@P("tl_off", "i_hips", "Pulls the towel off his head and lays it beside him", tags=["bench"])
def _():
    # his right hand goes up to it, takes it over his head and down, and puts it on the bench; he comes up with it
    n = 45
    low = dict(BENT, B=T(SEAT, -0.225, 0.44), s=(0.34, 0, 0), c=(0.17, 0, 0))
    keys = [(0, low), (9, dict(low, B=T(SEAT, -0.225, 0.40))), (19, dict(B=T(SEAT, -0.225, 0.20, -0.04), s=(0.16, -0.06, 0), c=(0.06, -0.04, 0), e=(0, 0.6, 2))), (29, dict(B=T(SEAT, -0.225, 0.10, -0.10), s=(0.08, -0.14, -0.05), c=(0.0, -0.08, -0.02), e=(-0.6, 0.6, 1.5))), (n - 1, dict(UPRIGHT))]
    r = [hung(0), (9, (-0.105, 0.640, 0.060), (0.30, 0.80, 0.52), (0.72, -0.30, -0.62), (-0.90, 0.10, 0.2)), (12, (-0.080, 0.690, 0.075), (0.45, 0.72, 0.52), (0.55, -0.45, -0.70), (-0.90, 0.20, 0.2)), (20, (-0.160, 0.610, 0.170), (0.05, 0.10, 0.99), (0.55, -0.80, 0.05), (-0.85, -0.40, -0.2)), (30, (-0.315, 0.370, -0.120), (-0.15, -0.55, 0.82), (0.20, -0.82, -0.52), (-0.80, 0.30, -0.5)), (34, (-0.315, 0.345, -0.125), (-0.10, -0.40, 0.91), (0.15, -0.90, -0.40), (-0.80, 0.30, -0.5)), thigh(n - 1)]
    return bench(n, keys, r, [hung(0, -0.050, 0.306, 0.108), hung(8, -0.060, 0.310, 0.100), thigh(22), thigh(n - 1)], live=0.6)


@P("tl_lace", "i_hips", "Laces his right shoe", tags=["bench"])
def _():
    # down over it, two pulls, over and through, and one last tug before he sits up again
    n = 78
    deep = lambda b, y=0.0: dict(B=T(SEAT, -0.215, b, 0.16 + y, 0.0), s=(0.44, 0.12, 0.02), c=(0.26, 0.08, 0), e=(-0.145, 0.05, 0.10))
    keys = [(0, dict(UPRIGHT)), (3, dict(UPRIGHT)), (14, deep(0.66)), (22, deep(0.62, 0.02)), (30, deep(0.67)), (39, deep(0.63, -0.02)), (50, deep(0.67)), (59, deep(0.60)), (n - 1, dict(UPRIGHT))]
    r = lambda f, o=0.0, y=0.0, z=0.0: (f, (-0.180 - o, 0.118 + y, 0.040 + z), (0.42, -0.55, 0.72), (0.86, 0.10, -0.42), (-0.85, 0.45, -0.25))
    l = lambda f, o=0.0, y=0.0, z=0.0: (f, (0.095 - o, 0.118 + y, 0.050 + z), (0.25, -0.60, 0.76), (0.92, 0.05, -0.36), (-0.55, 0.75, -0.25))
    # (Out round his knee, not through it.)
    over = lambda f, up=0.0: (f, (-0.300, 0.300 + up, 0.080 - up * 0.6), (0.25, -0.62, 0.74), (0.80, -0.35, -0.48), (-0.92, 0.25, -0.3))
    path = [(15, 0, 0, 0), (21, 0.045, 0.055, 0), (28, 0, 0, 0), (36, 0.045, 0.060, -0.01), (43, 0.005, 0.015, 0.02), (50, -0.012, 0, 0.01), (57, 0.055, 0.050, 0), (62, 0.02, 0.03, 0)]
    return bench(n, keys, [thigh(0), over(4, 0.09), over(9), *[r(*p) for p in path], over(68), over(72, 0.09), thigh(n - 1)], [thigh(0), *[l(*p) for p in path], thigh(n - 1)], live=0.5)


@P("tl_pat", "i_talk", "Stops by somebody who sits: a hand on his shoulder, one word, on he goes", tags=["talk"])
def _():
    # leans down to him, his hand comes down on the shoulder twice, and he straightens up
    n = 54
    on = arm(-0.105, 0.600, 0.330, (0.10, -0.25, 0.96), (0.15, -0.95, -0.25), (-0.80, -0.45, -0.3))
    knee = arm(-0.150, 0.400, 0.120, (0.15, -0.55, 0.82), (0.10, -0.85, -0.52), (-0.88, 0.0, -0.45))
    lean = lambda k: dict(B=T(0.530 - 0.030 * k, -0.02 - 0.03 * k, 0.05 + 0.34 * k, 0.08 * k), s=(0.16 * k, 0.05 * k, 0), c=(0.06 * k, 0, 0), e=(-0.1, 0.62, 0.8))
    return draw(n, [(9, dict(lean(0.8), R=at(on, 0, 0.09, -0.02))), (14, dict(lean(1), R=on, L=knee)), (18, dict(R=at(on, 0, 0.045))), (22, dict(R=on)), (36, dict(lean(0.95), R=at(on, 0, 0.002), L=knee)), (44, dict(lean(0.35), R=at(on, -0.05, 0.03, -0.10)))], start=EASY, end=EASY, wide=0.13, stag=0.035, knees=0.3, look=0.8)

if __name__ == "__main__":
    P.write()
