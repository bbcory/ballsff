"""Pack nfl-land: free football's clean ways down (rules: rebuild/play/air.ts, `land:<who>:clean`, and `fall` after a dive). Each begins the moment he touches the grass, in
the pose the jumps of nfl-air end in there (two_air.py TOUCH, frame 22.5; auDive's last frame), so any of them goes behind any jump. He is free to run from that very moment
(after a dive once `down` is over): nothing here may hold his feet. His hands are empty and stay where a ball in them would look right; the game puts it there."""
import two_catches as C
from act import act, ground
from two_air import WIDE
from two_kit import *

MOVES = {}
DEEP = two(r=(0.33, 0.60, 0.02), rf=(0.3, -0.5, 0.8), rp=(-0.8, -0.4, 0.3), re=(0.8, 0.1, -0.6))  # flung down and back by the landing
FWD = two(r=(0.24, 0.72, 0.24), rf=(-0.05, 0.3, 0.95), rp=(-0.85, -0.4, 0.2), re=(0.85, -0.2, -0.5))  # and swung through in front, for his balance


def move(f):
    MOVES[f.__name__] = f
    return f


@move
def lnTwo():
    # both feet, and all of him goes down into it: knees, back, then arms; up out of it a little too far, one short step to settle, and he stands
    p, n_ = (0.105, ANK, 0.0, 0, 0.15), (0.11, ANK, -0.02, 0, 0.15)
    return act(27, [
        (0, dict(h=(0, 0.44, 0), t=(0.30, 0, 0), b=(0.16, 0, 0), p=p, n=n_, eye=(0, 0.8, 3), **WIDE)),
        (4, dict(e="io", h=(0, 0.325, -0.045), t=(0.60, 0.02, 0), b=(0.22, 0, 0), eye=(0, 0.6, 2.4), **DEEP)),
        (7, dict(e="io", h=(0.005, 0.315, -0.05), t=(0.58, 0.04, 0.03), b=(0.16, 0, 0.03), **FWD)),
        (13, dict(e="io", h=(0.02, 0.475, 0.01), t=(0.16, 0.03, 0.02), b=(0.02, 0, 0.02), eye=(0, 1.0, 5), n=(0.11, ANK, -0.02, 0.5, 0.15), **C.LOOSE)),
        (18, dict(e="io", h=(0.0, 0.465, 0.02), t=(0.24, -0.02, -0.02), b=(0.09, 0, -0.02), n=(0.13, ANK, 0.09, 0, 0.25))),
        (26, dict(e="io", h=(0, 0.485, 0.025), t=(0.20, 0, 0), b=(0.09, 0, 0), eye=(0, 0.95, 6), **C.LOOSE))], tight=1.25).out()


@move
def lnRun():
    # the first foot takes it, his chest dips and his arms catch up with his legs; the next step is already a long one
    n = 19
    return draw(n, [(0, dict(h=(0, 0.44, 0), t=(0.30, 0, 0), b=(0.16, 0, 0), eye=(0, 0.8, 3), **WIDE)),
                    (3.5, dict(e="io", h=(0.01, 0.385, 0.0), t=(0.47, 0.03, 0.10), b=(0.20, 0, 0.08), eye=(0, 0.7, 3), **{**DEEP, "r": (0.25, 0.70, 0.22), "rf": (-0.05, 0.3, 0.95), "rp": (-0.85, -0.4, 0.2), "re": (0.85, -0.2, -0.5)})),
                    (8, dict(e="io", h=(0, 0.47, 0.03), t=(0.38, 0, -0.10), b=(0.12, 0, -0.10), eye=(0, 0.9, 5), al=(0.4,), ar=(0.4,))),
                    (13, dict(e="io", h=(0, 0.485, 0.02), t=(0.28, 0, 0), b=(0.10, 0, 0), eye=(0, 0.95, 6), al=(0,), ar=(0,))), (n - 1, dict(e="io", h=(0, 0.49, 0.02), t=(0.26, 0, 0)))],
                ([(0, 2.4), (4, 2.3), (n - 1, 2.7)], 0.0), [("p", -0.4, 5.2, 0.05, 0.08, -0.05), ("n", 7.6, 12.0, 0.05, 0.06), ("p", 14.6, n + 3, 0.05, 0.05)], tight=1.25, every=7.5, stance=4.6, swing=0.9).out()


@move
def lnUnder():
    # somebody goes over the top of him: he shrinks, both arms over his head; then it is quiet, he looks where the man went, and his arms drop
    p, n_ = (0.13, ANK, 0.03, 0, 0.2), (0.13, ANK, -0.05, 0.1, 0.25)
    over = two(r=(0.155, 1.015, 0.115), rf=(-0.75, 0.55, -0.2), rp=(-0.15, -0.65, -0.75), re=(0.85, -0.3, 0.45))
    down = two(r=(0.29, 0.56, 0.08), rf=(0.35, -0.55, 0.75), rp=(0.2, 0.75, 0.6), re=(0.7, 0.1, -0.7))
    return act(34, [
        (0, dict(h=(0, 0.44, 0), t=(0.28, 0, 0), b=(0.14, 0, 0), p=p, n=n_, eye=(0, 1.2, 2.5), **WIDE)),
        (5, dict(e="io", h=(0, 0.335, -0.05), t=(0.62, 0.05, -0.05), b=(0.30, 0, -0.04), eye=(0, 0.35, 1.2), **over)),
        (11, dict(e="io", h=(0.01, 0.325, -0.05), t=(0.60, 0.07, 0.05), b=(0.30, 0, 0.06), eye=(0.3, 0.4, 1.2))),
        (19, dict(e="io", h=(0.025, 0.43, -0.01), t=(0.20, 0.03, 0.30), b=(0.05, 0, 0.32), eye=(2.4, 1.0, 1.0), n=(0.13, ANK, -0.05, 0.5, 0.0), **two(r=(0.27, 0.80, 0.20), rf=(0.1, 0.55, 0.8), rp=(-0.7, -0.5, 0.4), re=(0.8, -0.2, -0.5)))),
        (26, dict(e="io", h=(0.02, 0.465, 0.0), t=(0.16, 0.02, 0.26), b=(0.10, 0, 0.22), eye=(2.2, 0.8, 1.4), **down)),
        (33, dict(e="io", h=(0, 0.48, 0.0), t=(0.20, 0, 0.05), b=(0.10, 0, 0.04), eye=(0.6, 0.9, 4), n=(0.13, ANK, -0.05, 0.1, 0.25), **C.LOOSE))], tight=1.2).out()


@move
def lnSlide():
    # chest first and on along the grass: heels thrown up behind him, chin up; elbows under, one knee under, and off that foot he is up and going
    far = lambda x, y, z: two(r=(x, y, z), rf=(0.05, 0.9, 0.35), rp=(-0.35, 0.3, 0.85), re=(1, 0.0, 0.1))
    g = lambda x, z, a, b: (*ground(z, x), a, b)
    return act(38, [
        (0, dict(h=(0, 0.125, 0), t=(1.52, 0, 0), b=(-0.16, 0, 0), p=(0.09, 0.11, -0.49, 1.5, 0), n=(0.10, 0.12, -0.49, 1.5, 0), eye=(0, 0.3, 2.5), **far(0.10, 1.11, 0.20))),
        (4, dict(e="io", h=(0, 0.097, 0), t=(1.47, 0, 0), b=(-0.26, 0, 0), p=(0.10, 0.27, -0.44, 1.75, 0), n=(0.11, 0.33, -0.39, 1.9, 0), eye=(0, 0.55, 2.5), **far(0.13, 1.08, 0.17))),
        (9, dict(e="io", h=(0.005, 0.100, 0), t=(1.50, 0.03, 0), b=(-0.16, 0, 0), p=(0.11, 0.09, -0.49, 1.5, 0), n=(0.11, 0.13, -0.48, 1.5, 0), eye=(0, 0.6, 2.6), L=g(0.20, 0.40, 11, 20), R=g(0.20, 0.38, 11, 21))),
        (14, dict(e="io", h=(0.01, 0.170, -0.02), t=(1.30, 0.03, 0), b=(-0.10, 0, 0), p=(0.11, 0.08, -0.42, 1.3, 0), n=(0.16, 0.10, -0.30, 1.05, 0.15))),
        (21, dict(e="io", h=(0.01, 0.315, 0.0), t=(0.96, 0.02, 0), b=(0.0, 0, 0), p=(0.11, 0.08, -0.34, 1.15, 0), n=(0.14, ANK, 0.06, 0, 0.2), eye=(0, 0.8, 4))),
        (26, dict(e="io", h=(0, 0.405, 0.04), t=(0.62, 0, -0.05), b=(0.06, 0, 0), p=(0.11, 0.11, -0.20, 0.9, 0), l=C.LOOSE["l"], r=C.LOOSE["r"], lf=C.LOOSE["lf"], rf=C.LOOSE["rf"], lp=C.LOOSE["lp"], rp=C.LOOSE["rp"], le=C.LOOSE["le"], re=C.LOOSE["re"])),
        (32, dict(e="io", h=(0, 0.460, 0.07), t=(0.36, 0, 0), b=(0.10, 0, 0), p=(0.12, ANK, 0.08, 0, 0.1), eye=(0, 0.95, 6))),
        (37, dict(e="io", h=(0, 0.485, 0.07), t=(0.26, 0, 0), b=(0.10, 0, 0)))], tight=1.2).out()


INFO = dict(
    lnTwo=("ctJump", "Lands on both feet, deep, and stands"), lnRun=("ctJump", "Lands running"),
    lnUnder=("ctBack", "Somebody went over the top of him"), lnSlide=("miss1", "After a dive: along the grass on his chest, and up"),
)
