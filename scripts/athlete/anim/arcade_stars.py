"""Pack nba-stars: the moment a takeover comes on, one for each kind of player. Under a second, told apart from behind by where the arms
are, and he can walk out of any of them. Everyday things anybody does: nobody's own gesture."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../hoops2"), os.path.join(HERE, "..")]
from kit import *
from cheer import cheer

P = Pack("nba-stars")
N = 29


@P("e_litsht", "e_three", "Takeover, scorer: makes a hoop of his arms over his head, and drops a fist through it", hands="fist")
def _():
    # both arms round, fingertips together, high; then one hand straight down through where it was
    ring_ = arm(-0.075, 1.145, 0.10, (0.85, 0.5, 0.05), (0.1, -0.95, 0.2), (-1.0, 0.15, 0.0))
    up = arm(-0.20, 1.10, 0.12, (0.0, 0.95, 0.3), (0.9, 0, 0), (-0.9, -0.2, 0))
    down = arm(-0.17, 0.62, 0.22, (0.1, 0.1, 0.98), (0.95, 0.1, 0.1), (-0.7, -0.1, -0.7))
    hold = arm(-0.24, 1.06, 0.08, (0.5, 0.85, 0.1), (0.4, -0.8, 0.3), (-1.0, 0.0, 0.0))
    return cheer(N, [(7, dict(B=(0.54, 0.0, -0.05), A=ring_, s=(-0.08, 0, 0), c=(-0.06, 0, 0), e=(0, 1.8, 2))), (12, dict(B=(0.545, 0.0, -0.06), A=at(ring_, 0, 0.01), s=(-0.09, 0, 0))), (15, dict(R=up, L=hold)), (19, dict(B=(0.42, -0.04, 0.26), s=(0.16, 0, 0), R=down, L=at(hold, -0.05, -0.06), e=(0, 1.0, 4))), (23, dict(B=(0.44, -0.04, 0.22), R=at(down, 0, 0.02), L=at(OUT, 0, 0.05)))])


@P("e_litfin", "e_fist", "Takeover, slasher: coils low with both arms back, and cuts one through")
def _():
    back = arm(-0.36, 0.62, -0.20, (-0.4, -0.5, -0.75), (0.2, 0.3, -0.9), (-0.5, 0.2, -0.85))
    cut = arm(-0.33, 1.08, 0.17, (-0.45, 0.85, 0.3), (0.75, 0.3, 0.55), (-0.75, -0.6, -0.1))
    ft = [(0, 0.17, FL, -0.04, 0), (7, 0.17, FL, -0.04, 0.2), (11, 0.15, 0.10, -0.10, 0.6), (15, 0.17, FL, -0.24, 0.6), (21, 0.17, FL, -0.24, 0.5), (25, 0.17, 0.08, -0.10, 0.2), (28, 0.17, FL, -0.04, 0)]
    return cheer(N, [(8, dict(B=(0.34, -0.10, 0.62), A=back, s=(0.18, 0, 0), e=(0, 0.9, 4))), (11, dict(B=(0.35, -0.08, 0.60), A=at(back, -0.02, 0.03))), (16, dict(B=(0.43, 0.10, 0.28, 0.30, 0.0), s=(0.06, 0.15, 0), c=(0, 0.15, 0), R=cut, L=at(back, 0.0, 0.06), e=(0, 1.0, 4))), (21, dict(B=(0.44, 0.09, 0.26, 0.28), s=(0.06, 0.13, 0), R=at(cut, 0.0, 0.01), L=at(back, 0.0, 0.07)))], right=ft)


@P("e_litply", "e_point", "Takeover, playmaker: a finger round over his head, then both arms thrown wide: everybody go", hands="point")
def _():
    r = lambda a: arm(-0.16 + 0.06 * np.cos(a), 1.13, 0.10 + 0.07 * np.sin(a), (0.05, 0.98, 0.1), (0.2, -0.1, 0.95), (-0.9, -0.3, 0))
    low = arm(-0.29, 0.60, 0.05, (-0.3, -0.8, 0.4), (0.9, 0.1, 0.1), (-0.7, 0.0, -0.7))
    wide = arm(-0.43, 0.86, 0.10, (-0.92, 0.15, 0.3), (0.1, -0.85, 0.45), (-0.3, -0.75, -0.5))
    return cheer(N, [(5, dict(B=(0.52, -0.01, 0.0), R=r(0), L=low, e=(0.8, 1.1, 4))), (7, dict(R=r(1.6))), (9, dict(R=r(3.2))), (11, dict(R=r(4.8), e=(-0.8, 1.1, 4))), (13, dict(R=r(6.3), L=low)), (19, dict(B=(0.45, 0.0, 0.10), A=wide, s=(-0.04, 0, 0), c=(-0.06, 0, 0), e=(0, 1.1, 5))), (23, dict(B=(0.45, 0.0, 0.10), A=at(wide, 0, 0.02)))], wide=0.2)


@P("e_litdef", "e_clap", "Takeover, defender: both palms to the floor, and up into his stance, arms out")
def _():
    slap = arm(-0.20, 0.42, 0.42, (0.1, -0.35, 0.93), (0.0, -0.93, -0.35), (-0.8, 0.2, -0.3))
    lift = arm(-0.26, 0.74, 0.32, (0, 0.1, 1), (0, -0.98, 0.1), (-0.8, 0.0, -0.5))
    wall = arm(-0.44, 0.80, 0.14, (-0.75, 0.55, 0.35), (0.35, 0.1, 0.93), (-0.4, -0.75, -0.5))
    return cheer(N, [(5, dict(B=(0.44, -0.05, 0.30), A=lift, e=(0, 0.6, 3))), (10, dict(B=(0.30, -0.10, 0.98), A=slap, s=(0.34, 0, 0), c=(0.10, 0, 0), e=(0, 0.4, 3))), (12, dict(B=(0.31, -0.10, 0.94), A=at(slap, 0, 0.02), s=(0.32, 0, 0))), (16, dict(A=lift)), (20, dict(B=(0.38, -0.07, 0.36), A=wall, s=(0.08, 0, 0), c=(0, 0, 0), e=(0, 1.0, 4))), (24, dict(B=(0.385, -0.06, 0.35, 0.05), A=at(wall, 0, 0.02), s=(0.08, 0, 0)))], wide=0.27, knees=0.7)


@P("e_litbig", "e_flex", "Takeover, big man: both arms straight up, as tall as he gets, then slammed down to his hips", hands="fist")
def _():
    tall = arm(-0.24, 1.17, 0.03, (-0.05, 0.98, 0.05), (0.1, 0.0, 0.98), (-0.9, -0.2, -0.2))
    slam = arm(-0.33, 0.60, 0.13, (0.1, -0.35, 0.93), (0.9, 0.0, 0.2), (-0.8, 0.15, -0.55))
    toes = lambda x: [(0, 0.19, FL, x, 0), (6, 0.21, FL, x, 0.75), (12, 0.21, FL, x, 0.8), (16, 0.24, FL, x, 0), (24, 0.24, FL, x, 0), (28, 0.19, FL, x, 0)]
    return cheer(N, [(6, dict(B=(0.555, 0.0, -0.03), A=tall, s=(-0.08, 0, 0), c=(-0.05, 0, 0), e=(0, 1.3, 4))), (12, dict(B=(0.558, 0.0, -0.04), A=at(tall, 0, 0.01), s=(-0.09, 0, 0), c=(-0.06, 0, 0))), (17, dict(B=(0.37, -0.06, 0.28), A=slam, s=(0.10, 0, 0), c=(0.06, 0, 0), e=(0, 0.9, 4))), (23, dict(B=(0.39, -0.05, 0.24), A=at(slam, 0, 0.02), s=(0.08, 0, 0)))], right=toes(-0.03), left=toes(0.03), knees=0.6)


@P("e_litreb", "e_pump", "Takeover, rebounder: rips one out of the air with both hands, and swings his elbows round it")
def _():
    high = arm(-0.10, 1.14, 0.16, (0.1, 0.92, 0.3), (0.95, -0.1, 0.2), (-0.95, -0.1, 0))
    hug = arm(-0.095, 0.80, 0.26, (0.35, 0.55, 0.75), (0.92, 0.0, -0.3), (-0.98, 0.25, -0.1))
    turn_ = lambda y, x: dict(B=(0.42, -0.05, 0.20, y * 0.5, 0, x), s=(0.08, y * 0.6, 0), c=(0.02, y * 0.6, 0), A=hug)
    return cheer(N, [(6, dict(B=(0.55, 0.0, -0.04), A=high, s=(-0.08, 0, 0), e=(0, 1.8, 2))), (8, dict(A=at(high, 0, 0.01))), (12, dict(turn_(0.0, 0), e=(0, 1.0, 4))), (16, turn_(0.75, 0.02)), (21, turn_(-0.75, -0.02)), (24, turn_(-0.35, 0))], wide=0.23, knees=0.6)


if __name__ == "__main__":
    P.write()
