"""Pack nfl-bump: two men up for one ball, and what the touch does to each (BB Players/FREE-FOOTBALL.md).
In the air nobody shares a clock: a bump is what ONE man does in HIS jump, from the moment he is touched (frame 0). His hips stay at HANG and his feet hang:
how high he is, is the game's, so it fits whatever part of his jump he is in, and the grass may cut it off at any frame.
On the grass (ad…) frame 0 is the first foot down. Only there are two men drawn together (…b), as in a tackle: hits.py."""
from act import *
from hits import *

MOVES = {}
HANG = 0.50
UP = dict(h=(0, HANG, 0), t=(0.02, 0, 0), b=(-0.06, 0, 0), l=(0.10, 1.10, 0.20), r=(0.10, 1.10, 0.20), lf=(0, 0.97, 0.2), rf=(0, 0.97, 0.2), lp=(-0.3, 0, 0.95), rp=(-0.3, 0, 0.95), le=(0.9, 0, 0.1), re=(0.9, 0, 0.1), eye=(0, 2.2, 1.6))
# Coming down: arms out for balance, knees giving, looking for the grass.
FALLS = dict(h=(0, HANG, 0), t=(0.16, 0, 0), b=(0.04, 0, 0), l=(0.36, 0.78, 0.12), r=(0.36, 0.78, 0.12), lf=(0.6, 0.2, 0.6), rf=(0.6, 0.2, 0.6), lp=(0, -0.9, 0.3), rp=(0, -0.9, 0.3), le=(0.5, -0.5, -0.6), re=(0.5, -0.5, -0.6), eye=(0, 0.3, 2))


def one(like, name, **kind):
    def add(f):
        f.__dict__.update(kind)
        MOVES[f.__name__] = (f, like, name)
        return f
    return add


def rests(like, name, **kind):
    """Drawn and good, but nothing in the game asks for it: not in the pack (football's packs may be 1.5 MB together). To have it back, say `one` again."""
    return lambda f: f


def air(n, keys, p, q, tight=1.2):
    """Legs hanging where p (left) and q (right) say, from his hips' place: nothing is on the grass."""
    leg = lambda k, x: [(f, (x * a, y, z)) for f, a, y, z in k]
    al = [(0, 1), (n - 1, 1)]
    return act(n, keys, vel=(0.0, 0.0), plan=[], every=9, tight=tight, feet=[("p", leg(p, 1), [(0, 0.8), (n - 1, 0.5)], 0, al), ("n", leg(q, -1), [(0, 0.8), (n - 1, 0.5)], 0, al)]).out()


# ── in the air ──────────────────────────────────────────────────────────────
@one("ctJump", "Bumped in the air from his left: his middle goes, legs and head stay behind, one hand still up")
def abSide():
    n = 20
    return air(n, [(0, UP), (3, dict(e="hit", h=(-0.09, HANG, 0), t=(0.10, 0.34, -0.30), b=(0.04, 0.20, -0.16), l=(0.40, 0.92, 0.10), lf=(0.75, 0.6, 0.1), lp=(0, -0.7, 0.7), le=(0.5, -0.7, -0.4), r=(0.06, 1.12, 0.22), eye=(-0.5, 1.8, 1.6))),
                   (9, dict(e="io", h=(-0.05, HANG, 0), t=(0.12, 0.22, -0.42), b=(0.05, 0.12, -0.20), l=(0.45, 0.74, 0.04), lf=(0.85, 0.1, 0.3), r=(0.20, 1.04, 0.20)))
                   , (n - 1, dict(FALLS, e="io", t=(0.18, 0.06, -0.20)))],
               [(0, 0.09, 0.10, -0.06), (3, 0.24, 0.13, -0.05), (8, 0.36, 0.17, -0.02), (14, 0.22, 0.10, 0.02), (n - 1, 0.13, 0.07, 0.04)], [(0, 0.09, 0.16, -0.12), (3, -0.03, 0.17, -0.12), (8, -0.10, 0.22, -0.10), (14, 0.06, 0.13, -0.02), (n - 1, 0.13, 0.08, 0.0)])


@one("ctClimb", "Bumped in the air from behind: bent like a bow, chest out, arms thrown up and apart, heels behind him")
def abBack():
    n = 20
    return air(n, [(0, UP), (6, dict(e="io", h=(0, HANG, 0.08), t=(-0.16, 0, 0), b=(-0.26, 0, 0), l=(0.31, 1.00, 0.10), r=(0.29, 1.02, 0.11), lf=(0.55, 0.8, 0.1), rf=(0.5, 0.82, 0.1), lp=(0, -0.3, 0.95), rp=(0, -0.3, 0.95), le=(0.9, 0, 0.15), re=(0.9, 0, 0.15), eye=(0, 2.6, 0.6))),
                   (12, dict(e="io", h=(0, HANG, 0.05), t=(0.10, 0, 0.06), b=(-0.12, 0, 0), l=(0.42, 0.84, 0.12), r=(0.40, 0.88, 0.14), lf=(0.75, 0.5, 0.3), rf=(0.6, 0.6, 0.35), lp=(0, -0.6, 0.7), rp=(0, -0.6, 0.7), le=(0.75, -0.3, -0.2), re=(0.75, -0.3, -0.2), eye=(0, 1.0, 2))), (n - 1, dict(FALLS, e="io", t=(0.10, 0, 0), l=(0.36, 0.71, 0.02), r=(0.36, 0.71, 0.02)))],
               [(0, 0.09, 0.10, -0.06), (4, 0.10, 0.18, -0.24), (8, 0.11, 0.24, -0.33), (14, 0.12, 0.15, -0.12), (n - 1, 0.12, 0.07, 0.03)], [(0, 0.09, 0.16, -0.12), (4, 0.10, 0.23, -0.27), (8, 0.11, 0.30, -0.33), (14, 0.12, 0.18, -0.16), (n - 1, 0.13, 0.08, -0.02)], tight=0.95)


@one("ctJump", "Bumped in the air from the front: folded round it, seat back, arms and feet left out ahead of him")
def abFront():
    n = 20
    return air(n, [(0, UP), (3, dict(e="hit", h=(0, HANG, -0.09), t=(0.46, 0, 0), b=(0.24, 0, 0), l=(0.17, 0.92, 0.42), r=(0.14, 0.96, 0.42), lf=(0, 0.4, 0.9), rf=(0, 0.5, 0.86), lp=(-0.3, -0.9, 0.2), rp=(-0.3, -0.9, 0.2), le=(0.8, -0.5, -0.2), re=(0.8, -0.5, -0.2), eye=(0, 1.0, 1.4))),
                   (9, dict(e="io", h=(0, HANG, -0.06), t=(0.12, 0, 0.10), b=(0.04, 0, 0), l=(0.38, 0.84, 0.22), r=(0.36, 0.88, 0.22), lf=(0.6, 0.4, 0.6), rf=(0.6, 0.5, 0.6), eye=(0, 0.8, 2))), (n - 1, dict(FALLS, e="io", t=(-0.02, 0, 0), l=(0.38, 0.72, -0.02), r=(0.38, 0.72, -0.02)))],
               [(0, 0.09, 0.10, -0.06), (3, 0.10, 0.16, 0.14), (8, 0.12, 0.23, 0.27), (14, 0.12, 0.14, 0.17), (n - 1, 0.12, 0.07, 0.10)], [(0, 0.09, 0.16, -0.12), (3, 0.10, 0.17, 0.08), (8, 0.12, 0.28, 0.22), (14, 0.12, 0.17, 0.14), (n - 1, 0.13, 0.08, 0.06)])


# ── down, alone, after a touch ──────────────────────────────────────────────
@one("miss2", "Down off balance: one foot first, two wide steps sideways after himself, a hand to the grass, and he runs on")
def adStumble():
    # (Touched from his left: he goes to his right.)
    n = 28
    return act(n, [(0, dict(FALLS, h=(-0.04, 0.485, 0), t=(0.18, 0.06, -0.20))), (4, dict(e="hit", h=(-0.08, 0.40, 0.03), t=(0.46, 0.20, -0.35), b=(0.14, 0.05, -0.10), l=(0.46, 0.80, 0.02), lf=(0.8, 0.4, 0), r=(0.34, 0.44, 0.24), rf=(0.4, -0.7, 0.5), rp=(0, -0.6, 0.8), eye=(-1, 0.1, 1.5))),
                   (9, dict(e="io", h=(-0.08, 0.35, 0.04), t=(0.78, 0.18, -0.30), b=(0.16, 0.04, -0.10), l=(0.48, 0.72, -0.02), r=(0.32, 0.24, 0.30), rf=(0.2, -0.9, 0.35), rp=(0, -0.3, 0.95), re=(0.7, 0, -0.7), eye=(-0.6, 0.2, 2))), (16, dict(e="io", h=(-0.02, 0.42, 0.02), t=(0.55, 0.05, -0.05), b=(0.12, 0, 0), l=(0.34, 0.66, 0.10), r=(0.30, 0.52, 0.16), eye=(0, 0.8, 4))),
                   (n - 1, dict(h=(0, 0.49, 0.02), t=(0.40, 0, 0), b=(0.12, 0, 0), l=(0.20, 0.72, 0.20), r=(0.22, 0.66, -0.12), lf=(-0.2, 0.6, 0.7), rf=(0, -0.5, 0.7), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), le=(0.6, -0.6, -0.6), re=(0.6, -0.3, -0.8), eye=(0, 0.9, 5), e="io"))],
               vel=([(0, 0.9), (8, 0.9), (16, 1.3), (n - 1, 2.0)], [(0, -0.7), (7, -0.7), (13, -0.15), (n - 1, 0)]), plan=[("n", -1, 5, 0.18, 0.02), ("p", 4, 10, 0.12, 0.04), ("n", 9, 14.5, 0.20, 0.06), ("p", 14, 19, 0.10, 0.05), ("n", 19, 23.5, 0.08, 0.05), ("p", 24, 28.5, 0.07, 0.04)], every=8, tight=1.1).out()


def lands(n, v, crouch, bow, side=0.0):
    """His feet have just come down: knees giving, the ball pulled in."""
    m = Man(n, v, side)
    m.steps([("n", -3, 5), ("p", -3, 5)], every=9)
    m.trunk(crouch, bow, back=0.10).legs().tuck()
    return m.look()


def alone(m, pin, down=DOWN, **k):
    return fight([m], [pin], [down], size=[1], **k)


@rests("tkSide3", "Down on one foot after a hard bump, it goes from under him, and he is over on his side", hit=True)
def adSide():
    """Down on one foot, it goes from under him, and he is over on his side and slides."""
    n = 42
    a = limbs(lands(n, 0.6, [(0, 0.47), (5, 0.41), (n - 1, 0.40)], [(0, 0.2), (6, 0.45), (n - 1, 0.5)], [(0, -0.5), (n - 1, -0.5)]), "long", [(0, 0), (5, 0.2), (13, 0.8), (n - 1, 0.8)])
    flung(a, 3, 14, 0.03, ((0.35, 0, 0.93), 1.45), (-1.15, 0.65), low=0.15, snap=1.15)
    return [apart(alone(a, PIN(n, 14, 2), ground_mu=0.5)[0], 0.22, [(0, 0), (6, 0), (16, 1)])]


@rests("tkFront2", "Down with his weight behind him: heels out ahead, seat first, flat on his back", hit=True)
def adBack():
    """Down with his weight behind him: his heels go out ahead, seat first, then flat on his back, legs up after it."""
    n = 44
    a = limbs(lands(n, -0.3, [(0, 0.47), (5, 0.40), (n - 1, 0.40)], [(0, -0.05), (6, -0.10), (n - 1, -0.1)]), "sit", [(0, 0.1), (5, 0.6), (12, 0.8), (18, 0.4), (n - 1, 0.2)])
    flung(a, 2, 13, 0.02, (X, -1.30), (0, -0.95), low=0.15, snap=1.1)
    return [apart(alone(a, PIN(n, 13, 2))[0], 0.20, [(0, 0), (3, 0), (12, 1)])]


# ── down, two together ──────────────────────────────────────────────────────
@rests("tkFront2", "Hit as he lands: folded over a shoulder, carried back and down under the man", hit=True)
def ldHit():
    """Hit as he lands: his knees are still giving when a shoulder goes in under his ribs; folded over it, carried back, and down under the man."""
    n = 48
    a = limbs(lands(n, 0.2, [(0, 0.46), (3, 0.42), (n - 1, 0.42)], [(0, 0.12), (4, 0.62), (9, 0.45), (n - 1, 0.1)]), "sit", [(0, 0.1), (4, 0.5), (12, 0.5), (n - 1, 0.1)])
    flung(a, 2, 16, 0.10, (X, -1.42), (0, -1.60), snap=1.0)
    b = comer(n, [(0, 3.1), (3, 2.2), (13, 1.8), (19, 0.8), (25, 0)], (-0.04, 0.48), PI2, [(0, 0.41), (4, 0.46), (11, 0.46), (19, 0.31)], [(0, 0.66), (4, 0.42), (8, 0.46), (12, 0.80), (19, 1.42)], at=(7, 16), arms="waist", up=0.09)
    a, b = fight([a, b], [PIN(n, 16, 2), PIN(n, 17, 2)], [DOWN, DOWN], size=[1, 1.2])
    return [apart(a, 0.20, [(0, 0), (4, 0), (13, 1)]), apart(b, 0.15, [(0, 0), (16, 0), (28, 1)])]


@rests("tkBack3", "Comes down on a man: the man folds under him and he rolls off over him", hit=True)
def adOn():
    """Comes down on a man: chest on his shoulders, the man's legs fold, and he rolls off over him. The first is the one on top."""
    n = 50
    a = limbs(lands(n, 0.0, [(0, 0.74), (n - 1, 0.74)], [(0, 0.35), (6, 0.75), (n - 1, 0.8)]), "long", [(0, 0.2), (6, 0.6), (18, 0.9), (n - 1, 0.9)])
    i = np.arange(n)
    # (Down with him as he folds, then on over his far side.)
    a.h[:, 1] = k1([(0, 0.74), (3, 0.70), (10, 0.44), (17, 0.17), (n - 1, 0.16)], n)
    a.P = np.stack([k1([(0, 0), (6, -0.04), (17, -0.34), (n - 1, -0.40)], n), k1([(0, -0.10), (6, 0.04), (17, 0.34), (n - 1, 0.40)], n)], 1)
    a.v = np.gradient(a.P, axis=0) * 30
    a.q[:, 0] = mul(axis(norm(np.array([0.85, 0, 0.5])), k1([(0, 0.05), (6, 0.35), (17, 1.05), (n - 1, 1.1)], n)), a.q[:, 0])
    b = comer(n, [(0, 0.3), (6, 0.3), (14, 0.1), (20, 0)], (0.02, 0.10), 0.0, [(0, 0.44), (4, 0.36), (12, 0.17)], [(0, 0.35), (4, 0.70), (12, 1.40)], arms="low", shape="wrap", at=(4, 12), up=0.05)
    a, b = fight([a, b], [PIN(n, 17, 2), PIN(n, 13, 2)], [DOWN, DOWN], size=[1, 1.0])
    return [apart(a, 0.25, [(0, 0), (6, 0), (20, 1)]), apart(b, 0.22, [(0, 0), (4, 0), (16, 1)])]
