"""Before the game (16): out of the tunnel, loosening up, the huddle, the coin, the anthem. Short, and any of them can be left at
any moment. Built and tested, not shown anywhere yet: the game has no scene for them (see INFO for what each is). The two for
the tunnel are waist up, over his own run; where two men meet, both do the same, face to face."""
from two_cheer import FIST, R, REST, beat, go
from two_kit import *

MOVES, TOP, GROUND = {}, {"pgTunnel", "pgCrowd"}, set()
S, C_ = np.sin, np.cos


def move(f):
    MOVES[f.__name__] = f
    return f


HANG = two(r=(0.27, 0.56, 0.05), rf=(0.12, -0.85, 0.5), rp=(-0.9, -0.3, 0), re=(1, 0.05, -0.5))
NARROW = dict(p=(0.115, ANK, 0.01, 0, 0.2), n=(0.115, ANK, -0.01, 0, 0.2))


@move
def pgTunnel():
    # out of the dark: chest up, both fists hammering the air as he runs
    up_ = lambda x: two(r=(0.23, 1.10, 0.12), rf=(-0.1, 1, 0.1), rp=(-0.4, 0, 0.9), re=(1, 0, 0.1), b=(-0.12, 0, x), eye=(0, 1.5, 4), h=(0, 0.485, 0))
    dn = lambda x: two(r=(0.33, 0.80, 0.12), rf=(-0.05, 0.98, 0.15), rp=(-0.5, 0, 0.8), re=(1, -0.2, -0.2), b=(0.14, 0, x), eye=(0, 1.0, 4), h=(0, 0.465, 0))
    k = [(0, R(h=(0, 0.475, 0)))]
    for j in range(4):
        k += [(8 + 13 * j, {**up_(0.15 * (-1) ** j), "e": "snap"}), (14 + 13 * j, {**dn(-0.1 * (-1) ** j), "e": "io"})]
    return go(70, k + [(69, R(e="io"))], live=0.6)


@move
def pgCrowd():
    # one arm scooping the noise up out of the stands, looking up at them
    a = lambda y, z, f: dict(r=(0.36, y, z), rf=(0.5, f, 0.4), rp=(-0.3, 0.9, -0.1), re=(0.8, -0.5, -0.4))
    k = [(0, R()), (8, {**R(), **a(0.68, 0.10, -0.2), "e": "snap", "b": (0.02, 0.10, -0.40), "eye": (-3, 2.2, 3)})]
    for j in range(3):
        k += [(16 + 15 * j, {**a(1.06, 0.06, 0.8), "e": "snap", "b": (-0.12, 0.05, -0.45), "h": (0, 0.485, 0)}), (23 + 15 * j, {**a(0.70, 0.10, -0.2), "e": "io", "b": (0.05, 0.12, -0.38), "h": (0, 0.465, 0)})]
    return go(70, k + [(69, R(e="io"))], live=0.6)


@move
def pgToss():
    # an easy one: no hurry in it, up on his toes at the end
    return go(54, [(0, R()), (10, dict(e="io", h=(-0.03, 0.47, -0.05), t=(0.0, 0.06, -0.80), b=(-0.08, 0.03, -0.25), p=(0.13, ANK, 0.13, 0, 0.1), n=(0.15, ANK, -0.12, 0, 0.9), r=(0.24, 0.96, -0.06), rf=(0.1, 0.8, -0.5), rp=(0.2, 0.3, 0.9), re=(1, 0.05, -0.3), l=(0.12, 0.92, 0.28), lf=(0, 0.4, 0.9), lp=(-0.2, -0.95, 0), le=(1, 0, 0), eye=(0, 1.0, 6))), (14, dict(e="io")),
                   (21, dict(e="snap", h=(0.02, 0.51, 0.05), t=(0.16, -0.05, 0.15), b=(0.05, 0, 0.35), n=(0.15, ANK + 0.05, -0.12, 0.95, 0.5), r=(0.04, 1.02, 0.36), rf=(-0.1, 0.35, 0.9), rp=(-0.1, -0.85, 0.4), re=(1, 0.1, 0.1), l=(0.26, 0.66, -0.02), lf=(0, 0, 1), le=(0.9, 0, -0.6), eye=(0, 1.2, 6))), (30, dict(e="io", r=(0.02, 0.94, 0.38), rf=(-0.1, -0.35, 0.9))), (39, R(e="io", eye=(0, 1.2, 6))), (53, R(e="io"))])


@move
def pgShag():
    # basket under a soft one, drops it off to the side, and is ready for the next
    return go(60, [(0, R()), (10, two(e="snap", h=(0, 0.44, 0), t=(0.06, 0, 0), b=(-0.08, 0, 0), r=(0.075, 0.80, 0.30), rf=(-0.15, 0.35, 0.9), rp=(-0.25, 0.9, -0.2), re=(1, -0.5, -0.2), eye=(0, 1.9, 1.5))), (17, two(e="snap", h=(0, 0.415, -0.01), t=(0.20, 0, 0), b=(0.10, 0, 0), r=(0.085, 0.71, 0.27), rf=(-0.3, 0.3, 0.9), eye=(0, 0.7, 1.2))), (22, dict(e="io")),
                   (31, dict(e="snap", h=(0.04, 0.45, 0), t=(0.12, -0.08, 0.30), b=(0, 0, 0.25), l=(0.36, 0.72, 0.20), lf=(0.5, 0.2, 0.8), lp=(-0.2, 0.9, 0.1), le=(0.9, -0.2, -0.4), r=(0.26, 0.60, 0.10), rf=(0.1, -0.4, 0.9), rp=(-0.9, 0, 0), re=(1, 0, -0.5), eye=(2, 0.8, 2))), (42, P(READY, e="snap", h=(0, 0.44, 0), t=(0.20, 0, 0), b=(0.05, 0, 0), eye=(0, 1.0, 5))), (59, R(e="io"))])


@move
def pgQuad():
    # on one leg, heel in his hand, the other arm out to keep himself up
    n = 74
    m = draw(n, [(0, R()), (12, dict(e="io", h=(0.055, 0.505, 0), t=(0.10, 0.04, 0), b=(0, -0.05, 0), n=(0.15, ANK + 0.29, -0.21, 1.5, 0.05), l=(0.40, 0.84, 0.05), lf=(0.9, 0.2, 0.3), lp=(0, -0.95, 0), le=(0.4, -0.2, -0.9), eye=(0, 0.8, 3))), (60, dict(e="io", h=(0.055, 0.507, 0))), (n - 1, R(e="io"))], (0, 0), tight=1.0)
    f = np.arange(n)
    w = ease(np.minimum(f - 10, 60 - f) / 8)
    # wobbles, and catches himself with the free arm
    m.h[:, 0] += 0.010 * S(f * 0.30) * w
    m.q[:, I("spine")] = mul(m.q[:, I("spine")], axis(Z, 0.07 * S(f * 0.30 + 0.5) * w))
    m.q[:, I("armp")] = mul(m.q[:, I("armp")], axis(Z, 0.16 * S(f * 0.30 + 1.2) * w))
    m.legs(0.10, 0.992)
    G, W = fk(m.q, m.h)
    m.hand("n", W[:, I("footn")] + np.array([-0.035, 0.035, -0.02]), [(0, (0.3, -0.6, -0.5))], [(0, (0.8, 0.1, 0.5))], [(0, (-1.0, 0.0, 0.0))], [(0, 0), (9, 0), (15, 1), (57, 1), (64, 0), (n - 1, 0)])
    elbows(m)
    calm(m, most=0.10)
    return m.out()


@move
def pgToes():
    # feet wide, down to one shoe and then the other
    d = lambda s: dict(h=(-0.04 * s, 0.445, -0.10), t=(1.15, 0, 0.35 * s), b=(0.30, 0, 0.15 * s), eye=(0.25 * s, 0.05, 0.4))
    w = dict(p=(0.27, ANK, 0.03, 0, 0.35), n=(0.27, ANK, -0.02, 0, 0.35))
    A_ = lambda x: ((x, 0.13, 0.12), (0, -0.7, 0.7), (-0.5, -0.4, -0.7), (0.8, 0.3, -0.4))
    k = [(0, R()), (13, {**d(1), **w, **two(r=(0.40, 0.68, 0.18), rf=(0.2, -0.6, 0.7), rp=(-0.8, -0.3, 0), re=(1, 0.2, -0.4)), "e": "io", "L": (*A_(0.22), 15, 29), "R": ((-0.10, 0.17, 0.20), *A_(0)[1:], 15, 29)}), (21, dict(e="io", h=(-0.04, 0.435, -0.10))), (28, dict(e="io", h=(-0.04, 0.448, -0.10))),
         (44, {**d(-1), "e": "io", "R": (*A_(0.22), 47, 55), "L": ((-0.10, 0.17, 0.20), *A_(0)[1:], 47, 55)}), (52, dict(e="io", h=(0.04, 0.435, -0.10))), (56, dict(e="io", h=(0.04, 0.448, -0.10))), (63, two(e="io", r=(0.43, 0.80, 0.18), rf=(0.5, -0.4, 0.7))), (70, R(e="io", h=(0, 0.485, 0), t=(-0.04, 0, 0), l=(0.38, 0.66, 0.16), r=(0.38, 0.66, 0.16))), (79, R(e="io"))]
    return go(80, k, live=0.5)


@move
def pgLunge():
    # a long step, back knee nearly down, and turns his chest over the front leg
    f = two(r=(0.03, 0.83, 0.27), rf=(-0.85, 0.35, 0.2), rp=(0, 0, -1), re=(1, 0.2, 0.2))
    return go(82, [(0, R()), (13, {**f, "e": "snap", "h": (0, 0.335, 0.02), "t": (0.05, 0, 0), "b": (0, 0, 0), "p": (0.10, ANK, 0.27, 0, 0.05), "n": (0.10, ANK, -0.30, 1.0, 0.05), "eye": (0, 1.0, 4)}), (26, dict(e="io", h=(0, 0.315, 0.03), b=(0, -0.05, 0.75), eye=(3, 1.0, 1.5))), (34, dict(e="io", h=(0, 0.322, 0.03))), (48, dict(e="io", h=(0, 0.315, 0.03), b=(0, 0.05, -0.75), eye=(-3, 1.0, 1.5))), (56, dict(e="io", h=(0, 0.322, 0.03))), (66, dict(e="io", h=(0, 0.345, 0.02), b=(0, 0, 0), eye=(0, 1.0, 4))), (81, R(e="io"))], live=1.3)


@move
def pgCircles():
    # big slow circles, both arms, opposite ways
    def f(a):
        g = lambda q: (0.33 + 0.05 * abs(C_(q)), 0.82 + 0.30 * C_(q), 0.02 + 0.26 * S(q))
        h_ = lambda q: (0.45, 0.85 * C_(q), 0.85 * S(q))
        return dict(h=(0.012 * S(a), 0.485 + 0.012 * C_(a), 0), t=(0.05, 0, 0.10 * S(a)), b=(-0.05 - 0.05 * C_(a), 0, 0.20 * S(a)), r=g(a), rf=h_(a), rp=(-0.2, -0.3 * S(a), 0.9 * C_(a) + 0.2), re=(0.7, -0.2, -0.7), l=g(-a), lf=h_(-a), lp=(-0.2, 0.3 * S(a), 0.9 * C_(a) + 0.2), le=(0.7, -0.2, -0.7), eye=(0, 1.0, 5))
    return beat(80, f, 3, soft=0.5, tight=1.5, ramp=12)


@move
def pgKnees():
    # knees to his palms on the spot, quick and light
    def f(a):
        L, Q = max(0, S(a)) ** 0.8, max(0, -S(a)) ** 0.8
        return dict(h=(-0.02 * S(a), 0.495 + 0.022 * abs(S(a)), 0), t=(0.02, 0.05 * S(a), -0.12 * S(a)), b=(0.04, -0.08 * S(a), 0.18 * S(a)), p=(0.11, ANK + 0.27 * L, 0.02 + 0.10 * L ** 4, 0.4 * L ** 2, 0.12), n=(0.11, ANK + 0.27 * Q, 0.02 + 0.10 * Q ** 4, 0.4 * Q ** 2, 0.12), l=(0.15, 0.70 + 0.035 * L, 0.29), r=(0.15, 0.70 + 0.035 * Q, 0.29), lf=(-0.1, 0.0, 1), rf=(-0.1, 0.0, 1), lp=(-0.1, -1, 0), rp=(-0.1, -1, 0), le=(1, 0, -0.4), re=(1, 0, -0.4), eye=(0, 1.0, 5))
    return beat(64, f, 6, soft=0.4, tight=2.2, ramp=7)


@move
def pgLoose():
    # bounces on his toes, shakes his arms out, rolls his neck
    f = lambda a: dict(h=(0.012 * S(a / 2), 0.505 + 0.020 * abs(S(a)), 0), t=(0.08, 0.05 * S(a / 2), 0.06 * S(a / 2)), b=(0.03, -0.08 * S(a / 2), 0.05 * S(a)), p=(0.13, ANK + 0.012 + 0.030 * abs(S(a)), 0.02, 0.30 + 0.30 * abs(S(a)), 0.2), n=(0.13, ANK + 0.012 + 0.030 * abs(S(a)), -0.01, 0.30 + 0.30 * abs(S(a)), 0.2), r=(0.29 + 0.022 * S(2 * a), 0.57, 0.05), rf=(0.35 * S(2 * a), -0.85, 0.35), rp=(-0.9, -0.2, 0), re=(1, 0.05, -0.5), l=(0.29 - 0.022 * S(2 * a), 0.57, 0.05), lf=(-0.35 * S(2 * a), -0.85, 0.35), lp=(-0.9, -0.2, 0), le=(1, 0.05, -0.5), eye=(2.2 * S(a / 4), 1.0 + 0.8 * C_(a / 4), 3))
    return beat(80, f, 8, soft=0.4, tight=2.2, ramp=9)


@move
def pgRing():
    # in the ring: arms over the next men's shoulders, all swaying
    f = lambda a: dict(h=(0.045 * S(a), 0.445 + 0.010 * C_(2 * a), -0.02), t=(0.34, -0.09 * S(a), 0), b=(0.10, 0.05 * S(a), 0), p=(0.20, ANK, 0.02, 0, 0.25), n=(0.20, ANK, -0.02, 0, 0.25), **two(r=(0.41, 0.86, 0.08), rf=(0.85, -0.25, 0.4), rp=(0.1, -0.8, 0.5), re=(0.4, 0.4, -0.7)), eye=(0.5 * S(a), 0.75 + 0.1 * C_(a), 1.5))
    return beat(88, f, 3, soft=0.5, tight=1.4, ramp=12)


@move
def pgSpeech():
    # in the middle of it: turns to one lot, then the other, fist going with every word
    D = lambda y, t_, e_, h_=0.42: dict(h=(0.02 * np.sign(t_), h_, 0), t=(0.30, 0, t_), b=(0.05, 0, t_ * 0.5), r=(0.16, y, 0.27), rf=(-0.1, 0.8, 0.5), rp=(-0.7, 0, -0.6), re=(1, -0.3, 0), l=(0.26, 0.62, 0.06), eye=(e_, 0.95, 1.5))
    w = dict(p=(0.22, ANK, 0.05, 0, 0.4), n=(0.22, ANK, -0.04, 0, 0.4))
    k = [(0, R())]
    for j, (t_, e_) in enumerate(((-0.55, -2), (0.55, 2), (0.0, 0))):
        b = 8 + 24 * j
        k += [(b, {**w, **D(1.0, t_, e_, 0.445), "e": "snap"}), (b + 5, {**D(0.76, t_, e_), "e": "hit"}), (b + 10, {**D(1.0, t_, e_, 0.445), "e": "snap"}), (b + 15, {**D(0.76, t_, e_, 0.41), "e": "hit"})]
    return go(92, k + [(80, dict(e="hit", r=(0.20, 1.15, 0.12), **FIST, h=(0, 0.485, 0), t=(0.0, 0, 0), b=(-0.10, 0, 0), eye=(0, 1.3, 3))), (91, R(e="io"))], live=0.4)


@move
def pgCoin():
    # a captain at midfield: hands behind him, up on his toes and down, watches it go up and come down
    k = dict(l=(0.125, 0.52, -0.265), lf=(-0.9, -0.3, 0), lp=(0, 0.2, -1), le=(1, 0.15, -0.1), r=(0.125, 0.55, -0.265), rf=(-0.9, -0.3, 0), rp=(0, 0.2, -1), re=(1, 0.15, -0.1))
    return go(96, [(0, R()), (7, two(e="io", r=(0.31, 0.56, -0.10), rf=(0, -0.8, 0.2), rp=(-1, 0, 0), re=(1, 0.1, -0.3))), (15, {**k, "e": "io", "h": (0, 0.505, 0), "t": (0.02, 0, 0), "b": (-0.05, 0, 0), "p": (0.15, ANK, 0.01, 0, 0.3), "n": (0.15, ANK, -0.01, 0, 0.3), "eye": (0, 0.9, 1.5)}), (34, dict(e="snap", h=(0, 0.51, 0), b=(-0.12, 0, 0), eye=(0, 2.6, 1.2))), (44, dict(e="io", h=(0.01, 0.505, 0))), (54, dict(e="snap", h=(0, 0.485, 0), t=(0.22, 0, 0), b=(0.14, 0, 0), eye=(0, 0.05, 0.9))), (66, dict(e="io", h=(-0.01, 0.49, 0))), (76, dict(e="io", h=(0, 0.505, 0), t=(0.02, 0, 0), b=(-0.05, 0, 0), eye=(0, 0.95, 3))), (86, two(e="io", r=(0.31, 0.56, -0.10), rf=(0, -0.8, 0.2), rp=(-1, 0, 0), re=(0.8, 0.1, -0.6))), (95, R(e="io"))], live=1.2)


@move
def pgAnthem():
    # hand on his heart, feet together, only his breath moving
    return go(120, [(0, R()), (16, {**NARROW, "e": "io", "h": (0, 0.525, 0), "t": (0.0, 0, 0), "b": (-0.04, 0, 0), "r": (-0.035, 0.745, 0.18), "rf": (-0.85, 0.5, 0.0), "rp": (0, 0, -1), "re": (1, -0.45, 0.1), "l": (0.215, 0.545, 0.03), "lf": (0, -1, 0.1), "lp": (-1, 0, 0), "le": (0.8, 0, -0.6), "eye": (0.3, 1.5, 5)}), (56, dict(e="io", eye=(-0.2, 1.55, 5))), (100, dict(e="io", eye=(0.2, 1.45, 5))), (119, R(e="io"))], live=1.5, touch=("n",))


@move
def pgLine():
    # down the line of his own men, slapping hands both sides, waist high
    k = [(0, R())]
    for j in range(5):
        s = (-1) ** j
        o, i = ("r", "l") if s > 0 else ("l", "r")
        k += [(8 + 13 * j, {"e": "snap", "h": (-0.03 * s, 0.455, 0), "t": (0.14, 0.08 * s, -0.25 * s), "b": (0, 0.05 * s, -0.20 * s), o: (0.37, 0.80, 0.19), o + "f": (0.45, 0.5, 0.75), o + "p": (0.3, 0.2, 0.9), o + "e": (0.8, -0.2, -0.5), i: (0.27, 0.62, 0.05), i + "f": (0.1, -0.3, 0.9), i + "p": (-0.9, -0.2, 0), i + "e": (1, 0, -0.5), "eye": (-2 * s, 1.0, 2.5)}), (13 + 13 * j, {"e": "hit", o: (0.40, 0.745, 0.13), "h": (-0.03 * s, 0.44, 0)})]
    return go(80, k + [(79, R(e="io"))], live=0.5)


@move
def pgBuckle():
    # does his chin strap up, slaps the helmet with both hands, twice: ready
    c = two(r=(0.115, 0.875, 0.125), rf=(-0.45, 0.85, 0.1), rp=(-0.85, -0.2, -0.3), re=(1, -0.6, 0.1))
    s_ = lambda x: two(r=(x, 1.0, 0.045), rf=(-0.35, 0.92, 0), rp=(-0.95, -0.2, 0), re=(1, 0.1, 0.05))
    return go(68, [(0, R()), (9, {**c, "e": "snap", "h": (0, 0.465, 0), "t": (0.12, 0, 0), "b": (0.10, 0, 0), "eye": (0, 0.75, 2)}), (15, two(e="io", r=(0.125, 0.89, 0.11), h=(0, 0.47, 0))), (21, two(e="snap", r=(0.112, 0.87, 0.13), h=(0, 0.46, 0))), (29, {**s_(0.25), "e": "snap", "h": (0, 0.48, 0), "b": (-0.05, 0, 0), "eye": (0, 1.0, 4)}), (33, {**s_(0.155), "e": "hit", "h": (0, 0.45, 0), "b": (0.08, 0, 0)}), (38, {**s_(0.25), "e": "snap", "h": (0, 0.48, 0), "b": (-0.05, 0, 0)}), (42, {**s_(0.155), "e": "hit", "h": (0, 0.44, 0), "b": (0.10, 0, 0)}),
                   (50, two(e="hit", h=(0, 0.43, 0.01), t=(0.24, 0, 0), b=(-0.05, 0, 0), r=(0.29, 0.78, 0.20), rf=(-0.1, 0.9, 0.4), rp=(-0.6, 0, -0.7), re=(1, -0.1, 0), eye=(0, 0.95, 4))), (57, dict(e="io")), (67, R(e="io"))], live=0.5)


INFO = dict(
    pgTunnel=("clPump", "Tunnel: fists going as he runs out"), pgCrowd=("clPump", "Tunnel: more noise"), pgToss=("gsPoint", "Warm-up: easy throw"), pgShag=("gsClap", "Warm-up: catches a soft one"),
    pgQuad=("idStand", "Stretch: heel in his hand"), pgToes=("idKnees", "Stretch: down to his shoes"), pgLunge=("idStand", "Stretch: lunge and turn"), pgCircles=("idStand", "Stretch: arm circles"),
    pgKnees=("clKnees", "Warm-up: high knees"), pgLoose=("idStand", "Warm-up: bounces and shakes out"), pgRing=("idHips", "Huddle: arms round each other"), pgSpeech=("gsCall", "Huddle: the talker in the middle"),
    pgCoin=("idHips", "Coin toss: watches it go up"), pgAnthem=("idStand", "Anthem: hand on his heart"), pgLine=("gsClap", "Down the line: slaps hands"), pgBuckle=("gsSignal", "Straps up, slaps his helmet"),
)
