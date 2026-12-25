"""The arcade's dunks beyond the core (docs/arcade-moves-catalog.md, pack nba-dunks). Keyed the way rim.py keys the core's, on the
body arcade_acts.finish gives them: ball (frame, place), how each hand lies on it and when it lets go, the shapes his legs make,
hips, spine and chest (frame, bows, turns left, tips right). Marks: start, off the floor, through the rim, landed, end."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import acts, arcade_acts, rim
from arcade import BALL
from arcade_acts import LEGS, finish
from arcade_dunks_more import MORE, MOREFEET, more
from arcade_lands import LAND_OF
from arcade_moves import READY
from bodymath import *
from hoops import ALONG, PALM, R as HOOP
from rim import BOTH, BOTHBACK, BOTHSLAM, BOTHUP, COCK, FARR, HIPR, LOAD, OUTR, OVER, SIDE, SLAM, UPR, flip

LEGS.update({
    # (right foot, toes down), (left foot, toes down)
    "chest": ((-0.13, 0.52, 0.20), 0.6, (0.10, 0.12, -0.26), 1.15, 0.2),
    "eagle": ((-0.40, 0.24, 0.02), 0.5, (0.40, 0.24, 0.02), 0.5, 0.5),
    "ball": ((-0.15, 0.42, 0.10), 0.9, (0.15, 0.42, 0.10), 0.9, 0.5),
    "pike": ((-0.10, 0.40, 0.36), 0.1, (0.10, 0.38, 0.34), 0.1, 0.2),
    "cycleA": ((-0.10, 0.36, 0.26), 0.2, (0.10, 0.20, -0.32), 1.2, 0),
    "cycleB": ((-0.10, 0.20, -0.32), 1.2, (0.10, 0.36, 0.26), 0.2, 0),
    "arrow": ((-0.07, 0.05, -0.10), 1.2, (0.07, 0.05, -0.12), 1.2, 0),
    "over": ((-0.16, 0.50, 0.30), 0.3, (0.12, 0.10, -0.16), 1.1, 0.5),
})
GUIDE = ([(0, SIDE, (-0.8, -0.5, -0.3))], 8)


def held(m, two, air=1.5, hop=0):
    """The ball lies on the palm that has it, and how far the game carries him while he does it."""
    G, P = fk(m["q"], m["h"])
    n = len(m["q"])
    on = m["grip"] >= 0.7
    best, far = m["ball"].copy(), np.full(n, 9.0)
    for k, s in enumerate("pn"):
        i = ID["hand" + s]
        c = P[:, i] + rot(G[:, i], np.repeat(ALONG[s][None], n, 0)) * 0.064 + rot(G[:, i], np.repeat(PALM[s][None], n, 0)) * (HOOP + 0.024)
        d = np.linalg.norm(c - m["ball"], axis=1)
        use = on[:, k] & (d < far)
        best[use], far[use] = c[use], d[use]
    move = np.where(far < 9, 1, 0)[:, None] * (best - m["ball"])
    k = np.array([0.25, 0.5, 0.25])
    soft = np.stack([np.convolve(np.r_[move[:1, j], move[:, j], move[-1:, j]], k, "valid") for j in range(3)], 1)
    ball = np.where((far < 9)[:, None], m["ball"] + soft, m["ball"])
    L, _, N, E = m["marks"][1:]
    # (Off both feet he has stopped to jump; off one he is still running.)
    v = np.where(np.arange(n) < L, np.where(np.arange(n) < hop, 2.2, 0) if two else 2.45, np.where(np.arange(n) < N, air, 0))
    go = np.cumsum(v) / 30 - v[0] / 30
    # A foot is down while its toes are on the floor and the floor isn't going by under them.
    c = np.zeros(n, int)
    for k, s in enumerate("pn"):
        t = P[:, ID["toe" + s]] + np.stack([0 * go, 0 * go, go], 1)
        w = np.maximum(np.linalg.norm(np.diff(t[:, [0, 2]], axis=0, append=t[-1:, [0, 2]]), axis=1), np.linalg.norm(np.diff(t[:, [0, 2]], axis=0, prepend=t[:1, [0, 2]]), axis=1)) * 30
        c |= ((t[:, 1] < 0.024) & (w < 0.14)).astype(int) << k
    c[L:N] = 0
    return dict(m, ball=ball, c=c, go=np.stack([0 * go, go], 1))


def dunks(C):
    o = {}
    F = lambda **k: k  # (drawn in make(), once it has a name)
    # all the way round in the air, one hand
    o["d_360"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (-0.08, 0.55, 0.19)), (10, (-0.12, 0.84, 0.17)), (14, (-0.20, 1.06, 0.10)), (17, (-0.14, 1.17, 0.08)), (20, (-0.06, 1.12, 0.215))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, COCK, UPR), (17, OVER, UPR), (20, SLAM, FARR)], 20), left=GUIDE, own=True, off="wing", legs=[(13, "eagle"), (17, "bent"), (20, "trail"), (25, "long")],
        hips=[(0, 0, 0, 0), (8, 0, 0.15, 0), (13, 0.05, 2.4, 0.1), (17, 0, 4.9, 0.08), (20, 0, 6.05, 0), (24, 0, 6.283, 0), (42, 0, 6.283, 0)], spine=[(0, 0.05, 0, 0), (14, -0.10, 0.2, 0.06), (20, 0.14, 0, 0), (23, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (14, 0, 0.25, 0), (20, 0.1, 0.15, 0)], land="wide")
    # under his own leg: from the left hand to the right, then over
    o["d_legs"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (0.06, 0.55, 0.20)), (6, (0.08, 0.60, 0.21)), (10, (0.03, 0.68, 0.30)), (13, (-0.02, 0.50, 0.33)), (15, (-0.26, 0.62, 0.26)), (17, (-0.26, 0.98, 0.02)), (20, (-0.06, 1.12, 0.215))],
        left=([(0, BOTH, OUTR), (10, BOTH, OUTR), (13, ((-0.55, -0.8, 0.2), (0.5, -0.4, 0.75)), (-0.9, 0.1, 0.1))], 13), right=([(0, BOTH, OUTR), (8, BOTH, (-0.95, 0.3, -0.1)), (10, BOTH, (-0.95, 0.3, -0.1)), (13, ((-0.75, -0.6, 0.1), (0.35, -0.5, 0.75)), (-0.7, 0.7, 0.2)), (16, LOAD, OUTR), (18, COCK, UPR), (20, SLAM, FARR)], 20), off="wing", legs=[(12, "over"), (15, "over"), (18, "bent"), (22, "trail"), (26, "long")],
        hips=[(0, 0, 0, 0), (13, -0.05, 0.05, 0.05), (20, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, 0.06, -0.1, -0.06), (17, -0.14, -0.1, 0), (20, 0.16, 0, 0), (23, 0.26, 0, 0)], chest=[(0, 0, 0, 0), (13, 0.0, -0.1, 0), (17, -0.08, -0.25, 0), (20, 0.12, 0.25, 0)], land="wide")
    # over somebody: knee to his chest, a forearm out, everything leaning back before it comes down
    o["d_poster"] = F(L=10, Rl=19, N=30, E=41, lead="n", ball=[(0, (-0.10, 0.56, 0.18)), (10, (-0.20, 0.88, 0.10)), (14, (-0.27, 1.10, -0.10)), (17, (-0.20, 1.18, 0.00)), (19, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (10, LOAD, OUTR), (14, COCK, (-0.8, 0.2, 0.5)), (19, SLAM, FARR)], 19), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 7), off="shield", legs=[(13, "chest"), (18, "chest"), (24, "long")],
        hips=[(0, 0, 0, 0), (14, -0.22, -0.2, 0.12), (19, 0.0, 0.05, 0), (30, 0, 0, 0), (41, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, -0.24, -0.15, 0.1), (19, 0.20, 0.05, 0), (22, 0.3, 0, 0)], chest=[(0, 0, 0, 0), (14, -0.16, -0.35, 0.05), (19, 0.16, 0.3, 0)], land="wide", low=0.45)
    # both hands, back down behind his neck and over like an axe
    o["d_axe"] = F(L=10, Rl=19, N=30, E=41, two=True, ball=[(0, (0, 0.52, 0.2)), (10, (0, 0.95, 0.20)), (13, (0, 1.16, 0.0)), (15, (0, 1.10, -0.13)), (17, (0, 1.18, -0.04)), (19, (0, 1.12, 0.22))],
        right=([(0, BOTH, HIPR), (10, BOTHUP, (-0.9, -0.5, 0.1)), (15, ((-0.8, 0.1, -0.5), (0, 0.2, -1)), (-0.6, 0.5, 0.6)), (19, BOTHSLAM, (-0.95, -0.35, 0.0))], 19), left=([(0, BOTH, HIPR), (10, BOTHUP, (-0.9, -0.5, 0.1)), (15, ((-0.8, 0.1, -0.5), (0, 0.2, -1)), (-0.6, 0.5, 0.6)), (19, BOTHSLAM, (-0.95, -0.35, 0.0))], 19),
        legs=[(14, "bent"), (17, "bent"), (20, "swing"), (25, "long")], hips=[(0, 0, 0, 0), (15, 0.2, 0, 0), (20, -0.18, 0, 0), (30, 0, 0, 0), (41, 0, 0, 0)], spine=[(0, 0.2, 0, 0), (10, 0, 0, 0), (15, -0.42, 0, 0), (19, 0.26, 0, 0), (22, 0.36, 0, 0)], chest=[(0, 0.05, 0, 0), (15, -0.26, 0, 0), (19, 0.18, 0, 0)], land="wide", low=0.44)
    # one arm straight up like a torch, body a line
    o["d_torch"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (-0.09, 0.56, 0.18)), (6, (-0.14, 0.74, 0.18)), (10, (-0.17, 1.05, 0.10)), (13, (-0.15, 1.21, 0.04)), (17, (-0.12, 1.21, 0.08)), (20, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (11, ((-0.05, -0.6, -0.8), (0, 0.8, -0.6)), (-0.9, -0.1, 0.3)), (17, ((-0.05, -0.2, -0.98), (0, 0.98, -0.2)), (-0.85, 0, 0.3)), (20, SLAM, FARR)], 20), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 6), off="out", legs=[(13, "arrow"), (18, "arrow"), (22, "swing"), (26, "long")],
        hips=[(0, 0, 0, 0), (14, 0.1, -0.2, 0.05), (20, -0.05, 0.05, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (14, -0.12, -0.1, -0.1), (20, 0.14, 0.05, 0), (23, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (14, -0.06, -0.2, -0.08), (20, 0.1, 0.25, 0)], land="soft")
    # legs thrown wide, both hands
    o["d_eagle"] = F(L=10, Rl=18, N=29, E=40, two=True, ball=[(0, (0, 0.52, 0.2)), (10, (0, 0.92, 0.2)), (14, (0, 1.17, 0.06)), (16, (0, 1.19, 0.08)), (18, (0, 1.12, 0.215))],
        right=([(0, BOTH, HIPR), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, BOTHUP, (-0.95, 0, 0.3)), (18, BOTHSLAM, (-0.9, 0, 0.2))], 18), left=([(0, BOTH, HIPR), (10, BOTHUP, (-0.9, -0.5, 0.1)), (14, BOTHUP, (-0.95, 0, 0.3)), (18, BOTHSLAM, (-0.9, 0, 0.2))], 18),
        legs=[(13, "eagle"), (19, "eagle"), (24, "split")], spine=[(0, 0.2, 0, 0), (14, -0.10, 0, 0), (18, 0.18, 0, 0), (21, 0.28, 0, 0)], chest=[(0, 0.05, 0, 0), (14, -0.08, 0, 0), (18, 0.12, 0, 0)], land="wide", low=0.45)
    # curled up like a cannonball, then opened out
    o["d_cannon"] = F(L=10, Rl=19, N=30, E=41, two=True, ball=[(0, (0, 0.52, 0.2)), (10, (0, 0.80, 0.22)), (14, (0, 0.80, 0.26)), (16, (0, 1.05, 0.18)), (19, (0, 1.12, 0.215))],
        right=([(0, BOTH, HIPR), (10, BOTHUP, OUTR), (14, BOTH, OUTR), (17, BOTHUP, (-0.9, 0, 0.3)), (19, BOTHSLAM, (-0.8, 0, 0.3))], 19), left=([(0, BOTH, HIPR), (10, BOTHUP, OUTR), (14, BOTH, OUTR), (17, BOTHUP, (-0.9, 0, 0.3)), (19, BOTHSLAM, (-0.8, 0, 0.3))], 19),
        legs=[(13, "ball"), (16, "ball"), (20, "arrow"), (25, "long")], hips=[(0, 0, 0, 0), (14, -0.12, 0, 0), (19, 0.1, 0, 0), (30, 0, 0, 0), (41, 0, 0, 0)], spine=[(0, 0.2, 0, 0), (14, 0.36, 0, 0), (17, -0.12, 0, 0), (19, 0.10, 0, 0), (22, 0.25, 0, 0)], chest=[(0, 0.05, 0, 0), (14, 0.18, 0, 0), (17, -0.1, 0, 0), (19, 0.08, 0, 0)], land="wide", low=0.45)
    # both legs kicked out in front, sitting on nothing
    o["d_pike"] = F(L=10, Rl=18, N=29, E=40, two=True, ball=[(0, (-0.02, 0.52, 0.2)), (10, (-0.06, 0.92, 0.17)), (14, (-0.12, 1.14, 0.0)), (16, (-0.10, 1.18, 0.07)), (18, (-0.05, 1.12, 0.22))],
        right=([(0, BOTH, HIPR), (10, LOAD, OUTR), (14, COCK, UPR), (18, SLAM, FARR)], 18), left=([(0, BOTH, HIPR), (8, BOTHUP, OUTR)], 9), off="wing", legs=[(13, "tuck"), (17, "pike"), (20, "pike"), (25, "long")],
        hips=[(0, 0, 0, 0), (14, 0.08, 0, 0), (18, -0.25, 0, 0), (29, 0, 0, 0), (40, 0, 0, 0)], spine=[(0, 0.2, 0, 0), (14, -0.24, 0, 0), (18, 0.26, 0, 0), (21, 0.3, 0, 0)], chest=[(0, 0.05, 0, 0), (14, -0.12, -0.3, 0), (18, 0.16, 0.25, 0)], land="wide", low=0.45)
    # running on air
    o["d_walk"] = F(L=10, Rl=21, N=32, E=43, lead="n", ball=[(0, (-0.08, 0.56, 0.19)), (6, (-0.12, 0.74, 0.18)), (10, (-0.19, 0.98, 0.12)), (15, (-0.20, 1.12, -0.02)), (18, (-0.14, 1.19, 0.05)), (21, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (12, COCK, UPR), (18, COCK, UPR), (21, SLAM, FARR)], 21), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 7), off="wing", legs=[(12, "cycleA"), (18, "cycleB"), (23, "trail"), (27, "long")],
        hips=[(0, 0, 0, 0), (15, 0.10, -0.1, 0), (21, 0, 0, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (15, -0.12, 0, 0), (21, 0.14, 0, 0), (24, 0.24, 0, 0)], chest=[(0, 0, 0, 0), (15, -0.08, -0.3, 0), (21, 0.12, 0.25, 0)], land="stag")
    # shown with one hand, pulled back down, shown again, in
    o["d_pump"] = F(L=10, Rl=21, N=32, E=43, lead="n", ball=[(0, (-0.08, 0.56, 0.19)), (6, (-0.12, 0.80, 0.18)), (10, (-0.18, 1.08, 0.12)), (12, (-0.20, 1.14, 0.08)), (15, (-0.30, 0.74, 0.14)), (18, (-0.22, 1.10, -0.04)), (21, (-0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (11, COCK, UPR), (15, ((-0.5, -0.85, -0.1), (0.1, 0.0, 1)), (-0.6, -0.7, -0.5)), (18, COCK, UPR), (21, SLAM, (-0.9, -0.2, 0.2))], 21), left=([(0, SIDE, (-0.8, -0.5, -0.3))], 6), off="shield", legs=[(12, "knee"), (15, "ball"), (19, "bent"), (22, "trail"), (27, "long")],
        hips=[(0, 0, 0, 0), (15, -0.14, -0.15, 0.1), (21, 0, 0, 0), (43, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (12, -0.12, 0, 0), (15, 0.24, -0.1, 0.1), (18, -0.18, 0, 0), (21, 0.16, 0, 0), (24, 0.26, 0, 0)], chest=[(0, 0, 0, 0), (12, -0.05, -0.2, 0), (15, 0.1, -0.1, 0), (18, -0.1, -0.35, 0), (21, 0.12, 0.28, 0)], land="wide")
    # the other hand: swapped over on the way up
    o["d_switch"] = F(L=10, Rl=20, N=31, E=42, lead="n", ball=[(0, (-0.10, 0.56, 0.18)), (6, (-0.16, 0.80, 0.18)), (10, (-0.14, 0.98, 0.20)), (13, (0.06, 0.84, 0.27)), (16, (0.26, 1.02, 0.04)), (18, (0.18, 1.17, 0.02)), (20, (0.05, 1.12, 0.22))],
        right=([(0, SIDE, HIPR), (6, LOAD, OUTR), (13, ((-0.8, 0.2, -0.5), (0.3, 0.3, 0.9)), OUTR)], 13), left=([(0, SIDE, OUTR), (10, BOTHUP, OUTR), (13, ((-0.7, -0.6, -0.3), (0, 0.3, 0.9)), OUTR), (16, COCK, UPR), (20, SLAM, FARR)], 20), off="wing", legs=[(13, "high"), (17, "eagle"), (21, "trail"), (26, "long")],
        hips=[(0, 0, 0, 0), (12, 0, -0.2, 0.08), (17, 0, 0.25, -0.12), (21, 0, 0, 0), (42, 0, 0, 0)], spine=[(0, 0.05, 0, 0), (13, 0.16, 0.05, -0.05), (17, -0.18, 0.15, -0.1), (20, 0.16, 0, 0), (23, 0.26, 0, 0)], chest=[(0, 0, 0, 0), (13, 0.08, 0.1, 0), (17, -0.1, 0.35, 0), (20, 0.12, -0.28, 0)], land="wide")
    return o


# (the core dunk it stands in for, what the catalogue calls it)
NAMES = {
    "d_360": ("d_one", "Three-sixty"),
    "d_legs": ("d_cradle", "Under the leg"),
    "d_poster": ("d_toma", "Over somebody"),
    "d_axe": ("d_two", "Two-hand axe"),
    "d_torch": ("d_glide", "The torch"),
    "d_eagle": ("d_two", "Legs wide"),
    "d_cannon": ("d_clutch", "Cannonball"),
    "d_pike": ("d_one", "Kicks his legs out"),
    "d_walk": ("d_glide", "Walks on air"),
    "d_pump": ("d_clutch", "One-hand pump"),
    "d_switch": ("d_cradle", "Changes hands"),
}


BOTHFEET = {"d_axe", "d_eagle", "d_cannon", "d_pike"} | MOREFEET


def make():
    was = rim.BALL, acts.BALL, rim.rest, arcade_acts.SLAM[0]
    rim.BALL = acts.BALL = BALL
    rim.rest = lambda x: tuple(flip(v) if x > 0 else v for v in READY[:3])
    arcade_acts.SLAM[0] = True
    try:
        return {k: held(finish(None, None, down=LAND_OF.get(k), **v), k in BOTHFEET) for k, v in {**dunks(None), **more(None)}.items()}
    finally:
        rim.BALL, acts.BALL, rim.rest, arcade_acts.SLAM[0] = was


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    import pack

    o = make()
    pack.write("nba-dunks", {k: dict(o[k], like=a, name=b) for k, (a, b) in {**NAMES, **MORE}.items()})
