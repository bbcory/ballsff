"""Catches (36) and drops. The ball is in his hands at frame 11 (A), whatever goes on round it: the game holds the move to the
ball's own clock until then. Then it goes away into his right arm; TUCK in football-moves2.ts says between which frames.
Most are taken on the run, and there the game keeps his own legs and hips going: those are drawn standing, and everything
they say is said by chest, arms and head. Leaps, toe taps, contact and dives are his whole body.
Balls from the side come from his left; the one-handers are made with the right hand. The game turns them over."""
from phys import fight
from tackle import OFF, into, rises
from two_kit import *

A = 11
MOVES, TOP, TUCK, ONE, GROUND = {}, set(), {}, set(), set()


def move(f):
    MOVES[f.__name__] = f
    return f


# ── hands on a ball ─────────────────────────────────────────────────────────
R = 0.052
GRIP = dict(  # where each hand touches it (out, up, ahead), and which way the fingers go
    up=((0.66, 0.0, -0.75), (-0.16, 0.95, 0.2)),  # behind it, thumbs together
    basket=((0.55, -0.80, -0.12), (0.05, 0.25, 0.95)),  # palms up, little fingers together
    scoop=((0.55, -0.5, -0.65), (0.05, -0.75, 0.65)),
    top=((0.62, 0.55, -0.55), (-0.1, 0.45, 0.88)),  # one hand over, one under (with `flip`)
    hug=((0.75, -0.25, 0.6), (-0.85, 0.25, 0.2)),  # arms wrapped round the front of it
    side=((0.95, 0.0, -0.3), (0.0, 0.7, 0.7)),
)
ELB = dict(up=(1, -0.45, -0.15), basket=(0.75, -0.6, -0.35), scoop=(1, 0.0, -0.4), top=(1, 0.0, -0.2), hug=(1, -0.25, 0.1), side=(1, -0.3, -0.3))


def on(ball, grip="up", hands="lr", elbow=None):
    """Both hands (or one) on a ball, on a man standing straight."""
    o = {}
    for a in hands:
        x = 1 if a == "l" else -1
        g, f = (np.array(v, float) for v in GRIP[grip])
        g, f = norm(g), norm(f - norm(g) * (f @ norm(g)))
        w = np.array([ball[0] * x, ball[1], ball[2]]) + g * (R + 0.010) - f * 0.052
        o.update({a: tuple(w), a + "f": tuple(f), a + "p": tuple(-g), a + "e": elbow or ELB[grip]})
    return o


CHEST = (-0.02, 0.735, 0.175)
AWAY = dict(r=(0.150, 0.735, 0.165), rf=(-0.62, 0.62, 0.48), rp=(-0.35, 0.35, -0.87), re=(0.95, -0.55, -0.35))
GUARDL = dict(l=(0.13, 0.76, 0.24), lf=(-0.6, 0.5, 0.6), lp=(-0.5, 0, -0.85), le=(1, -0.2, 0))  # the other hand over it
FREE = dict(l=(0.25, 0.66, 0.10), lf=(0, 0.4, 0.9), lp=(-0.95, -0.1, 0.1), le=(0.8, -0.1, -0.75))
LOOSE = two(r=(0.23, 0.66, 0.10), rf=(0, 0.4, 0.9), rp=(-0.95, -0.1, 0.1), re=(0.8, -0.1, -0.75))
LEGS = dict(p=(0.17, ANK, 0.07, 0, 0.2), n=(0.17, ANK, -0.09, 0.15, 0.3))


def ball_of(m, tuck, one=False, held=None):
    """Where the ball is, as the game puts it: between his palms from A, along his right forearm once it is away."""
    G, W = fk(m.q, m.h)
    P = []
    for s in "pn":
        h, f = W[:, I("hand" + s)], W[:, I("fing" + s)]
        P.append(h * 0.45 + f * 0.55 + rot(G[:, I("hand" + s)], PALM[s]) * (R + 0.012))
    mid = P[1] if one else (P[0] + P[1]) / 2
    e, w = W[:, I("foren")], W[:, I("handn")]
    al = norm(w - e)
    inn = rot(G[:, I("chest")], np.array([0.75, 0.7, 0]))
    inn = norm(inn - al * (inn * al).sum(1, keepdims=True))
    fore = e + (w - e) * 0.72 + inn * 0.072
    k = ease((np.arange(m.n) - tuck[0]) / (tuck[1] - tuck[0]))[:, None]
    b = mid * (1 - k) + fore * k
    b[:A] = -9
    return b


def grip_(n, tuck):
    """How far a wrist may bend: a good way round a ball, little once an arm is free."""
    return [(0, 42), (A - 4, 76), (tuck[0], 76), (tuck[1], 44), (n - 1, 42)]


def done(name, m, tuck, one=False, top=False, o=None):
    TUCK[name] = tuck
    (ONE.add if one else ONE.discard)(name)
    (TOP.add if top else TOP.discard)(name)
    o = o or m.out()
    o["ball"] = ball_of(m, tuck, one)
    return o


def top(name, ball, grip="up", b0=(0.05, 0, 0), b=(0.1, 0, 0), b2=(0.34, 0, 0), eye=(0, 1.0, 1.3), eye0=(0, 1.2, 3), chest=CHEST, tuck=(16, 23), n=31, hands="lr", h=0.475, pre=None, last=None, elbow=None, then="hug", tight=1.2, other=None):
    """Taken on the run: reach (3 frames early), give with it, wrap it up, put it away, look upfield."""
    B = dict(h=(0, 0.485, 0), t=(0.14, 0, 0), **LEGS)
    one = hands != "lr"
    free = dict(other or {}) if one else {}
    keys = [(0, P(B, b=b0, eye=eye0, **LOOSE))]
    if pre:
        keys.append(pre)
    sw = 0.022 if ball[0] >= 0 else -0.022
    keys += [(A - 3, dict(e="snap", h=(sw, h + 0.012, 0.015), t=(0.14, 0, 0.06 * np.sign(sw)), b=b, eye=eye, **on(ball, grip, hands, elbow), **free)), (A, dict(e="io", h=(sw * 1.3, h, 0.02))),
             (A + 3, dict(e="snap", h=(0, h - 0.035, -0.01), b=tuple(np.array(b) * 0.6 + np.array(b2) * 0.4), **on(tuple(np.array(ball) * 0.45 + np.array(chest) * 0.55), grip, hands, elbow))),
             (tuck[0], dict(e="io", h=(-sw * 0.8, h - 0.015, 0), t=(0.18, 0, -0.05 * np.sign(sw)), b=b2, eye=(0, 0.72, 1.0), **(on(chest, then) if not one else {**on(chest, "hug", "r"), **GUARDL}))),
             (tuck[1], dict(e="io", h=(0.01, 0.468, 0.01), t=(0.15, 0, 0.03), b=(0.16, 0, 0.12), eye=(0, 0.9, 5), **AWAY, **GUARDL)),
             (n - 1, dict(e="io", b=(0.10, 0, 0), h=(0, 0.485, 0), eye=(0, 0.95, 6), **AWAY, **FREE))]
    m = draw(n, keys, (0, 0), tight=tight, quick_=0.095, wrist=k1(grip_(n, tuck), n))  # (he is running underneath it)
    return done(name, m, tuck, one, True)


# ── in front of him ─────────────────────────────────────────────────────────
@move
def ctPunch():
    # arms shot out straight, elbows locked, and ripped back in
    return top("ctPunch", (0, 0.92, 0.40), b=(0.16, 0, 0), b2=(-0.14, 0, -0.35), h=0.45, tuck=(15, 22), tight=1.3)


@move
def ctBelly():
    # lets it into his body and folds right over it
    return top("ctBelly", (0, 0.655, 0.22), "basket", b0=(-0.15, 0, 0), b=(-0.26, 0, 0), b2=(1.0, 0, 0), eye=(0, 0.72, 1), chest=(0, 0.70, 0.185), h=0.455, tuck=(18, 26), n=34)


@move
def ctSky():
    # both arms right up over his helmet, chest thrown open
    return top("ctSky", (0, 1.13, 0.17), b0=(0.05, 0, 0), b=(-0.30, 0, 0), b2=(0.36, 0, 0), eye=(0, 2.3, 1.2), eye0=(0, 1.8, 3), tuck=(18, 26), n=34, elbow=(1, 0.0, 0.1), tight=0.95)


@move
def ctPeek():
    # up beside his ear on the right, body bent away from it like a bow
    return top("ctPeek", (-0.17, 1.05, 0.17), b=(-0.10, 0.42, -0.25), b2=(0.30, -0.10, 0.1), eye=(-0.8, 1.5, 1.2), tuck=(17, 25), n=33, elbow=(1, -0.1, 0.0))


@move
def ctLace():
    # off his shoelaces: chest down between his knees
    return top("ctLace", (0, 0.52, 0.41), "scoop", b0=(0.25, 0, 0), b=(0.78, 0, 0), b2=(0.38, 0, 0), chest=(0, 0.78, 0.23), eye=(0, 0.25, 1.0), eye0=(0, 0.7, 2.5), h=0.43, tuck=(18, 26), n=34)


@move
def ctHip():
    # low and behind his right hip: twists down to it, one hand over the other
    return top("ctHip", (-0.21, 0.63, 0.25), "scoop", b0=(0.1, 0, -0.1), b=(0.36, 0.28, -0.72), b2=(0.36, 0.05, 0), eye=(-1.0, 0.45, 0.7), h=0.45, tuck=(17, 25), n=33, tight=1.1)


@move
def ctPluck():
    # out to his left at arm's length, fingers spread, like taking fruit off a tree
    return top("ctPluck", (0.30, 0.86, 0.23), "up", b=(0.05, -0.46, 0.28), b2=(0.26, 0.10, 0.05), eye=(1.8, 1.0, 1.0), eye0=(2, 1.2, 3), tuck=(16, 24), n=32)


@move
def ctUpfield():
    # has turned to run before it is all the way in, both hands over it
    m = draw(31, [(0, dict(h=(0, 0.485, 0), t=(0.14, 0, 0), **LEGS, b=(0.05, 0, 0.3), eye=(3, 1.1, 2), **LOOSE)), (A - 3, dict(e="snap", h=(0.02, 0.475, 0), b=(0.04, 0, 0.66), eye=(2.2, 1.0, 1.4), **on((0.08, 0.84, 0.33), "side"))), (A, dict(e="io", h=(0.03, 0.465, 0))),
                  (14, dict(e="snap", h=(0, 0.45, 0), b=(0.10, 0, 0.2), **on(CHEST, "hug"))), (20, dict(e="snap", h=(-0.02, 0.44, 0.03), t=(0.20, 0, -0.1), b=(0.24, 0.10, -0.55), eye=(0, 0.9, 4), **AWAY, **GUARDL)), (25, dict(e="io", h=(0, 0.455, 0.02))),
                  (30, dict(e="io", h=(0, 0.485, 0), t=(0.14, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **AWAY, **FREE))], (0, 0), tight=1.2, wrist=58)
    return done("ctUpfield", m, (14, 20), top=True)


# ── over his shoulder ───────────────────────────────────────────────────────
@move
def ctBucket():
    # looks straight up through his face mask and lets it fall into his arms
    return top("ctBucket", (0, 0.78, 0.40), "basket", b0=(-0.2, 0, 0), b=(-0.40, 0, 0), b2=(0.36, 0, 0), eye=(0, 3.0, 0.5), eye0=(0, 4, -0.5), chest=(0, 0.73, 0.18), h=0.46, tuck=(18, 26), n=35)


@move
def ctFinger():
    # long arms, off his fingertips over the left shoulder
    return top("ctFinger", (0.27, 1.12, 0.22), "basket", b0=(0, 0, 0.35), b=(-0.16, -0.36, 0.50), b2=(0.24, 0.05, 0.05), eye=(1.5, 2.2, 0.8), eye0=(2.5, 2.4, -1.2), tuck=(18, 26), n=34)


@move
def ctDropIn():
    # falls in by his left hip: head right round, both hands low
    return top("ctDropIn", (0.20, 0.68, 0.25), "basket", b0=(0.05, 0, 0.35), b=(0.16, -0.22, 0.88), b2=(0.30, 0, 0.1), eye=(1.4, 0.75, 0.3), eye0=(3, 1.6, -2), tuck=(17, 25), n=33)


@move
def ctTrap():
    # over the top: pinned against his own chest with both forearms
    return top("ctTrap", (0.02, 0.83, 0.215), "hug", b0=(-0.10, 0, 0.1), b=(0.34, 0.10, 0.22), b2=(0.60, 0, 0), eye=(0.3, 2.0, 0.8), eye0=(0.8, 3, -0.5), chest=(0, 0.78, 0.19), tuck=(17, 25), n=33, elbow=(1, 0.55, 0.45), then="hug")


# ── across him ──────────────────────────────────────────────────────────────
@move
def ctThief():
    # thrown behind him: chest wound right back round to the left for it
    return top("ctThief", (0.24, 0.86, 0.19), "side", b0=(0.05, 0, 0.35), b=(0.0, -0.18, 0.98), b2=(0.30, 0.05, 0.05), eye=(3, 1.0, -0.6), eye0=(3, 1.1, 0), tuck=(18, 26), n=34, tight=1.1)


@move
def ctReachIn():
    # low and in front, one arm under and one over
    return top("ctReachIn", (0.10, 0.63, 0.41), "top", b0=(0.15, 0, 0.1), b=(0.52, -0.10, 0.28), b2=(0.36, 0, 0), eye=(0.8, 0.45, 1.2), eye0=(2, 0.9, 2), h=0.455, tuck=(17, 24), n=32)


@move
def ctFrame():
    # by the side of his helmet, both hands at eye height, elbows wide
    return top("ctFrame", (0.12, 1.00, 0.27), "side", b0=(0.05, 0, 0.3), b=(-0.04, 0.30, 0.48), b2=(0.20, 0, -0.35), eye=(0.8, 1.02, 1.5), eye0=(3, 1.2, 1.5), h=0.49, tuck=(15, 22), n=31, elbow=(1, 0.35, 0.1))


# ── one hand, on the run ────────────────────────────────────────────────────
@move
def ctStab():
    # full stretch over his head with the one arm, the other thrown out for balance
    return top("ctStab", (-0.22, 1.20, 0.14), "up", b0=(0.05, 0, 0), b=(-0.16, 0.26, -0.40), b2=(0.24, 0, 0), eye=(-0.9, 2.0, 1.2), eye0=(-1, 1.8, 3), tuck=(18, 26), n=34, hands="r", elbow=(1, 0.05, 0.2), other=dict(l=(0.38, 0.74, 0.0), lf=(0.8, 0.3, 0.4), lp=(0, -0.9, 0.3), le=(0.5, -0.2, -0.85)))


@move
def ctRake():
    # behind him: sticks a paw back and drags it round
    return top("ctRake", (-0.36, 0.84, -0.02), "side", b0=(0.05, 0, -0.30), b=(0.05, 0.18, -0.85), b2=(0.26, 0, 0.1), eye=(-2.5, 1.0, -0.8), eye0=(-3, 1.1, 0), tuck=(20, 28), n=36, hands="r", elbow=(0.8, -0.4, -0.3), other=dict(l=(0.10, 0.80, 0.30), lf=(-0.4, 0.6, 0.7), le=(1, -0.1, 0)), tight=1.0)


@move
def ctScoop1():
    # one hand down by the grass, palm up
    return top("ctScoop1", (-0.27, 0.47, 0.34), "basket", b0=(0.2, 0, 0), b=(0.80, 0.20, 0.20), b2=(0.40, 0, 0), eye=(-0.5, 0.25, 0.9), eye0=(-0.8, 0.8, 2), h=0.44, tuck=(19, 27), n=35, hands="r", elbow=(1, 0.1, -0.5), other=dict(l=(0.33, 0.66, 0.02), lf=(0.5, 0.0, 0.6), lp=(0, -0.6, 0.7), le=(0.5, 0.2, -0.85)))


@move
def ctPin():
    # one hand, and pins it on the side of his own helmet
    return top("ctPin", (-0.155, 0.985, 0.09), "side", b0=(0.0, 0, -0.1), b=(-0.02, -0.22, -0.20), b2=(0.24, 0, 0), eye=(0.3, 1.3, 3), eye0=(-1, 1.7, 2.5), tuck=(20, 28), n=36, hands="r", elbow=(1, 0.15, 0.15), other=dict(l=(0.33, 0.62, 0.12), lf=(0.6, -0.2, 0.7), lp=(0, -0.9, 0), le=(0.6, 0.1, -0.8)))


# ── up for it: two feet or one, hangs, and lands wide and low ───────────────────────────────────────────────────────────
def leap(name, ball, grip, air, b, legs, up=0.80, vel=1.9, side=0.0, tuck=(23, 30), n=37, hands="lr", eye=(0, 1.8, 1.0), t2=(0.42, 0, 0.1), elbow=None, other=None, chest=CHEST, spin=None, tight=1.2, take=("p",), hold=15, quick_=0.126, low=(0.25, 0.58, 0.02), first=None):
    """air = his trunk up there; legs = (left ankle, right ankle) at the top."""
    one = hands != "lr"
    v = ([(0, vel), (A, vel * 0.7), (22, vel * 0.35), (n - 1, vel * 0.75)], [(0, side * 0.5), (A, side), (22, side * 0.3), (n - 1, 0)])
    L_, N_ = legs
    down = dict(h=(0, 0.375, 0.02), t=t2, b=(0.30, 0, 0))
    keys = [(0, dict(h=(0, 0.45, 0), t=(0.24, 0, 0), b=(0.10, 0, 0), eye=(eye[0] * 1.5, 1.8, 3), **(first or LOOSE))),
            (3, dict(e="snap", h=(0, 0.405, 0), t=(0.34, 0, 0), b=(0.16, 0, 0), **two(r=low, rf=(0, 0.0, 1), re=(1, 0.1, -0.4)))),
            (A - 2, dict(e="snap", h=(0, up, 0), t=air, b=b, eye=eye, **on(ball, grip, hands, elbow), **(other or {}))), (hold, dict(e="io", h=(0, up - 0.04, 0))),
            (21, dict(e="inn", h=(0, 0.47, 0.01), t=tuple(np.array(air) * 0.3 + np.array(t2) * 0.5), eye=(0, 0.9, 1.5), **({**on(chest, "hug", "r"), **GUARDL} if one else on(chest, "hug")))),
            (25, dict(e="snap", **down)), (tuck[1], dict(e="io", h=(0, 0.45, 0.02), t=(0.30, 0, 0), b=(0.14, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (n - 1, dict(e="io", h=(0, 0.485, 0.02), t=(0.24, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **AWAY, **FREE))]
    push = [(s, -3, 4.6, 0.03, 0.0) for s in take]
    m = draw(n, keys, v, push + [("n", 20.6, 27, 0.10, 0.05, -0.2), ("p", 21.4, 31, 0.11, -0.04, 0.2)], tight=tight, every=9, stance=5, swing=0.5, eyes=0.85, quick_=quick_, wrist=k1(grip_(n, tuck), n))
    g = up - 0.50
    for s, x, a in (("p", 1, L_), ("n", -1, N_)):
        at0 = m.loc(m.ank[s])
        m.set_foot(s, [(0, tuple(at0[0])), (5, tuple(at0[5])), (A - 1, (x * a[0], a[1] + g, a[2])), (hold, (x * a[0], a[1] + g - 0.04, a[2])), (21, tuple(at0[21])), (n - 1, tuple(at0[-1]))], [(0, 0.2), (A - 1, a[3]), (hold, a[3]), (20, 0.35), (21, 0)], 0, [(0, 0), (4.6 if s in take else 2, 0), (7, 1), (hold + 1, 1), (21, 0), (n - 1, 0)])
    # (The feet have moved: the trunk stays, the legs are bent to them again.)
    m.legs(0.2, 0.992)
    return done(name, m, tuck, one)


@move
def ctRise():
    # straight up, knees to his chest, arms to the sky
    return leap("ctRise", (0.03, 1.15, 0.18), "up", (-0.02, 0, 0), (-0.12, 0, 0), ((0.10, 0.27, 0.10, 0.5), (0.10, 0.24, 0.02, 0.8)), 0.84, elbow=(1, 0.05, 0.1))


@move
def ctSplit():
    # legs flung wide, chest open: hangs there like a star
    return leap("ctSplit", (0, 1.13, 0.16), "up", (0.02, 0, 0.05), (-0.22, 0, 0), ((0.30, 0.15, 0.06, 0.7), (0.30, 0.13, -0.10, 0.9)), 0.80, take=("p", "n"), elbow=(1, 0.05, 0.1))


@move
def ctAbove():
    # over the top of a man: one knee driven high, off the other foot
    return leap("ctAbove", (0.04, 1.08, 0.21), "up", (0.06, -0.05, 0.03), (-0.12, -0.03, 0.03), ((0.09, 0.05, -0.14, 1.0), (0.10, 0.36, 0.17, 0.4)), 0.82, vel=2.2, quick_=0.110, low=(0.20, 0.80, 0.22), elbow=(1, 0.05, 0.1))


@move
def ctTurnAir():
    # twists right round in the air, back to where he was going
    return leap("ctTurnAir", (0.10, 1.06, 0.22), "up", (-0.08, -0.16, 0.62), (-0.10, -0.10, 0.60), ((0.12, 0.10, -0.12, 0.9), (0.09, 0.20, 0.08, 0.7)), 0.78, vel=1.7, eye=(1.8, 1.4, -0.4), t2=(0.36, 0, 0.35))


@move
def ctSpear():
    # one hand, laid out sideways on the way up
    return leap("ctSpear", (-0.25, 1.19, 0.12), "up", (0.0, 0.42, -0.20), (-0.10, 0.20, -0.25), ((0.22, 0.20, -0.02, 0.8), (0.06, 0.07, -0.10, 1.0)), 0.80, side=-0.5, hands="r", eye=(-1, 1.9, 1.0), elbow=(1, 0.05, 0.2), other=dict(l=(0.40, 0.70, 0.02), lf=(0.8, 0.0, 0.5), lp=(0, -0.9, 0), le=(0.5, 0, -0.85)))


@move
def ctFade():
    # back shoulder: stops, leans away from the man and goes up backwards
    return leap("ctFade", (0.08, 1.03, 0.24), "up", (-0.32, -0.10, 0.45), (-0.02, 0, 0.35), ((0.13, 0.16, 0.18, 0.1), (0.10, 0.06, 0.10, 0.4)), 0.68, vel=0.9, eye=(1.4, 1.3, 0.8), t2=(0.22, 0, 0.3), hold=14)


@move
def ctBackHip():
    # back shoulder, low: whips his chest round against his own legs
    n = 34
    m = draw(n, [(0, dict(h=(0, 0.46, 0), t=(0.22, 0, 0), b=(0.10, 0, 0), eye=(3, 1.4, -2), **LOOSE)), (A - 3, dict(e="snap", h=(0.03, 0.395, -0.04), t=(0.10, -0.14, 0.55), b=(0.14, -0.10, 0.80), eye=(2.2, 0.85, -0.2), **on((0.13, 0.76, 0.28), "side"))), (A, dict(e="io")),
                 (17, dict(e="snap", h=(0, 0.40, 0), t=(0.34, 0, 0.35), b=(0.30, 0, 0.25), eye=(0.5, 0.75, 1), **on(CHEST, "hug"))), (25, dict(e="io", h=(0, 0.45, 0.03), t=(0.34, 0.05, 0), b=(0.14, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (n - 1, dict(e="io", h=(0, 0.485, 0.02), t=(0.26, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **AWAY, **FREE))],
             ([(0, 3.0), (3, 2.2), (6, 1.2), (A, 0.9), (17, 2.0), (n - 1, 2.6)], 0.0), [("p", -1, 4, 0.08, 0.05, 0.3), ("n", 6, 13.4, 0.13, 0.0, 0.2), ("p", 14.6, 19.5, 0.07, 0.02)], tight=1.2, every=9, swing=0.4, wrist=k1(grip_(n, (18, 25)), n))
    return done("ctBackHip", m, (18, 25))


# ── at the sideline (it is on his left) ─────────────────────────────────────
def edge(name, ball, grip, lean, b, steps, fwd, left, n=34, hands="lr", tuck=(18, 26), eye=(1.5, 1.2, 1.0), low=0.46, other=None, elbow=None, push=1.1, after=None):
    one = hands != "lr"
    m = draw(n, [(0, dict(h=(0, 0.475, 0), t=(0.20, -0.05, 0), b=(0.08, 0, 0), eye=(2, 1.4, 1.5), **LOOSE)), (A - 3, dict(e="snap", h=(0.09, low, 0), t=(0.08, lean, 0.05), b=b, eye=eye, **on(ball, grip, hands, elbow), **(other or {}))), (A + 1, dict(e="io")),
                 (17, dict(e="io", h=(0.10, low - 0.04, 0), t=(0.20, lean * 0.8, 0.05), b=(0.20, 0, 0.1), eye=(0.5, 0.1, 0.5), **({**on(CHEST, "hug", "r"), **GUARDL} if one else on(CHEST, "hug")))), (26, dict(e="io", h=(0.02, 0.45, 0.02), t=(0.22, 0, 0), b=(0.12, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (n - 1, dict(e="io", h=(0, 0.48, 0), **AWAY, **FREE))],
             (fwd, left), steps, tight=1.15, every=9, push=push, swing=0.3, wrist=k1(grip_(n, tuck), n))
    return done(name, m, tuck, one)


@move
def ctTap():
    # tap, tap: two quick feet down side by side, leaning way out over the white
    return edge("ctTap", (0.18, 0.98, 0.25), "up", -0.46, (0.02, -0.22, 0.25), [("p", -5, 3, 0.09), ("n", 7, 16, 0.08, -0.04, 0.1), ("p", 9, 20, 0.02, 0.05, 0.1), ("n", 22, 27, 0.08, 0.0)], [(0, 1.0), (6, 0.5), (18, 0.15), (33, 0.5)], [(0, 1.3), (6, 0.9), (12, 0.5), (22, 0.3), (33, 0.1)])


@move
def ctDrag():
    # both toes dragged behind him, whole body one long line
    return edge("ctDrag", (0.20, 1.06, 0.20), "up", -0.72, (-0.05, -0.18, 0.10), [("n", -1, 18, 0.16, -0.10, 0.1), ("p", 2, 19, -0.02, -0.06, 0.2), ("p", 24, 29, 0.10, 0.03)], [(0, 1.0), (A, 0.35), (20, 0.25), (33, 0.7)], [(0, 1.1), (A, 0.55), (20, 0.4), (33, 0.1)], low=0.43, push=1.5, eye=(1.2, 1.5, 0.8))


@move
def ctLean1():
    # one hand out over the line, one leg holding him in
    return edge("ctLean1", (-0.30, 0.98, 0.22), "up", 0.55, (0.0, 0.26, -0.2), [("p", -4, 1.5, 0.02), ("p", 5, 20, 0.04, 0.0, -0.1), ("n", -6, 0.5, 0.04), ("n", 21.5, 27, 0.08, 0.02)], [(0, 1.1), (A, 0.35), (20, 0.25), (33, 0.7)], [(0, -0.8), (A, -0.30), (20, -0.15), (33, 0)], hands="r", eye=(-1.3, 1.2, 1.0), tuck=(19, 27), elbow=(0.9, -0.1, 0.2), other=dict(l=(0.33, 0.64, 0.02), lf=(0.5, -0.2, 0.6), lp=(0, -0.7, 0.6), le=(0.5, -0.1, -0.85)))


# ── with a man on him ───────────────────────────────────────────────────────
def crowd(name, ball, grip, k1_, k2_, n=35, tuck=(24, 31), fwd=((0, 1.8), (A, 0.9), (20, 0.5), (34, 1.6)), steps=None, eye=(0, 0.95, 1.2), wrap=None):
    m = draw(n, [(0, dict(h=(0, 0.465, 0), t=(0.24, 0, 0), b=(0.10, 0, 0), eye=(0, 1.2, 2), **LOOSE)), (A - 3, {**on(ball, grip), "e": "snap", "eye": eye, **k1_}), (A, dict(e="io")), (16, {**on((0, 0.755, 0.215), "hug"), "e": "hit", "eye": (0, 0.45, 1.2), **k2_}), (tuck[0], dict(e="io")),
                 (tuck[1], dict(e="io", h=(0, 0.455, 0.03), t=(0.34, 0, 0), b=(0.14, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (n - 1, dict(e="io", h=(0, 0.48, 0.02), t=(0.26, 0, 0), **AWAY, **FREE))],
             (list(fwd), 0.0), steps or [("p", 0, 6, 0.06, 0.02), ("n", 10, 20, 0.10, 0.06), ("p", 13, 24, 0.11, -0.05)], tight=1.2, every=9, swing=0.5, wrist=k1(grip_(n, tuck), n))
    return done(name, m, tuck)


@move
def ctBrace():
    # knows it is coming: takes it, and is a ball himself before the hit
    return crowd("ctBrace", (0, 0.90, 0.31), "up", dict(h=(0, 0.46, 0), t=(0.06, 0, 0), b=(-0.05, 0, 0)), dict(h=(0, 0.375, -0.02), t=(0.58, 0, 0.25), b=(0.34, 0, 0.1)))


@move
def ctRipAway():
    # takes it off the other man's hands: hard twist, elbows out, back turned on him
    return crowd("ctRipAway", (0.10, 0.88, 0.33), "top", dict(h=(0.03, 0.435, 0.03), t=(0.24, -0.10, 0.35), b=(0.05, 0, 0.30)), dict(h=(-0.02, 0.41, 0), t=(0.30, 0.14, -0.72), b=(0.16, 0.05, -0.55), eye=(-1.5, 0.8, 2)), tuck=(20, 27), n=33)


@move
def ctThread():
    # between two of them: narrow, ball at his throat, and slips through sideways
    return crowd("ctThread", (0, 0.93, 0.24), "side", dict(h=(0, 0.485, 0.02), t=(0.10, 0, 0.55), b=(0.0, 0, 0.35), l=(0.075, 0.90, 0.235), r=(0.075, 0.90, 0.235)), dict(h=(0.02, 0.41, 0.05), t=(0.62, -0.20, 0.60), b=(0.16, 0, 0.20), eye=(0, 0.8, 3)), fwd=((0, 2.6), (6, 2.2), (A, 1.8), (20, 1.9), (34, 2.4)), steps=[("p", -1, 4, 0.0, 0.02), ("n", 7, 12, 0.0, 0.02), ("p", 15, 20, 0.04, 0.03)], tuck=(21, 28), n=33)


# ── off his feet. On ground of his own; he stays down where he lands ────────────────────────────────────────────────────
def laid(name, kind, ball, grip, tr, shoves, hold, start, n=34, hands="lr", tuck=(24, 32), v=2.6, mu=0.8, look=(0, 1.4, 2), plan=(("n", -2, 3),), other=None):
    m = Man(n, v)
    m.steps(list(plan), every=9)
    m.trunk(**tr).legs()
    for s in "pn":
        runs_arm(m, s)
    m = into(m, kind)
    w = [(0, 0), (A - 1, 1), (n - 1, 1)]
    o = {**on(ball, grip, hands), **(other or {})}
    c = on((0, 0.86, 0.21), grip if hands == "lr" else "hug", hands)
    for s, a in (("p", "l"), ("n", "r")):
        if a not in o:
            continue
        x = np.array([SGN[s], 1, 1])
        z = c if a in c else o
        m.arm(s, [(f, tuple(np.array(q[a]) * x)) for f, q in ((0, o), (A + 1, o), (19, z), (n - 1, z))], [(f, tuple(np.array(q[a + "f"]) * x)) for f, q in ((0, o), (A + 1, o), (19, z), (n - 1, z))], [(f, tuple(np.array(q[a + "p"]) * x)) for f, q in ((0, o), (A + 1, o), (19, z), (n - 1, z))], [(0, tuple(np.array(o[a + "e"]) * x))], w)
    m.look([(0, look)], 0.6)
    m = fight([m], [OFF(*start)], [hold], shoves=shoves, ground_mu=mu)[0]
    u = Man(n, 0.0)
    u.q, u.h, u.c = m.q.copy(), m.h.copy(), m.c.copy()
    if hasattr(m, "P"):
        u.P, u.yaw = m.P, m.yaw
    u.tuck(w=[(0, 0), (tuck[0], 0), (tuck[1], 1), (n - 1, 1)])
    bend(u, k1(grip_(n, tuck), n))
    elbows(u)
    calm(u, most=0.098, turn=0.055)
    GROUND.add(name)
    return done(name, u, tuck, hands != "lr")


UPPER_ = ["chest", "neck", "top", "armp", "armn"]


@move
def ctDiveFar():
    # flat out, both arms, chest skidding
    return laid("ctDiveFar", ("long", [(0, 0), (2, 0), (7, 1)]), (0, 1.10, 0.22), "basket", dict(high=0.47, bow=[(0, 0.4), (4, 0.85)]), [(0, 3, 6, (0, 7.5, 16), None), (0, 3, 7, (0, -5, 9), UPPER_)], [(0, 0.5), (20, 0.38), (33, 0.12)], (3, 1), mu=0.45)


@move
def ctDiveOne():
    # flat out with one paw
    return laid("ctDiveOne", ("long", [(0, 0), (2, 0), (7, 1)]), (-0.14, 1.16, 0.16), "basket", dict(high=0.47, bow=[(0, 0.4), (4, 0.8)], tip=[(0, 0), (6, 0.25)]), [(0, 3, 6, (0, 7, 14), None), (0, 3, 7, (0, -5, 8), UPPER_)], [(0, 0.5), (20, 0.38), (33, 0.12)], (3, 1), hands="r", mu=0.6, other=dict(l=(0.32, 0.70, 0.02), lf=(0.6, -0.3, 0.6), lp=(0, -0.9, 0), le=(0.6, 0, -0.8)))


@move
def ctSlideIn():
    # feet first under it, sitting up with it in his lap
    return laid("ctSlideIn", ("sit", [(0, 0), (1, 0), (7, 1)]), (0, 0.76, 0.31), "basket", dict(high=0.43, bow=[(0, 0.1), (6, -0.02)]), [(0, 1, 6, (0, -8, 22), ["hips", "thighp", "thighn", "footp", "shinp", "footn", "shinn"]), (0, 1, 7, (0, -1, -6), UPPER_)], [(0, 0.5), (20, 0.36), (33, 0.14)], (1, 2), mu=0.3, look=(0, 0.6, 2), plan=(("p", -2, 3),))


# ── not where he'd like it. On his feet, everything he has thrown at the ball ───────────────────────────────────────────
def stretch(name, ball, grip, t, b, h, steps, fwd, left, n=36, hands="lr", tuck=(20, 28), eye=(1.5, 1.0, 1.0), elbow=None, other=None, push=1.3, via=None):
    """t, b, h = hips turned, chest turned, hips as he gets there; `steps` put a foot down under the reach and leave it there.
    via = where his hands go by on the way (over his thighs, for a low one)."""
    one = hands != "lr"
    m = draw(n, [(0, dict(h=(0, 0.475, 0), t=(0.20, 0, 0), b=(0.08, 0, 0), eye=tuple(np.array(eye) * [1.3, 1.2, 1.3]), **LOOSE)), *([(4, dict(e="io", **on(via, "side")))] if via else []), (A - 3, dict(e="snap", h=h, t=t, b=b, eye=eye, **on(ball, grip, hands, elbow), **(other or {}))), (A + 1, dict(e="io")),
                 (17, dict(e="io", h=tuple(np.array(h) * [0.7, 1, 0.7] - [0, 0.01, 0]), t=tuple(np.array(t) * 0.6 + [0.08, 0, 0]), b=tuple(np.array(b) * 0.4 + [0.10, 0, 0]), eye=(0.3, 0.5, 0.8), **({**on(CHEST, "hug", "r"), **GUARDL} if one else on(CHEST, "hug")))),
                 (tuck[1], dict(e="io", h=(0, 0.45, 0.02), t=(0.26, 0, 0), b=(0.12, 0, 0), eye=(0, 0.9, 5), **AWAY, **GUARDL)), (n - 1, dict(e="io", h=(0, 0.48, 0), t=(0.22, 0, 0), **AWAY, **FREE))],
             (fwd, left), steps, tight=1.15, every=9, push=push, swing=0.3, tame=False, wrist=k1(grip_(n, tuck), n))
    return done(name, m, tuck, one)


@move
def ctFarWide():
    # way out to the side, off one long step, both arms out straight
    return stretch("ctFarWide", (0.36, 1.00, 0.24), "side", (0.10, -0.40, 0.25), (0.0, -0.22, 0.22), (0.17, 0.405, 0), [("p", -4, 1.5, 0.05), ("n", -4, 13, 0.10, -0.06), ("p", 6, 21, 0.28, 0.06, 0.4), ("n", 19, 26, 0.02, 0.05)], [(0, 0.8), (5, 0.35), (12, 0.06), (22, 0.06), (28, 0.8), (35, 1.6)], [(0, 0.5), (5, 0.35), (11, 0.05), (35, 0)])


@move
def ctFarLow():
    # the same, down by the grass: knee nearly on it
    return stretch("ctFarLow", (0.36, 0.82, 0.42), "basket", (0.36, -0.36, 0.35), (0.20, -0.22, 0.28), (0.16, 0.335, 0.02), [("p", -4, 1.5, 0.05), ("n", -4, 14, 0.10, -0.12), ("p", 6, 22, 0.28, -0.05, 0.4), ("n", 20, 27, 0.02, 0.05)], [(0, 0.8), (5, 0.35), (12, 0.06), (22, 0.06), (28, 0.8), (35, 1.6)], [(0, 0.5), (5, 0.35), (11, 0.05), (35, 0)], eye=(1.6, 0.3, 0.9), via=(0.16, 0.86, 0.38))


@move
def ctFarOne():
    # one hand, the last inch of it, the other thrown out behind to keep him up
    return stretch("ctFarOne", (-0.42, 1.06, 0.18), "side", (0.08, 0.42, -0.25), (0.0, 0.24, -0.22), (-0.17, 0.41, 0), [("n", -4, 1.5, 0.05), ("p", -4, 13, 0.10, -0.06), ("n", 6, 21, 0.28, 0.06, -0.4), ("p", 19, 26, 0.02, 0.05)], [(0, 0.8), (5, 0.35), (12, 0.06), (22, 0.06), (28, 0.8), (35, 1.6)], [(0, -0.5), (5, -0.35), (11, -0.05), (35, 0)], hands="r", eye=(-1.6, 1.0, 0.8), elbow=(1, -0.1, 0.1), other=dict(l=(0.33, 0.70, 0.0), lf=(0.6, -0.1, 0.5), lp=(0, -0.9, 0.2), le=(0.6, -0.1, -0.8)))


@move
def ctTurnBack():
    # thrown well behind him: sits, whips hips and chest right round and takes it going the other way
    return stretch("ctTurnBack", (0.20, 0.88, 0.30), "side", (0.06, -0.10, 0.95), (0.0, -0.12, 0.85), (0.02, 0.40, -0.09), [("p", -3, 1.5, 0.06, 0.03), ("n", 3, 20, 0.12, 0.10, -0.1), ("p", 7, 19, 0.15, -0.12, 0.9), ("p", 24.5, 30, 0.06, 0.04)], [(0, 1.8), (5, 0.7), (12, 0.15), (20, 0.4), (35, 1.9)], 0.0, eye=(2.0, 0.95, -1.6))


@move
def ctTurnLow():
    # behind him and down at his knees
    return stretch("ctTurnLow", (0.19, 0.72, 0.41), "scoop", (0.34, -0.12, 0.95), (0.30, -0.10, 0.80), (0.02, 0.335, -0.09), [("p", -3, 1.5, 0.06, 0.03), ("n", 3, 21, 0.14, 0.10, -0.1), ("p", 7, 20, 0.17, -0.12, 0.9), ("p", 25, 30.5, 0.06, 0.04)], [(0, 1.8), (5, 0.7), (12, 0.12), (20, 0.35), (35, 1.9)], 0.0, eye=(1.6, 0.2, -1.3), via=(0.10, 0.86, 0.38))


@move
def ctOutFront():
    # a step too far: one great stride and his whole body after it, fingertips
    return stretch("ctOutFront", (0, 1.06, 0.37), "basket", (0.60, 0, 0), (0.16, 0, 0), (0, 0.40, 0.12), [("n", -3, 5, 0.04), ("p", 7, 16, 0.06, 0.20), ("n", 16, 22, 0.05, 0.10), ("p", 24, 29, 0.05, 0.04)], [(0, 2.6), (11, 2.0), (22, 1.9), (35, 2.4)], 0.0, eye=(0, 0.7, 2.0))


@move
def ctOutLow():
    # a step too far and dying: folds over the front knee and digs it out
    return stretch("ctOutLow", (0, 0.86, 0.42), "basket", (0.80, 0, 0), (0.26, 0, 0), (0, 0.33, 0.12), [("n", -3, 5, 0.05), ("p", 7, 18, 0.09, 0.20), ("n", 18, 23.5, 0.06, 0.08), ("p", 25.5, 30, 0.05, 0.04)], [(0, 2.4), (11, 1.4), (20, 1.3), (35, 2.2)], 0.0, eye=(0, 0.3, 1.5))


@move
def ctHighBack():
    # over his head and behind: goes up backwards, back bent like a bow
    return leap("ctHighBack", (0.02, 1.13, 0.09), "up", (-0.40, 0, 0.05), (-0.24, 0, 0), ((0.12, 0.12, 0.16, 0.2), (0.11, 0.18, 0.10, 0.4)), 0.70, vel=0.2, take=("p", "n"), elbow=(1, 0.0, 0.1), eye=(0, 2.4, -0.4), t2=(0.24, 0, 0), hold=14, low=(0.22, 0.80, 0.20), quick_=0.112)


@move
def ctDiveSide():
    # laid out flat to the side
    return laid("ctDiveSide", ("long", [(0, 0), (1, 0), (7, 1)]), (0.10, 1.10, 0.20), "basket", dict(high=0.46, bow=[(0, 0.35), (5, 0.7)], turn=[(0, 0.1), (9, 0.95)]), [(0, 2, 6, (13, 7.0, 2), None), (0, 3, 7, (0, -5, 0), UPPER_)], [(0, 0.6), (20, 0.5), (33, 0.25)], (1, 1), v=1.5, mu=0.5, look=(2, 0.9, 1))


# ── not caught ──────────────────────────────────────────────────────────────
@move
def ctKneel():
    # down on both knees, helmet in his hands
    n = 60
    hands = two(r=(0.165, 0.985, 0.075), rf=(-0.75, 0.6, -0.2), rp=(-0.85, -0.4, 0), re=(1, 0.15, 0.25))
    return draw(n, [(0, P(STAND, h=(0, 0.46, 0), t=(0.26, 0, 0), eye=(0, 0.6, 1.2), **on((0, 0.76, 0.30)))), (8, dict(e="snap", h=(0, 0.42, 0), t=(0.10, 0, 0), b=(-0.10, 0, 0), p=(0.15, ANK, 0.08, 0, 0.2), n=(0.15, ANK, -0.12, 0.5, 0.2), eye=(0, 1.4, 2), **two(r=(0.30, 0.86, 0.16), rf=(0.2, 0.8, 0.5), rp=(-0.1, 0.4, 0.9), re=(1, 0, -0.2)))),
                    (17, dict(e="hit", h=(0, 0.345, 0.05), t=(0.10, 0, 0), b=(0.10, 0, 0), p=(0.14, ANK + 0.02, -0.12, 1.15, 0.1), n=(0.14, ANK + 0.02, -0.16, 1.15, 0.1), eye=(0, 0.7, 2), **hands)), (24, dict(e="io", h=(0, 0.335, 0.03), t=(0.16, 0, 0), b=(0.40, 0, 0), eye=(0, 0.2, 1.2))), (31, dict(e="io", h=(0.015, 0.345, 0.055), t=(0.02, 0.05, 0.06), b=(0.12, 0.05, 0.05), eye=(0.5, 1.2, 2))), (38, dict(e="io", h=(-0.01, 0.335, 0.03), t=(0.14, -0.04, -0.05), b=(0.38, 0, 0), eye=(-0.2, 0.3, 1.2))), (45, dict(e="io", h=(0, 0.345, 0.05), b=(0.24, 0, 0))),
                    (52, dict(e="io", h=(0, 0.42, 0), t=(0.30, 0, 0), b=(0.10, 0, 0), p=(0.15, ANK, 0.08, 0, 0.2), n=(0.15, ANK, -0.10, 0.4, 0.2), eye=(0, 0.6, 2), **EASY)), (n - 1, P(STAND, e="io"))], (0, 0), tight=1.1).out()


@move
def ctStare():
    # holds his hands up in front of his face mask and looks at them, both sides, as if they were somebody else's; then throws them away
    n = 54
    o = two(r=(0.115, 0.915, 0.27), rf=(0.0, 1, 0.15), rp=(-0.1, 0.1, -1), re=(1, -0.5, 0.1))
    return draw(n, [(0, P(STAND, h=(0, 0.465, 0), t=(0.20, 0, 0), eye=(0, 0.8, 1.2), **on((0, 0.80, 0.30)))), (8, P(o, e="snap", h=(0, 0.445, -0.03), t=(0.16, 0, 0), b=(0.20, 0, 0), eye=(0, 0.92, 0.8))), (16, dict(e="snap", h=(0.02, 0.455, -0.02), rp=(-0.1, 0, 1), lp=(-0.1, 0, 1), b=(0.24, 0.12, 0.15), eye=(0.15, 0.92, 0.8))), (24, P(o, e="snap", h=(-0.02, 0.445, -0.02), b=(0.24, -0.12, -0.15), eye=(-0.15, 0.92, 0.8))),
                    (30, two(e="snap", h=(0, 0.43, -0.03), b=(0.30, 0, 0), r=(0.16, 0.80, 0.26))), (36, two(e="hit", h=(0, 0.485, -0.02), t=(-0.04, 0, 0), b=(-0.20, 0, 0), eye=(0, 2.4, 2), r=(0.40, 0.66, -0.06), rf=(0.75, -0.55, -0.2), rp=(0.1, 0.4, 0.9), re=(0.5, 0.2, -0.85))), (45, dict(e="io", h=(0.01, 0.475, -0.01), b=(-0.10, 0, 0.05))), (n - 1, P(STAND, e="io"))], (0, 0), tight=1.1).out()


@move
def ctSwing():
    # one fist through the air at nothing, and spins off it
    n = 46
    return draw(n, [(0, P(STAND, h=(0, 0.46, 0), t=(0.24, 0, 0), eye=(0, 0.6, 1.2), **on((0, 0.78, 0.30)))), (9, dict(e="snap", h=(-0.05, 0.45, -0.04), t=(-0.04, 0.16, -0.55), b=(-0.10, 0.05, -0.30), n=(0.20, ANK, -0.10, 0, 0.5), r=(0.32, 0.98, -0.12), rf=(0.1, 0.8, -0.3), rp=(-0.2, -0.3, 0.9), re=(1, 0, -0.3), l=(0.18, 0.72, 0.24), eye=(0, 0.8, 3))), (12, dict(e="io")),
                    (20, dict(e="snap", h=(0.04, 0.39, 0.04), t=(0.50, -0.10, 0.45), b=(0.24, 0, 0.35), p=(0.19, ANK, 0.16, 0, 0.1), r=(0.02, 0.56, 0.30), rf=(-0.6, -0.6, 0.5), rp=(-0.4, 0, -0.9), re=(1, 0.2, 0.1), l=(0.35, 0.64, -0.12), eye=(0.6, 0.2, 1.5))), (27, dict(e="io")), (36, P(STAND, e="io", t=(0.24, 0, 0.1), eye=(1, 0.4, 2))), (n - 1, P(STAND, e="io"))], (0, 0), tight=1.1, tame=True).out()


INFO = dict(
    ctPunch=("ctChest", "Catch: arms out, ripped in"), ctBelly=("ctChest", "Catch: into the body"), ctSky=("ctHigh", "Catch: high over his helmet"), ctPeek=("ctHigh", "Catch: high beside his ear"),
    ctLace=("ctLow", "Catch: off his shoelaces"), ctHip=("ctLow", "Catch: low by the hip"), ctPluck=("ctAcross", "Catch: plucked out wide"), ctUpfield=("ctSnatch", "Catch: turning upfield"),
    ctBucket=("ctOver", "Over the head: into the bucket"), ctFinger=("ctShoulder", "Over the shoulder: fingertips"), ctDropIn=("ctShoulder", "Over the shoulder: low by the hip"), ctTrap=("ctOver", "Over the head: trapped on his chest"),
    ctThief=("ctAcross", "Catch: thrown behind him"), ctReachIn=("ctLow", "Catch: low across his body"), ctFrame=("ctAcross", "Catch: hands beside his helmet"),
    ctStab=("ctOneRun", "One hand: full stretch up"), ctRake=("ctOneRun", "One hand: behind him"), ctScoop1=("ctOneRun", "One hand: off the grass"), ctPin=("ctOneRun", "One hand: pinned on his helmet"),
    ctRise=("ctJump", "Leap: knees up"), ctSplit=("ctJump", "Leap: legs wide"), ctAbove=("ctClimb", "Leap: over the top of a man"), ctTurnAir=("ctClimb", "Leap: twisting"), ctSpear=("ctOneUp", "Leap: one hand"),
    ctFade=("ctBack", "Back shoulder: falling away"), ctBackHip=("ctBack", "Back shoulder: low"), ctTap=("ctToe", "Sideline: tap, tap"), ctDrag=("ctToe", "Sideline: toe drag"), ctLean1=("ctToe", "Sideline: one hand over the line"),
    ctBrace=("ctTraffic", "In traffic: curls up for the hit"), ctRipAway=("ctSnatch", "In traffic: ripped away"), ctThread=("ctTraffic", "In traffic: slips between two"),
    ctDiveFar=("ctDive", "Dive: both hands"), ctDiveOne=("ctDive", "Dive: one hand"), ctSlideIn=("ctSlide", "Slide: feet first"),
    ctFarWide=("ctAcross", "Stretch: way out to the side"), ctFarLow=("ctLow", "Stretch: out and low"), ctFarOne=("ctOneRun", "Stretch: one hand, way out"), ctTurnBack=("ctAcross", "Behind him: whips right round"), ctTurnLow=("ctLow", "Behind him: round and low"),
    ctOutFront=("ctOver", "Too far: one great stride"), ctOutLow=("ctLow", "Too far and low: digs it out"), ctHighBack=("ctBack", "Behind and high: up backwards"), ctDiveSide=("ctDive", "Dive: out to the side"),
    ctKneel=("ctDrop1", "Drop: down on his knees"), ctStare=("ctDrop1", "Drop: looks at his hands"), ctSwing=("ctDrop2", "Drop: swings at the air"),
)
