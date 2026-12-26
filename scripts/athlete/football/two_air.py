"""Pack nfl-air: free football's jump (FREE-FOOTBALL.md). Bodies and legs only: where the ball is, the arms find out by themselves (in-the-air.ts), so here they just
go up, and come down again if there was nothing. One clock for every jump, 30 frames a second: pressed at 0, off the grass at 2, highest at 10.5 (0.35 s), down
at 22.5 (0.75 s). How high he gets is the game's: in the air his hips stay near 0.50 and his feet hang, and the game lifts him (athlete.ts `lift`). So any piece, a bump
or a landing too, can take over from any other at any moment. `up` in the rules is how far his feet are off the grass: so his hips are long over them as he leaves it.
Seen from behind and below: legs and back have to say what he is doing."""
import two_catches as C
from tackle import rises
from two_kit import *

MOVES, GROUND = {}, set()
OFF_, TOP_, DOWN_ = 2.0, 10.5, 22.5


def move(f):
    MOVES[f.__name__] = f
    return f


HIGH = lambda x=0.0, y=1.12, z=0.17: C.on((x, y, z), "up", elbow=(1, 0.05, 0.1))
LOW = two(r=(0.27, 0.60, -0.04), rf=(0.1, -0.4, 0.9), rp=(-0.9, 0, 0.2), re=(0.9, 0.1, -0.5))  # arms back before they swing up
WIDE = two(r=(0.37, 0.78, 0.14), rf=(0.6, 0.2, 0.7), rp=(-0.3, -0.8, 0.5), re=(0.7, -0.1, -0.7))  # coming down on them


def air(name, legs, fwd, side=0.0, trunk=(-0.02, 0, 0), chest=(-0.12, 0, 0), take=("p", "n"), land=(("n", 0.10, 0.06), ("p", 0.11, -0.05)), n=36, eye=(0, 1.9, 0.9), low=0.375, dip=0.40, tall=None, after=None, reach=(0, 1.12, 0.17), end=0.485):
    """legs = (left, right) ankle at the top, from under his hips' standing place (out, up, ahead, toes down); before = how he comes down is `land`:
    which foot first, and where."""
    v = ([(0, fwd), (TOP_, fwd * 0.92), (DOWN_, fwd * 0.8), (n - 1, after if after is not None else fwd * 0.9)], [(0, side), (DOWN_, side * 0.8), (n - 1, side * 0.3)])
    # (Out of a run he is tall already: no squat, the last leg pushes him off as it is.)
    h0, p0 = (0.45, 0.26) if tall is None else (tall, 0.10)
    keys = [(0, dict(h=(0, h0, 0), t=(p0, 0, 0), b=(0.12 if tall is None else 0.0, 0, 0), eye=(eye[0], 1.7, 2.5), **LOW)), (1, dict(e="io", h=(0, dip + 0.02 if tall is None else tall, 0), t=(p0 + 0.02 if tall is None else 0.06, 0, 0), b=(0.12 if tall is None else -0.04, 0, 0)))]
    for f in (3, 6.5, 9, 12, 15, 18, 20.5):
        k = float(np.clip((f - 2) / 5, 0, 1))
        gone = float(np.clip((f - 14) / 6, 0, 1))
        keys.append((f, dict(e="io", h=(0, {3: 0.51, 20.5: 0.49}.get(f, 0.50), 0), t=tuple(np.array(trunk) * k * (1 - gone if tall is not None else 1) + np.array([0.20, 0, 0]) * gone), b=tuple(np.array(chest) * k * (1 - gone) + np.array([0.12, 0, 0]) * gone), eye=eye if f < 16 else (eye[0], 0.9, 1.6), **(HIGH(*reach) if f < 14 else WIDE if f > 17 else {}))))
    keys += [(DOWN_ + 0.5, dict(e="io", h=(0, 0.44, 0), t=(0.30, 0, 0), b=(0.16, 0, 0), eye=(0, 0.8, 3))), (27, dict(e="io", h=(0, low, 0.01), t=(0.38, 0, 0), b=(0.16, 0, 0), **two(r=(0.31, 0.62, 0.10), rf=(0.2, -0.2, 0.9), rp=(-0.8, -0.5, 0), re=(0.8, 0, -0.6)))),
             (n - 1, dict(e="io", h=(0, end, 0.01), t=(0.24, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), **C.LOOSE))]
    first, second = land
    plan = [(s, -3, 2.0, 0.05 + 0.03 * (len(take) - 1), 0.0) for s in take] + [(first[0], DOWN_ - 0.4, DOWN_ + 6.5, first[1], first[2], -0.1), (second[0], DOWN_ + (0.6 if fwd < 1.2 else 5.5), n + 3 if fwd < 1.2 else DOWN_ + 12, second[1], second[2], 0.1)]
    m = draw(n, keys, v, plan, tight=1.25, every=8 if fwd > 1.2 else 9, stance=5, swing=0.5, eyes=0.85)
    for s, x, a in (("p", 1, legs[0]), ("n", -1, legs[1])):
        at0 = m.loc(m.ank[s])
        up = [(f, (x * a[0], ANK + a[1], a[2])) for f in (7, 9, 11, 13.5, 16)]
        t0 = 2.0 if s in take else 0.5
        m.set_foot(s, [(0, tuple(at0[0])), (t0, tuple(at0[int(t0)])), *up, (DOWN_ - 0.6, tuple(at0[int(DOWN_)])), (n - 1, tuple(at0[-1]))], [(0, 0.2), (2.5, 0.9), (8, a[3]), (14, a[3] * 0.8), (19, 0.3), (DOWN_, 0), (n - 1, 0)], 0, [(0, 0), (t0, 0), (t0 + (4.5 if s in take else 7.5), 1), (17, 1), (DOWN_ - 0.6, 0), (n - 1, 0)])
    m.legs(0.2, 0.992)
    return m.out()


@move
def auUp():
    # off both feet, straight up: back arched, both heels up behind him, everything reaching. Down on both, knees give, and he can go anywhere
    return air("auUp", ((0.11, 0.14, -0.14, 1.0), (0.11, 0.17, -0.17, 1.1)), 0.35, low=0.36)


RUN = dict(tall=0.485, low=0.43, after=2.6)  # out of a run and running on
KNEE, HANG = (0.10, 0.25, 0.22, 0.5), (0.09, 0.09, -0.12, 1.1)  # one knee up to his waist; the leg he left with long under him


@move
def auRun():
    # off one foot out of a run: the other knee driven up to his waist, the leg he left with trailing long behind, chest out. Comes down running
    return air("auRun", (KNEE, (0.09, 0.17, -0.32, 1.0)), 2.5, take=("n",), trunk=(-0.04, 0, 0.05), chest=(-0.22, 0, -0.06), land=(("p", 0.05, 0.08), ("n", 0.05, 0.05)), eye=(0, 1.9, 1.2), **RUN)


@move
def auHang():
    # off one foot, and both legs stay long behind him: hips open, back arched, hanging up there
    return air("auHang", ((0.08, 0.24, -0.27, 1.1), (0.08, 0.10, -0.24, 1.2)), 2.5, take=("n",), trunk=(0.02, 0, 0), chest=(-0.26, 0, 0), land=(("p", 0.05, 0.08), ("n", 0.05, 0.05)), eye=(0, 1.9, 0.9), **RUN)


@move
def auTurn():
    # for one from behind: his chest comes round to it over his left shoulder, one knee up, the other leg long; he runs on as he comes down
    return air("auTurn", (KNEE, HANG), 2.5, take=("n",), trunk=(-0.06, 0, 0.34), chest=(-0.20, 0, 0.42), reach=(0.10, 1.12, 0.14), land=(("p", 0.05, 0.08), ("n", 0.05, 0.05)), eye=(0.9, 1.9, 0.2), **RUN)


@move
def auLean():
    # out of a run and up to his left: the whole of him one long line that way, the near knee up
    return air("auLean", ((0.17, 0.24, 0.16, 0.5), (0.16, 0.095, -0.13, 1.1)), 2.4, side=0.5, take=("n",), trunk=(-0.02, -0.24, 0.12), chest=(-0.14, -0.18, 0.16), reach=(0.2, 1.10, 0.18), land=(("p", 0.09, 0.08), ("n", 0.05, 0.05)), eye=(1.0, 1.9, 0.9), **RUN)


@move
def auSide():
    # to his left off the outside foot: laid over in the air like a goalkeeper, top leg scissored over
    return air("auSide", ((0.20, 0.20, 0.04, 0.8), (0.26, 0.10, -0.12, 1.1)), 0.7, side=1.5, take=("n",), trunk=(0.0, -0.34, 0.12), chest=(-0.06, -0.20, 0.15), reach=(0.22, 1.08, 0.18), eye=(1.4, 1.8, 0.9), land=(("p", 0.17, 0.02), ("n", 0.10, -0.03)))


@move
def auBack():
    # drifting backwards under a high one: hips forward, shoulders behind them, both knees up in front
    return air("auBack", ((0.12, 0.22, 0.12, 0.3), (0.12, 0.16, 0.05, 0.5)), -1.2, trunk=(-0.20, 0, 0), chest=(-0.20, 0, 0), reach=(0, 1.08, 0.20), eye=(0, 2.4, 0.5), land=(("n", 0.12, -0.10), ("p", 0.12, 0.05)), after=-0.5)


FLY = 26  # pressed at 0, off the grass at 1.5 (0.05 s), highest at 9 (0.30 s), on his chest at 25.5 (0.85 s)


def flat(m, arms):
    """His arms out in front of him, wherever that is; both the same, or each by itself."""
    for s, x in (("p", 1), ("n", -1)):
        m.arm(s, [(f, (x * a, b, c)) for f, (a, b, c) in arms], [(0, (x * 0.05, 0.9, 0.35)), (m.n - 1, (x * 0.05, 0.9, 0.35))], [(0, (-x * 0.35, 0.3, 0.85)), (m.n - 1, (-x * 0.35, 0.3, 0.85))], [(0, (x, 0.0, 0.1))])
    return m


@move
def auDive():
    # off one foot and over: in a sixth of a second he is laid out flat in the air, everything from his fingers to his toes one long line, legs trailing
    n = FLY
    m = Man(n, 0.0)
    m.steps([("p", -9, n + 9), ("n", -9, n + 9)])
    m.trunk([(0, 0.43), (2, 0.40), (5, 0.33), (9, 0.24), (15, 0.19), (n - 1, 0.125)], [(0, 0.55), (2, 0.80), (5, 1.22), (9, 1.45), (16, 1.50), (n - 1, 1.52)], back=[(0, 0.05), (5, -0.12), (12, -0.22), (n - 1, -0.16)])
    m.set_foot("p", [(0, (0.08, 0.06, 0.10)), (2.5, (0.08, 0.10, -0.10)), (6, (0.08, 0.17, -0.34)), (10, (0.09, 0.22, -0.46)), (16, (0.09, 0.20, -0.49)), (n - 1, (0.09, 0.11, -0.49))], [(0, 0.2), (4, 1.0), (9, 1.5), (n - 1, 1.5)])
    m.set_foot("n", [(0, (-0.08, 0.085, -0.12)), (2.5, (-0.08, 0.10, -0.26)), (6, (-0.09, 0.12, -0.42)), (10, (-0.10, 0.27, -0.46)), (16, (-0.10, 0.26, -0.47)), (n - 1, (-0.10, 0.12, -0.49))], [(0, 0.6), (4, 1.3), (9, 1.6), (n - 1, 1.5)])
    m.legs(0.15)
    flat(m, [(0, (0.22, 0.62, 0.10)), (4, (0.17, 0.90, 0.30)), (8, (0.10, 1.10, 0.20)), (n - 1, (0.10, 1.11, 0.20))])
    m.look([(0, (0, 0.9, 2.5)), (8, (0, 0.5, 2.5)), (n - 1, (0, 0.3, 2.5))], 0.8)
    C.calm(m, most=0.085, turn=0.055)
    return m.out()


@move
def ldChest():
    # down on his chest, a little skid, lies there with his arms out; then hands under him and up
    n = 21
    m = Man(n, 0.0)
    m.steps([("p", -9, n + 9), ("n", -9, n + 9)])
    m.trunk([(0, 0.125), (3, 0.10), (6, 0.108), (10, 0.10), (n - 1, 0.10)], [(0, 1.52), (4, 1.50), (n - 1, 1.5)], back=[(0, -0.16), (4, -0.06), (8, -0.14), (n - 1, 0.0)])
    m.set_foot("p", [(0, (0.09, 0.11, -0.49)), (4, (0.10, 0.17, -0.47)), (9, (0.10, 0.06, -0.49)), (n - 1, (0.09, 0.06, -0.48))], [(0, 1.5), (n - 1, 1.4)])
    m.set_foot("n", [(0, (-0.10, 0.12, -0.49)), (4, (-0.11, 0.22, -0.45)), (10, (-0.10, 0.06, -0.49)), (n - 1, (-0.08, 0.06, -0.50))], [(0, 1.5), (n - 1, 1.4)])
    m.legs(0.15)
    flat(m, [(0, (0.10, 1.11, 0.19)), (3, (0.11, 1.10, 0.13)), (8, (0.13, 1.06, 0.12)), (14, (0.16, 1.00, 0.10)), (n - 1, (0.18, 0.90, 0.09))])
    m.look([(0, (0, 0.3, 2.5)), (n - 1, (0, 0.5, 3))], 0.8)
    m = rises(m, n - 1, False)[0]
    C.elbows(m)
    C.calm(m, most=0.085, turn=0.055)
    return m.out()


# ── coming down. Each begins the moment he touches the grass (frame DOWN_ of a jump), so the game can put any of them behind any jump ──────────────────────
TOUCH = dict(h=(0, 0.44, 0), t=(0.24, 0, 0), b=(0.14, 0, 0), eye=(0, 0.8, 3), **WIDE)


@move
def ldTrip():
    # one foot down and the other catches it: pitched forward, arms going round, three long steps before he has himself again
    n = 34
    slow = dict(vel=(k1([(0, 2.2), (8, 1.7), (18, 1.3), (27, 1.7), (n - 1, 2.3)], n), k1([(0, 0), (6, 0.25), (15, 0), (n - 1, 0)], n)), yaw=np.zeros(n))
    return draw(n, [(0, TOUCH), (8, dict(e="io", h=(0.05, 0.385, 0.09), t=(0.84, -0.16, 0.18), b=(0.10, -0.10, 0.1), eye=(0.3, 0.3, 1.5), l=(0.43, 0.76, 0.14), lf=(0.8, 0.2, 0.5), lp=(0, -0.95, 0.2), le=(0.7, 0.1, -0.7), r=(0.36, 0.94, 0.08), rf=(0.4, 0.9, 0.2), rp=(0, -0.2, 0.95), re=(0.8, -0.3, -0.5))),
                    (16, dict(e="io", h=(-0.03, 0.365, 0.08), t=(0.88, 0.16, -0.15), b=(0.02, 0.10, -0.1), l=(0.37, 0.93, 0.06), lf=(0.4, 0.9, 0.1), lp=(0, -0.2, 0.95), le=(0.8, -0.3, -0.5), r=(0.43, 0.68, 0.12), rf=(0.8, -0.1, 0.5), rp=(0, -0.95, 0.2), re=(0.7, 0.1, -0.7))),
                    (26, dict(e="io", h=(0, 0.43, 0.04), t=(0.52, 0, 0.08), b=(0.10, 0, 0), eye=(0, 0.9, 5), **C.LOOSE)), (n - 1, dict(e="io", h=(0, 0.485, 0.02), t=(0.26, 0, 0), eye=(0, 0.95, 6), **C.LOOSE))],
                slow["vel"], [("n", -1, 3.6, 0.07), ("p", 4.4, 9.8, -0.02, -0.03), ("n", 10.6, 17.0, 0.12, 0.09), ("p", 17.6, 24.0, 0.11, 0.07)], every=8.5, stance=5.0, tight=1.1).out()


@move
def ldBack():
    # nothing under him: he comes down sitting, rolls onto his back with his feet in the air, and is up again
    n = 24
    m = Man(n, [(0, 0.5), (8, 0.35), (16, 0.0), (n - 1, 0.0)])
    m.steps([("p", -9, n + 9), ("n", -9, n + 9)])
    m.trunk([(0, 0.44), (4, 0.27), (7, 0.13), (10, 0.092), (n - 1, 0.09)], [(0, -0.20), (4, -0.45), (8, -1.05), (12, -1.48), (17, -1.42), (n - 1, -1.45)], back=[(0, 0.2), (6, 0.45), (12, 0.15), (n - 1, 0.1)])
    m.set_foot("p", [(0, (0.12, 0.06, 0.10)), (4, (0.12, 0.10, 0.30)), (9, (0.12, 0.34, 0.42)), (13, (0.11, 0.44, 0.36)), (19, (0.09, 0.08, 0.44)), (n - 1, (0.09, 0.05, 0.44))], [(0, 0), (n - 1, 0)])
    m.set_foot("n", [(0, (-0.12, 0.05, 0.02)), (4, (-0.12, 0.08, 0.24)), (9, (-0.13, 0.26, 0.44)), (13, (-0.12, 0.38, 0.40)), (19, (-0.09, 0.07, 0.42)), (n - 1, (-0.09, 0.05, 0.42))], [(0, 0), (n - 1, 0)])
    m.legs(0.2)
    for s, x in (("p", 1), ("n", -1)):
        m.arm(s, [(0, (x * 0.37, 0.78, 0.14)), (6, (x * 0.40, 0.72, 0.06)), (11, (x * 0.42, 0.72, 0.07)), (n - 1, (x * 0.36, 0.62, 0.07))], [(0, (x * 0.6, 0.0, 0.7)), (n - 1, (x * 0.8, -0.3, 0.3))], [(0, (0, -0.9, 0.2)), (10, (0, -0.2, -0.95)), (n - 1, (0, -0.1, -0.95))], [(0, (x * 0.7, -0.1, -0.7))])
    m.look([(0, (0, 1.2, 2)), (10, (0, 1.6, 0.6)), (n - 1, (0, 1.2, 1.5))], 0.6)
    m = rises(m, n - 1, True)[0]
    C.elbows(m)
    C.calm(m, most=0.098, turn=0.055)
    GROUND.add("ldBack")
    return m.out()


@move
def auUp2():
    # off both feet, long and straight: toes pointed at the grass, one leg a little in front, everything stretched
    return air("auUp2", ((0.07, 0.07, 0.09, 1.1), (0.09, 0.085, -0.13, 1.15)), 0.35, trunk=(0.0, 0.10, 0.10), chest=(-0.10, 0.10, 0.18), low=0.38, eye=(0.4, 1.9, 0.9), land=(("p", 0.12, 0.07), ("n", 0.11, -0.07)))


@move
def auRun2():
    # off the other foot, straight up and long: one knee driven up, the leg he left with hanging under him, hips open, chest out
    return air("auRun2", ((KNEE[0], *HANG[1:]), (HANG[0], *KNEE[1:])), 2.5, take=("p",), trunk=(-0.10, 0, 0), chest=(-0.22, 0, -0.08), land=(("n", 0.05, 0.08), ("p", 0.05, 0.05)), eye=(0, 1.9, 1.2), **RUN)


INFO = dict(auUp2=("ctJump", "Jump: long and straight"), auRun2=("ctJump", "Jump: out of a run, one knee up"), auHang=("ctJump", "Jump: out of a run, legs long behind"), auTurn=("ctJump", "Jump: out of a run, turned to the ball"), auLean=("ctJump", "Jump: out of a run, over to the side"), ldTrip=("miss1", "Down: catches his foot, saves it"), ldBack=("ctDive", "Down: on his back and up again"), auDive=("ctJump", "Dive: laid out in the air"), ldChest=("miss1", "Down: on his chest and up again"), auUp=("ctJump", "Jump: straight up"), auRun=("ctJump", "Jump: out of a run"), auSide=("ctJump", "Jump: to the side"), auBack=("ctBack", "Jump: backwards"))
