"""Pack nba-chase: blocks from behind and what they do to the man, two dives, a look afterwards (marks: Hoops gameplay's plays.ts).
Every block goes up the same way: he is off one foot, right hand reaching over the man in front, and nothing in it says whether it will
work. Frame 9 is hand on ball; the game says how many steps that is from take-off, and what it was only then. So each of them is `UP`
as far as 9 and its own after. k_up is the one that comes to nothing: a hand short. Drawn with the ball on his right.
  python scripts/athlete/hoops2/chase.py"""
from kit import *
from defense import BAL, KICK, LOW, M, OPEN, RISE, TALL, TUCK
from passes import CS, DN, READY, SIDE2, BOTH

P = Pack("nba-chase")
C = 9  # hand on ball

# ── going up behind him ─────────────────────────────────────────────────────
RUNR = arm(-0.27, 0.62, -0.06, (-0.1, -0.35, 0.93), (0.4, -0.85, 0.2), (-0.6, -0.2, -0.75))
RUNL = arm(-0.22, 0.72, 0.24, (0.05, 0.45, 0.88), (0.5, -0.6, 0.5), (-0.8, -0.5, -0.3))
OVER = arm(-0.10, 1.165, 0.19, (0.0, 0.95, 0.30), (0.0, -0.28, 0.96), (-0.92, -0.15, 0.05))
ALSO = arm(-0.25, 1.05, 0.17, (-0.2, 0.85, 0.48), (0.15, -0.4, 0.9), (-0.85, -0.45, -0.05))
UP = [
    (0, dict(B=(0.475, -0.02, 0.24), s=(0.10, 0, 0), R=RUNR, L=RUNL, e=(0, 1.7, 2))),
    (3, dict(B=(0.545, 0.0, 0.12, -0.10), s=(-0.02, -0.05, 0), R=at(RISE, 0.0, -0.06, 0.02), L=at(RISE, 0, -0.12, 0.03), e=(0, 1.9, 1.4))),
    (6.5, dict(B=(0.562, 0.0, 0.05, -0.02), s=(-0.08, 0, 0.02), R=at(OVER, -0.06, -0.05, -0.07), L=at(ALSO, 0, -0.04, -0.02))),
    (C, dict(B=(0.566, 0.0, 0.10, 0.08), s=(-0.02, 0.06, 0.04), R=OVER, L=ALSO, e=(0, 1.85, 1.6))),
]
DEEP = dict(B=(0.385, -0.085, 0.40), s=(0.22, 0, 0), c=(0.05, 0, 0), A=OUT, e=(0, 1.2, 2.5))


def chase(after, right=TUCK, left=KICK, twist=0.0, land=None, end=None, balls=None, marks=None):
    """after: what comes of it, frames 10 to 16 in the air; land: (from frame 17) how he comes down."""
    ft = lambda k, z, w: [(0, w, FL, z, 0), (2, w - 0.015, FL + 0.01, z, 0.7), (7, *k), (12, *k[:3], k[3] * 0.85), (15.4, 0.19, 0.085, z, 0.4), (17, 0.205, FL, z, 0), (24, 0.205, FL, z, 0)]
    keys = [(f, dict(p)) for f, p in UP] + after + (land or [(17, dict(B=(0.535, -0.01, 0.06, twist))), (20, dict(DEEP, B=(0.385, -0.085, 0.40, twist * 0.8)))])
    return draw(25, keys, right=ft(right, 0.06, 0.17), left=ft(left, -0.10, 0.17), up=(2, 17), start=None, balls=balls,
                end=end or dict(B=(0.44, -0.06, 0.28, twist * 0.7), s=(0.14, 0, 0), c=(0.05, 0, 0), A=READY, e=(0, 1.0, 3)), marks=marks or M, turn=1.0, live=0.5)


@P("k_up", "g_high", "Chases him down: a hand short", tags=["chase", "miss"])
def _():
    # his hand shuts on nothing, and his head goes round after the ball
    grab = arm(-0.10, 1.05, 0.33, (0.05, 0.60, 0.80), (0.0, -0.80, 0.60), (-0.92, -0.25, 0.0))
    return chase([(12.5, dict(B=(0.564, 0, 0.12, 0.22), R=at(grab, 0, 0.06, -0.02), L=at(ALSO, -0.03, -0.10, 0.02), e=(1.0, 2.0, 1.8))), (15.8, dict(B=(0.556, 0, 0.10, 0.38), s=(0.02, 0.14, 0), R=at(grab, -0.06, -0.02, -0.04), L=at(OUT, 0, 0.08), e=(2.0, 1.9, 1.2)))], twist=0.42, right=OPEN)


@P("k_slap", "g_block", "Chases him down: slaps it away", tags=["chase", "block"])
def _():
    # across and off the glass side, his whole arm behind it
    thru = arm(0.06, 1.00, 0.33, (0.75, 0.30, 0.58), (0.60, 0.0, -0.80), (-0.75, -0.3, 0.35))
    return chase([(12, dict(B=(0.562, 0, 0.14, 0.42, -0.06), s=(0.04, 0.30, -0.05), c=(0, 0.2, 0), R=thru, L=at(BAL, -0.03, 0.12, 0.0), e=(1.0, 1.7, 2))), (15, dict(B=(0.558, 0, 0.14, 0.52, -0.06), s=(0.08, 0.32, -0.05), R=at(thru, 0.02, -0.14, -0.04), L=BAL, e=(2.2, 1.6, 2)))], twist=0.30)


@P("k_seats", "g_block", "Chases him down: into the seats", tags=["chase", "block", "big"])
def _():
    # the roundhouse: he is turned right round by it in the air
    thru = arm(0.02, 1.03, 0.36, (0.45, 0.50, 0.74), (0.35, -0.75, 0.55), (-0.85, -0.25, 0.25))
    far = arm(0.10, 0.72, 0.27, (0.80, -0.35, 0.48), (0.35, -0.60, -0.72), (-0.75, -0.45, 0.35))
    return chase([(11.2, dict(B=(0.564, 0, 0.20, 0.42, -0.10), s=(0.10, 0.32, -0.08), c=(0.03, 0.2, 0), R=thru, L=at(BAL, -0.05, 0.22, 0.04), e=(1.4, 1.9, 2))), (14.6, dict(B=(0.556, 0, 0.24, 0.80, -0.12), s=(0.16, 0.42, -0.08), c=(0.04, 0.25, 0), R=far, L=at(BAL, -0.05, 0.14, -0.04), e=(3, 1.7, 1.2)))], right=OPEN, left=KICK, twist=0.62)


@P("k_tip", "g_block", "Chases him down: gets a fingertip on it", tags=["chase", "block"])
def _():
    # all wrist: his arm stays up there and only his fingers go
    up = arm(-0.11, 1.15, 0.20, (0.05, 0.98, 0.05), (0.0, 0.05, 1.0), (-0.92, -0.15, 0.05))
    flick = arm(-0.10, 1.12, 0.29, (0.05, 0.62, 0.78), (0.0, -0.78, 0.62), (-0.92, -0.15, 0.05))
    return chase([(10.6, dict(R=up)), (12.4, dict(B=(0.564, 0, 0.12, 0.06), R=flick, L=at(ALSO, -0.02, -0.10), e=(0.2, 2.1, 2))), (15.4, dict(B=(0.558, 0, 0.12, 0.04), R=at(flick, -0.06, -0.10, -0.03), L=at(OUT, 0, 0.12)))], right=OPEN, left=KICK, twist=0.03)


@P("k_reject", "g_block", "Throws it back with both hands", tags=["chase", "block", "big"])
def _():
    # the other hand is there too, and they go down through it together
    top = arm(-0.105, 1.10, 0.27, (0.05, 0.80, 0.60), (0.10, -0.60, 0.80), (-0.92, -0.2, 0.0))
    push = arm(-0.105, 0.94, 0.42, (0.05, 0.35, 0.94), (0.05, -0.93, 0.35), (-0.90, -0.35, 0.0))
    return chase([(10.4, dict(R=top, L=top)), (13, dict(B=(0.558, -0.02, 0.32), s=(0.20, 0, 0), c=(0.06, 0, 0), A=push, e=(0, 1.3, 3))), (15.6, dict(B=(0.552, -0.02, 0.28), s=(0.18, 0, 0), A=at(push, -0.06, -0.16, -0.06)))], right=(0.20, 0.24, -0.10, 0.9), left=(0.20, 0.24, -0.10, 0.9),
        land=[(17, dict(B=(0.53, -0.01, 0.12))), (20, dict(DEEP, A=at(OUT, -0.03, 0.05, 0.05)))])


def onto(R, L, both):
    """On the glass from 9 to 14 (ten steps of the game), then down into both his hands: his arms are their own until then."""
    def do(m):
        n = m.n
        m.ball = curve([(0, (-0.10, 1.12, 0.34)), (C, (-0.10, 1.175, 0.345)), (14, (-0.10, 1.13, 0.35)), (17, (-0.04, 0.90, 0.31)), (20, (0, 0.70, 0.26)), (24, (0, 0.62, 0.25))], n)
        w = np.clip((np.arange(n) - 13.5) / 4.5, 0, 1)
        w = w * w * (3 - 2 * w)
        for s, keys in (("n", R), ("p", L)):
            held(m, s, [(0, BOTH, SIDE2), (n - 1, BOTH, SIDE2)], 99, [(0, *READY[:3])])
            keep = m.q.copy()
            free(m, s, keys)
            for a in ARMS:
                m.q[:, ID[a + s]] = slerp(m.q[:, ID[a + s]], keep[:, ID[a + s]], w)
        on = curve([(0, 0), (7, 0), (9, 1), (n - 1, 1)], n)[:, 0]
        m.grip[:, 0] = on if both else np.where(np.arange(n) >= 17, 1.0, w)
        m.grip[:, 1] = on
    return do


GOR = [(f, p["R"]) for f, p in UP]
GOL = [(f, p["L"]) for f, p in UP]
UNDER = arm(-0.09, 0.88, 0.32, (0.15, 0.60, 0.78), (0.60, 0.45, 0.65), (-0.90, -0.4, -0.05))
DOWN = [(17, dict(B=(0.535, -0.01, 0.12), e=(0, 1.4, 1.6))), (20, dict(B=(0.40, -0.08, 0.36), s=(0.18, 0, 0), c=(0.05, 0, 0), e=(0, 1.1, 2.5)))]
HAS = dict(B=(0.44, -0.06, 0.28), s=(0.14, 0, 0), c=(0.05, 0, 0), e=(0, 1.05, 4))


@P("k_pin", "g_block", "Pins it on the glass", tags=["chase", "block", "pin"])
def _():
    # one flat hand holds it there, his eyes on it; the other comes under it as he drops, and it is his
    hold = arm(-0.10, 1.150, 0.27, (0.0, 0.97, 0.24), (0.0, -0.22, 0.97), (-0.92, -0.15, 0.0))
    return chase([(13.6, dict(B=(0.560, 0, 0.08, 0.05), e=(0, 2.1, 1.6)))], right=TUCK, left=KICK, land=DOWN, end=HAS,
        balls=onto(GOR + [(10.6, hold), (13.6, at(hold, 0, -0.02, 0.01)), (17, UNDER), (24, UNDER)], GOL + [(13.6, at(ALSO, 0.08, -0.08, 0.05)), (17, UNDER), (24, UNDER)], False))


@P("k_pin2", "g_block", "Pins it with both hands", tags=["chase", "block", "pin", "big"])
def _():
    hold = arm(-0.135, 1.130, 0.27, (0.12, 0.92, 0.34), (0.25, -0.30, 0.92), (-0.92, -0.2, 0.0))
    both = [(10.8, hold), (13.6, at(hold, 0, -0.01, 0.01)), (17, UNDER), (24, UNDER)]
    return chase([(13.6, dict(B=(0.560, 0, 0.10), e=(0, 2.1, 1.6)))], right=(0.20, 0.22, -0.10, 0.9), left=(0.20, 0.26, -0.14, 1.0), land=DOWN, end=HAS, balls=onto(GOR + both, GOL + both, True))


@P("k_by", "g_fly", "Chases him down: too soon, and flies by", tags=["chase", "miss"])
def _():
    # he has gone past before there is anything to block: arms in, and round to see it go in behind him
    tk = arm(-0.24, 0.80, 0.22, (0.1, 0.55, 0.82), (0.5, -0.5, 0.7), (-0.8, -0.55, -0.2))
    return chase([(12.5, dict(B=(0.556, 0, 0.10, -0.45, 0.08), s=(0.02, -0.25, 0.04), R=tk, L=at(tk, -0.03, -0.05, 0), e=(-2.0, 1.7, 1.4))), (15.5, dict(B=(0.55, 0, 0.08, -0.80, 0.08), s=(0.04, -0.35, 0.02), c=(0, -0.2, 0), A=at(tk, -0.03, -0.10, -0.03), e=(-3, 1.7, 0.2)))], right=OPEN, left=TUCK, twist=-0.70)


@P("k_foul", "g_fly", "Chases him down: all arm, and a whistle", tags=["chase", "miss", "foul"])
def _():
    # down across him, and both hands straight up in the air about it
    dn = arm(-0.07, 0.86, 0.36, (0.15, 0.05, 0.98), (0.05, -0.98, 0.05), (-0.90, -0.30, 0.0))
    me = arm(-0.27, 0.99, 0.10, (-0.15, 0.96, 0.2), (0.15, -0.2, 0.97), (-0.75, -0.65, 0.0))
    return chase([(12.4, dict(B=(0.556, 0, 0.24, 0.10), s=(0.14, 0.08, 0), R=dn, L=at(OUT, 0, 0.16), e=(0, 1.2, 1.6))), (15.4, dict(B=(0.55, 0, 0.16, 0.06), s=(0.06, 0, 0), R=at(dn, -0.12, -0.08, -0.06), L=OUT))],
        land=[(17, dict(B=(0.535, -0.01, 0.08))), (20.5, dict(B=(0.43, -0.07, 0.18), s=(0.06, 0, 0), c=(-0.02, 0, 0), A=at(me, 0, -0.06, 0.02), e=(1.0, 1.1, 3)))], end=dict(B=(0.47, -0.04, 0.10), s=(0.02, 0, 0), c=(-0.04, 0, 0), A=me, e=(1.6, 1.05, 3)))


# ── the man it was done to: in the air when it goes, down nine frames later, and then he may move ────────────


def lost(up_, land, twist=0.0, right=(0.15, 0.20, -0.08, 0.9), left=(0.13, 0.30, 0.14, 0.4), end=None):
    ft = lambda k, z: [(0, *k), (4, *k[:3], k[3] * 0.9), (7.6, 0.18, 0.085, z, 0.4), (9, 0.195, FL, z, 0), (21, 0.195, FL, z, 0)]
    return draw(22, up_ + land, right=ft(right, -0.05), left=ft(left, 0.05), up=(0, 9), start=None, end=end or dict(STAND, B=(0.47, -0.03, 0.10, twist * 0.6), e=(0, 1.0, 4)), marks=[0, 3, 9, 14, 21], turn=1.0, live=0.5)


SHOT = arm(-0.11, 1.12, 0.22, (0.0, 0.80, 0.60), (0.0, -0.60, 0.80), (-0.9, -0.3, 0.05))
HELP = arm(-0.20, 0.90, 0.26, (0.1, 0.80, 0.58), (0.75, -0.1, 0.65), (-0.85, -0.5, -0.1))


@P("v_strip", "x_back", "Blocked: it is gone from his hand", tags=["blocked"])
def _():
    # his hand is knocked down with nothing in it; he looks at it, and then behind him
    gone = arm(-0.17, 0.90, 0.33, (0.05, 0.15, 0.98), (0.05, -0.98, 0.15), (-0.9, -0.35, 0.0))
    return lost([(0, dict(B=(0.555, 0, 0.02), s=(-0.05, 0, 0), R=SHOT, L=HELP, e=(0, 1.9, 1.5))), (3.5, dict(B=(0.548, 0, 0.16, 0.08), s=(0.12, 0.08, 0), c=(0.05, 0, 0), R=gone, L=at(OUT, 0, 0.14), e=(0, 1.1, 1.2)))],
        [(9, dict(B=(0.51, -0.02, 0.14, 0.05), s=(0.10, 0, 0), R=at(OUT, 0, 0.05, 0.08), L=OUT)), (12, dict(B=(0.41, -0.07, 0.30, 0.10), s=(0.16, 0.1, 0), A=OUT, e=(1.4, 1.0, 2))), (17, dict(B=(0.445, -0.05, 0.20, 0.30), s=(0.08, 0.28, 0), c=(0, 0.25, 0), e=(4, 1.05, -0.8)))], end=dict(STAND, B=(0.465, -0.03, 0.12, 0.22), s=(0.05, 0.2, 0), c=(0, 0.15, 0), e=(4, 1.05, 0.2)))


@P("v_back", "x_back", "Blocked: it comes straight back at him", tags=["blocked", "big"])
def _():
    # both arms thrown back over him, and he lands on his heels
    fl = arm(-0.27, 1.04, 0.02, (-0.25, 0.92, -0.3), (0.1, 0.3, 0.95), (-0.8, -0.45, 0.2))
    return lost([(0, dict(B=(0.555, 0, 0.02), s=(-0.05, 0, 0), R=SHOT, L=HELP, e=(0, 1.9, 1.5))), (4, dict(B=(0.545, -0.02, -0.20), s=(-0.18, 0, 0), c=(-0.10, 0, 0), R=fl, L=at(fl, -0.02, -0.10, 0.04), e=(0, 1.5, 2)))],
        [(9, dict(B=(0.50, -0.05, -0.12), s=(-0.06, 0, 0), A=at(OUT, -0.05, 0.16, 0.02))), (12.5, dict(B=(0.40, -0.13, 0.10), s=(0.14, 0, 0), c=(0.05, 0, 0), A=at(OUT, -0.04, 0.05, 0.12), e=(0, 1.0, 2.5))), (17, dict(B=(0.44, -0.07, 0.18), s=(0.08, 0, 0)))], right=(0.17, 0.18, 0.05, 0.5), left=(0.16, 0.24, 0.18, 0.2))


@P("v_pinned", "x_back", "Blocked: it is stuck up there", tags=["blocked", "pin"])
def _():
    # he comes down without it, still looking up at it on the glass
    return lost([(0, dict(B=(0.555, 0, 0.02), s=(-0.05, 0, 0), R=SHOT, L=HELP, e=(0, 1.9, 1.5))), (4, dict(B=(0.550, 0, -0.02), s=(-0.10, 0, 0), c=(-0.06, 0, 0), R=at(SHOT, -0.08, -0.12, 0.0), L=at(HELP, -0.05, -0.08), e=(0, 2.2, 1.4)))],
        [(9, dict(B=(0.515, -0.02, 0.0), s=(-0.08, 0, 0), c=(-0.06, 0, 0), A=at(OUT, 0, 0.12, 0.08), e=(0, 2.2, 1.2))), (12.5, dict(B=(0.425, -0.05, 0.12), s=(0.0, 0, 0), c=(-0.06, 0, 0), A=OUT, e=(0, 2.1, 1.2))), (17, dict(B=(0.455, -0.04, 0.10), s=(0.02, 0, 0), e=(0, 1.6, 1.8)))])


# ── on the floor after it: flat out in six frames, and up in ten with it, or down for twenty without ─────────
OUTL = arm(-0.10, 0.99, 0.34, (0.05, 0.75, 0.66), (0.35, -0.60, 0.72), (-0.8, 0.1, 0.55))


def dive(n, flat, rise, end, marks):
    at_ = lambda f, w, y, z, t: (f, w, y, z, t)
    back = [at_(5.5, 0.12, 0.10, -0.62, 1.35), at_(flat, 0.12, 0.075, -0.62, 1.40)]
    r = [at_(0, 0.17, FL, -0.12, 0.6), at_(2.5, 0.14, 0.12, -0.42, 1.2), *back, at_(rise, 0.17, 0.09, -0.16, 0.8), at_(n - 3, 0.19, FL, -0.06, 0), at_(n - 1, 0.19, FL, -0.06, 0)]
    l = [at_(0, 0.15, FL, 0.16, 0), at_(3, 0.14, 0.14, -0.30, 1.1), *back, at_(rise - 1.5, 0.19, 0.08, 0.10, 0.1), at_(n - 3, 0.19, FL, 0.07, 0), at_(n - 1, 0.19, FL, 0.07, 0)]
    return dict(right=r, left=l, up=(1, n - 4), start=None, end=end, marks=marks, turn=1.0, live=0.3, knees=0.5)


def scooped(keys):
    """His own arms out to it, and then both hands on it under his chest, wherever his chest is."""
    def do(m):
        n = m.n
        # (Along the floor to him, and up with him: never under it.)
        m.ball = curve([(0, (0, 0.075, 0.70)), (6, (0, 0.075, 0.66)), (8, (0, 0.078, 0.58)), (10.5, (0, 0.085, 0.45)), (13.5, (0, 0.20, 0.36)), (16.5, (0, 0.38, 0.27)), (n - 1, (0, 0.43, 0.245))], n)
        w = np.clip((np.arange(n) - 5.0) / 4.5, 0, 1)
        w = w * w * (3 - 2 * w)
        for s in "np":
            held(m, s, [(0, BOTH, SIDE2), (n - 1, BOTH, SIDE2)], 99, [(0, *READY[:3])])
            keep = m.q.copy()
            free(m, s, keys)
            for a in ARMS:
                m.q[:, ID[a + s]] = slerp(m.q[:, ID[a + s]], keep[:, ID[a + s]], w)
        m.grip[:, :] = curve([(0, 0), (4, 0), (6, 1), (n - 1, 1)], n)
    return do


@P("n_dive", "x_slip", "Dives on a loose ball, and has it", tags=["dive"])
def _():
    # laid right out for it, it is pulled in under his chest, a knee comes through and he is up with it
    in_ = arm(-0.13, 0.68, 0.20, (0.35, 0.25, 0.90), (0.97, 0.0, -0.15), (-0.9, -0.35, -0.3))
    k = [(0, dict(B=(0.40, 0.02, 0.62), s=(0.16, 0, 0), A=at(READY, 0.04, 0.08, 0.10), e=(0, 0.3, 2.5))), (3, dict(B=(0.27, 0.06, 1.12), s=(0.02, 0, 0), A=at(OUTL, -0.02, -0.06), e=(0, 0.2, 2.5))), (6, dict(B=(0.135, 0.06, 1.42), s=(-0.14, 0, 0), c=(-0.12, 0, 0), A=OUTL, e=(0, 0.3, 3))),
         (8, dict(B=(0.150, 0.03, 1.30), s=(-0.20, 0, 0), c=(-0.14, 0, 0), e=(0, 0.4, 3))), (10.5, dict(B=(0.215, 0.0, 1.10), s=(-0.10, 0, 0), c=(-0.06, 0, 0), A=in_, e=(0, 0.5, 3))), (13.5, dict(B=(0.325, -0.03, 0.80), s=(0.08, 0, 0), c=(0.02, 0, 0), A=at(in_, 0, 0.08, 0.09), e=(0, 0.8, 3))), (16.5, dict(B=(0.415, -0.05, 0.38), s=(0.13, 0, 0), A=at(in_, 0, 0.02, 0.03), e=(0, 0.98, 3.6)))]
    arms = [(0, at(READY, 0.04, 0.08, 0.10)), (3, at(OUTL, -0.02, -0.06)), (6, OUTL), (10, in_), (21, in_)]
    return draw(22, k, balls=scooped(arms), **dive(22, 7.5, 12.5, dict(B=(0.44, -0.05, 0.28), s=(0.12, 0, 0), A=in_, e=(0, 1.05, 4)), [0, 3, 6, 9, 21]))


@P("n_divemiss", "x_slip", "Dives on a loose ball, and it's gone", tags=["dive", "miss"])
def _():
    # slides out along the floor, slaps it, and pushes himself up again
    slap = arm(-0.24, 0.90, 0.33, (0.0, 0.80, 0.60), (0.1, -0.60, 0.80), (-0.8, 0.0, 0.5))
    prop = arm(-0.24, 0.74, 0.34, (0.1, 0.35, 0.93), (0.1, -0.93, 0.35), (-0.8, -0.2, 0.0))
    k = [(0, dict(B=(0.40, 0.02, 0.62), s=(0.16, 0, 0), A=at(READY, 0.04, 0.08, 0.10), e=(0, 0.3, 2.5))), (3, dict(B=(0.27, 0.06, 1.12), s=(0.02, 0, 0), A=at(OUTL, -0.02, -0.06), e=(0, 0.2, 2.5))), (6, dict(B=(0.135, 0.06, 1.42), s=(-0.14, 0, 0), c=(-0.12, 0, 0), A=OUTL, e=(0, 0.3, 3))),
         (10, dict(B=(0.130, 0.05, 1.44), s=(-0.12, 0, 0), c=(-0.10, 0, 0), A=slap, e=(0, 0.4, 3))), (15, dict(B=(0.19, 0.0, 1.22), s=(-0.08, 0, 0), A=prop, e=(0, 0.6, 3))), (20, dict(B=(0.34, -0.03, 0.70), s=(0.14, 0, 0), A=at(READY, 0, 0.02), e=(0, 0.9, 3)))]
    return draw(27, k, **dive(27, 13.5, 19.5, dict(STAND, B=(0.45, -0.04, 0.22), e=(0, 1.0, 4)), [0, 3, 6, 15, 26]))


# ── after: short, and gone the moment he is needed ──────────────────────────
@P("e_stare", "e_flex", "Stares at him, and doesn't blink", tags=["after"])
def _():
    # chin up, chest out, arms hung away from his sides, and he leans in to say it with his face
    hang = fist(-0.285, 0.615, 0.03, (-0.10, -0.97, 0.20), (0.97, -0.1, 0.05), (-0.65, -0.1, -0.75))
    tall = dict(B=(0.535, 0.0, -0.05), s=(-0.08, 0, 0), c=(-0.10, 0, 0), A=hang, e=(0, 1.2, 3))
    return draw(30, [(6, tall), (12, dict(B=(0.532, 0.02, 0.08), s=(0.03, 0, 0), c=(-0.08, 0, 0), A=at(hang, -0.015, 0.01, -0.03), e=(0, 0.86, 3))), (22, dict(B=(0.533, 0.02, 0.07), A=at(hang, -0.015, 0.0, -0.03)))], end=tall, wide=0.17, knees=0.4)


@P("e_no", "e_flex", "Not in here: both palms wave it off", tags=["after"])
def _():
    # low, twice across and back, his head going with it
    x = arm(-0.02, 0.72, 0.33, (0.75, 0.15, 0.62), (0.05, -0.98, 0.1), (-0.9, -0.4, 0.0))
    o = arm(-0.31, 0.72, 0.24, (-0.35, 0.10, 0.92), (0.05, -0.98, 0.1), (-0.8, -0.5, -0.2))
    return draw(30, [(4, dict(B=(0.52, -0.02, 0.10), s=(0.02, 0, 0), R=at(x, -0.06, 0.03), L=at(x, -0.06, -0.05, 0.02), e=(0.8, 1.05, 3))), (9, dict(A=o, e=(-0.8, 1.05, 3))), (14, dict(R=at(x, -0.06, 0.03), L=at(x, -0.06, -0.05, 0.02), e=(0.8, 1.05, 3))), (20, dict(B=(0.525, -0.01, 0.04), A=at(o, -0.01, 0.01), e=(-0.5, 1.05, 3)))], end=dict(STAND, B=(0.525, -0.01, 0.0), e=(0, 1.05, 4)), wide=0.18, knees=0.45)


if __name__ == "__main__":
    P.write()
