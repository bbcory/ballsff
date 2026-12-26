"""Pack nfl-cut: turning, stopping and starting in free football (BB Players/CATCH.md, slice C), on the way the rules really take him (play/air.ts), going to his left; the game
turns them over for the right. Drawn at full speed. The game goes through them by how much of the turn is behind him and not by a clock."""
import two_routes as R
from two_kit import *
import two_kit

MOVES = {}
TALL = 2.9  # yards, as the game draws him
TOP, ACC, SPIN = 9.3 / TALL, 32 / TALL, 11.0  # heights a second, a second; radians a second


def move(f):
    MOVES[f.__name__] = f
    return f


def real(n, v0, deg, go=TOP):
    """How the rules carry him: running straight ahead at v0, and at frame 0 the thumb points `deg` to his left (go = how fast it wants him to be; 0: it lets go)."""
    v, d, a = np.array([0.0, v0]), 0.0, np.radians(deg)
    want, fwd, left, yaw = np.array([np.sin(a), np.cos(a)]) * go, [], [], []
    for i in range(n * 2):
        if i % 2 == 0:
            left.append(v[0]), fwd.append(v[1]), yaw.append(d)
        e = want - v
        far = np.linalg.norm(e)
        if far > 1e-6:
            v = v + e / far * min(far, ACC * (1.45 if v @ e < 0 else 1) / 60)
        if np.linalg.norm(v) > 0.3:
            t = np.arctan2(v[0], v[1])
            x = np.arctan2(np.sin(t - d), np.cos(t - d))
            d += np.clip(x, -SPIN / 60, SPIN / 60)
    return dict(vel=(np.array(fwd), np.array(left)), yaw=np.array(yaw))


def spot(w, x, z, turn):
    """A foot at a place on the grass (left and ahead of where he was at frame 0), and the way it points."""
    return (0, 0, (turn, x, z))


def cut(n, keys, plan, w, **k):
    return R.out(two_kit.draw(n, keys, feet=plan, **{"mask": True, "tight": 1.12, "every": 6.4, "stance": 3.6, **w, **k}))


RUNS = P(R.GONE, **R.MID, h=(0, 0.47, 0.02), t=(0.34, 0.04, -0.05))
OFF = lambda **k: P(R.GONE, e="io", **{"h": (0, 0.455, 0.05), "t": (0.50, -0.03, 0), **k})
LEAD = dict(l=(0.29, 0.66, -0.06), lf=(0.2, -0.3, -0.9), lp=(-0.9, 0, 0), le=(1, 0.2, -0.4), r=(0.09, 0.80, 0.30), rf=(-0.1, 0.65, 0.75), rp=(-0.9, 0, 0), re=(1, -0.1, 0))
WIDE = two(r=(0.38, 0.74, 0.10), rf=(0.75, 0.1, 0.6), rp=(-0.2, -0.95, 0.1), re=(0.7, 0.2, -0.7))


@move
def ckBack():
    # right back the way he came: heels in, he sits against his own speed, his head is round first, and off the far foot low
    w = real(17, TOP, 176)
    z = np.cumsum(w["vel"][0])[6] / 30
    return cut(17, [
        (0, P(RUNS, h=(0, 0.44, -0.02), t=(0.12, 0.02, -0.05))),
        (3.5, dict(e="snap", h=(-0.03, 0.385, -0.08), t=(-0.16, 0.05, 0.10), b=(0.10, 0.02, 0.15), eye=(1.5, 0.75, 3), **WIDE)),
        (7, dict(e="snap", h=(-0.02, 0.345, -0.05), t=(0.12, -0.16, 0.30), b=(0.22, -0.05, 0.50), eye=(4, 0.7, -0.5), l=(0.30, 0.66, -0.14), lf=(0.4, -0.3, -0.85), lp=(-0.6, 0.6, 0), le=(0.8, 0.3, -0.4), r=(0.22, 0.70, 0.24), rf=(-0.2, 0.35, 0.9), rp=(-0.8, -0.3, 0), re=(1, 0, -0.1))),
        (11, dict(e="snap", h=(0.03, 0.385, 0.05), t=(0.52, -0.30, 0.12), b=(0.14, -0.05, 0.20), eye=(1.5, 0.8, 4), **LEAD)),
        (16, OFF())],
        [("p", -1.4, 1.6, 0.04, 0.08), ("n", 2.3, 9.0, *spot(w, -0.13, z + 0.09, 0.8)), ("p", 5.4, 8.0, *spot(w, 0.14, z - 0.12, 1.4)), ("p", 11.4, 14.6, 0.03, 0.02)], w)


@move
def ckWheel():
    # three quarters round, on the run: over the outside foot like a man on a pole, inside shoulder down, his free arm whips him round
    w = real(16, TOP, 135)
    z = np.cumsum(w["vel"][0])[5] / 30
    return cut(16, [
        (0, P(RUNS, h=(0, 0.45, 0.0), t=(0.20, 0.02, -0.10))),
        (3, dict(e="snap", h=(-0.05, 0.385, -0.05), t=(0.06, -0.10, -0.12), b=(0.10, -0.02, -0.05), eye=(3, 0.8, 2.5), l=(0.20, 0.72, 0.26), lf=(0.0, 0.3, 0.95), lp=(-0.8, -0.4, 0), le=(0.9, -0.2, -0.3), r=(0.35, 0.74, 0.08), rf=(0.7, 0.1, 0.6), rp=(-0.1, -0.95, 0.2), re=(0.5, 0.2, -0.85))),
        (7, dict(e="snap", h=(0.05, 0.360, 0.0), t=(0.34, -0.46, 0.20), b=(0.12, -0.16, 0.35), eye=(3.5, 0.75, 1.5), l=(0.42, 0.58, 0.0), lf=(0.5, -0.8, 0.1), lp=(-0.3, 0.2, -0.9), le=(0.7, 0.5, -0.5), r=(0.20, 0.78, 0.26), rf=(-0.3, 0.45, 0.8), rp=(-0.8, -0.3, 0.2), re=(1, 0.1, 0))),
        (11, dict(e="snap", h=(0.03, 0.40, 0.05), t=(0.54, -0.24, 0.05), b=(0.10, -0.05, 0.10), eye=(1, 0.85, 5), **LEAD)),
        (15, OFF())],
        [("p", -1.4, 1.4, 0.04, 0.06), ("n", 2.1, 7.4, *spot(w, -0.12, z + 0.05, 0.6)), ("p", 7.2, 10.8, 0.05, 0.06)], w)


def veer(deg, foot, on=2.0, off=7.0, dx=0.09, dz=0.05, low=0.40, lean=-0.30, n=15, then=1.6, tw=0.35, arms=None, head=1.0):
    """A turn at full speed off one foot: "n" the outer one (he pushes himself round), "p" the inner one (he rolls over it and the other leg crosses in front)."""
    w = real(n, TOP, deg)
    k = deg / 90
    far, near = arms or (dict(r=(0.33, 0.76, 0.12), rf=(0.6, 0.0, 0.75), rp=(-0.1, -0.95, 0.2), re=(0.6, 0.2, -0.75)), dict(l=(0.31, 0.62, 0.06), lf=(0.35, -0.6, 0.7), lp=(-0.6, -0.4, -0.5), le=(0.8, 0.3, -0.5)))
    other = "p" if foot == "n" else "n"
    mid = (on + off) / 2
    return cut(n, [
        (0, P(RUNS, h=(0, 0.47, 0.01), t=(0.26, 0.02, -0.06))),
        (mid - 0.8, dict(e="snap", h=((-0.03 if foot == "n" else 0.02), low, -0.02), t=(0.22, lean * 0.55, -0.10), b=(0.10, lean * 0.12, 0.10 * head), eye=(2.2 * k + 0.6, 0.8, 3), **far, **near)),
        (off, dict(e="snap", h=(0.04, low + 0.02, 0.04), t=(0.46, lean, 0.12), b=(0.08, lean * 0.2, 0.20 * head), eye=(1.4, 0.8, 4), **LEAD)),
        (n - 1, OFF())],
        [(other, on - 3.6, on - 0.4, 0.02, 0.03), (foot, on, off, dx, dz, tw), (other, off + then, off + then + 3.6, 0.02, 0.03)], w)


@move
def ck45():
    # a slant at full speed: one hard step out, and he is across
    return veer(45, "n", off=6.4, low=0.405, lean=-0.26, dx=0.10)


@move
def ck45x():
    # the same off the inner foot: he rolls over it, the outer leg comes across in front
    return veer(45, "p", off=6.4, low=0.42, lean=-0.32, dx=-0.05)


@move
def ck90():
    # square: sinks over the outer foot, hips down, and out flat
    return veer(90, "n", off=7.6, low=0.385, lean=-0.40, dx=0.10, dz=0.05)


@move
def ck90x():
    # square off the inner foot: right over on his side, crossing over
    return veer(90, "p", off=7.6, low=0.385, lean=-0.46, dx=0.0, dz=0.08)


@move
def ckWheelx():
    # three quarters round off the inner foot: he sits down on it, swings round over it like a gate, and the outer leg comes past and drives him
    w = real(16, TOP, 135)
    z = np.cumsum(w["vel"][0])[5] / 30
    return cut(16, [
        (0, P(RUNS, h=(0, 0.45, 0.0), t=(0.20, 0.02, -0.10))),
        (3.2, dict(e="snap", h=(0.02, 0.380, -0.05), t=(0.10, -0.16, -0.05), b=(0.10, -0.04, 0.05), eye=(3, 0.8, 2.5), l=(0.30, 0.62, 0.10), lf=(0.4, -0.5, 0.75), lp=(-0.5, -0.5, -0.5), le=(0.8, 0.3, -0.5), r=(0.34, 0.76, 0.06), rf=(0.7, 0.1, 0.6), rp=(-0.1, -0.95, 0.2), re=(0.5, 0.2, -0.85))),
        (7, dict(e="snap", h=(0.02, 0.365, 0.0), t=(0.32, -0.40, 0.22), b=(0.12, -0.12, 0.35), eye=(3.5, 0.75, 1.5), l=(0.36, 0.60, -0.02), lf=(0.5, -0.7, -0.2), lp=(-0.3, 0.2, -0.9), le=(0.7, 0.5, -0.5), r=(0.20, 0.78, 0.26), rf=(-0.3, 0.45, 0.8), rp=(-0.8, -0.3, 0.2), re=(1, 0.1, 0))),
        (11, dict(e="snap", h=(0.02, 0.40, 0.05), t=(0.54, -0.22, 0.02), b=(0.10, -0.05, 0.05), eye=(1, 0.85, 5), **LEAD)),
        (15, OFF())],
        [("n", -1.4, 1.4, 0.10, 0.06), ("p", 2.1, 7.6, *spot(w, 0.06, z + 0.04, 0.7)), ("n", 7.4, 11.4, 0.05, 0.05)], w)


@move
def ckBackx():
    # right back off the inner foot: it stops him, his body folds round over it, and he pushes off the other the way he came
    w = real(17, TOP, 176)
    z = np.cumsum(w["vel"][0])[6] / 30
    return cut(17, [
        (0, P(RUNS, h=(0, 0.44, -0.02), t=(0.12, 0.02, -0.05))),
        (3.5, dict(e="snap", h=(0.03, 0.380, -0.08), t=(-0.10, -0.06, 0.16), b=(0.12, -0.02, 0.20), eye=(2.5, 0.75, 2), **WIDE)),
        (7, dict(e="snap", h=(0.02, 0.345, -0.04), t=(0.20, -0.22, 0.32), b=(0.24, -0.08, 0.45), eye=(4, 0.7, -0.5), l=(0.32, 0.62, -0.06), lf=(0.4, -0.4, -0.8), lp=(-0.6, 0.6, 0), le=(0.8, 0.3, -0.4), r=(0.22, 0.70, 0.24), rf=(-0.2, 0.35, 0.9), rp=(-0.8, -0.3, 0), re=(1, 0, -0.1))),
        (11, dict(e="snap", h=(0.02, 0.385, 0.05), t=(0.54, -0.20, 0.10), b=(0.14, -0.05, 0.15), eye=(1.5, 0.8, 4), **LEAD)),
        (16, OFF())],
        [("n", -1.4, 1.6, 0.04, 0.08), ("p", 2.3, 8.6, *spot(w, 0.12, z + 0.07, 1.0)), ("n", 5.4, 11.0, *spot(w, -0.15, z - 0.10, 1.6)), ("p", 12.6, 16.2, 0.03, 0.02)], w)


@move
def ckStop():
    # stops dead out of full speed: three stabs, chest back, arms out wide; it throws him up on his toes, and he stands ready on both feet
    w = real(20, TOP, 0, 0.0)
    z = np.cumsum(w["vel"][0])[-1] / 30
    return cut(20, [
        (0, P(RUNS, h=(0, 0.45, -0.02), t=(0.14, 0.0, 0.0))),
        (4, dict(e="snap", h=(0.0, 0.355, -0.10), t=(-0.20, 0.03, 0.0), b=(0.12, 0.0, 0.0), eye=(0, 0.85, 4), **WIDE)),
        (8, dict(e="snap", h=(0.0, 0.345, -0.01), t=(0.40, 0.0, 0.0), b=(0.16, 0, 0), l=(0.34, 0.60, 0.20), lf=(0.4, -0.2, 0.9), lp=(-0.4, -0.9, 0), le=(0.9, 0.2, -0.4), r=(0.34, 0.58, 0.20), rf=(0.4, -0.2, 0.9), rp=(-0.4, -0.9, 0), re=(0.9, 0.2, -0.4))),
        (13, dict(e="io", h=(0.0, 0.415, 0.0), t=(0.26, 0.0, 0.0), b=(0.10, 0, 0), l=(0.25, 0.68, 0.22), r=(0.25, 0.66, 0.22))),
        (19, dict(e="io", h=(0.0, 0.40, 0.0), t=(0.30, 0.0, 0.0), eye=(0, 0.9, 5)))],
        [("n", -0.8, 3.4, 0.05, 0.10), ("p", 4.6, 30, *spot(w, 0.16, z + 0.10, 0.12)), ("n", 7.4, 30, *spot(w, -0.17, z - 0.04, -0.2)), ("p", 60, 64), ("n", 70, 74)], w)


@move
def ckOff():
    # out of standing, off to the side: falls that way first, the far leg drives him, and the first step crosses over
    w = real(14, 0.0, 90)
    return cut(14, [
        (0, P(R.GONE, h=(0, 0.42, 0.0), t=(0.28, 0, 0), b=(0.10, 0, 0), l=(0.25, 0.68, 0.22), lf=(0.1, 0.2, 0.95), lp=(-0.7, -0.6, 0), le=(0.9, 0.0, -0.4), r=(0.25, 0.66, 0.22), rf=(0.1, 0.2, 0.95), rp=(-0.7, -0.6, 0), re=(0.9, 0.0, -0.4), eye=(0, 0.9, 5))),
        (2.5, dict(e="snap", h=(0.05, 0.365, 0.02), t=(0.36, -0.42, 0.10), b=(0.08, -0.05, 0.30), eye=(3, 0.8, 2), l=(0.30, 0.63, 0.08), lf=(0.3, -0.1, 0.9), lp=(-0.9, 0.2, 0), le=(0.9, 0.2, -0.4), r=(0.17, 0.72, 0.28), rf=(-0.1, 0.4, 0.9), rp=(-0.9, -0.2, 0), re=(1, 0, -0.1))),
        (6, dict(e="hit", h=(0.02, 0.395, 0.07), t=(0.70, -0.14, -0.20), b=(0.06, 0.0, -0.20), eye=(0.5, 0.8, 5), l=(0.14, 0.78, 0.29), lf=(0, 0.6, 0.8), r=(0.31, 0.66, -0.03), rf=(0, -0.3, -0.95), rp=(-0.9, 0, 0), re=(0.9, 0.2, -0.4))),
        (13, OFF())],
        [("p", -20, 0.4, *spot(w, 0.15, 0.06, 0.1)), ("n", -20, 5.2, *spot(w, -0.17, -0.03, 0.3)), ("p", 3.6, 6.8, 0.0, 0.0), ("n", 8.6, 12.0, 0.02, 0.0)], w)


def pumps(r, n, front, back, bent, out):
    """His arms as a sprinter's: the elbow stays bent (`bent` = degrees in front, behind), the whole of it goes from the shoulder, chin in front, past the hip behind, and close
    to him. At one speed nearly all the way: the game lets no arm turn faster than 7.5 radians a second when he only runs."""
    m = Man(n, 0.0)
    m.q, m.h = norm(np.array(r["q"], float)), np.array(r["h"], float)
    x = 2 * np.pi * np.arange(n) / n
    for s, sg in (("p", -1), ("n", 1)):
        w = sg * (np.cos(x) + np.cos(3 * x) / 9) / (1 + 1 / 9)
        u = (w + 1) / 2
        a, b = np.radians(back + (front - back) * u), np.radians(bent[1] + (bent[0] - bent[1]) * u + 38 * (1 - w * w))  # (closer as it goes past his thigh)
        A, B, C = (JP[I(j + s)] for j in ("arm", "fore", "hand"))
        up, fore, o = np.linalg.norm(B - A), np.linalg.norm(C - B), SGN[s]
        side = np.stack([o * np.sin(np.radians(out + 23 * (1 - w * w))), -np.cos(a), np.sin(a)], 1)
        # (The forearm comes in across him in front, and goes straight back behind.)
        lower = np.stack([-o * (-0.10 + 0.42 * u), -np.cos(a + b), np.sin(a + b)], 1)
        elbow = A + norm(side) * up
        at = elbow + norm(lower) * fore
        keys = lambda v: [(i, tuple(v[i])) for i in range(n)]
        thumb = norm(np.cross(np.cross(norm(lower), [0.0, 0, 1]), norm(lower)) + 1e-6)
        m.arm(s, keys(at), keys(norm(lower)), keys(norm(np.stack([-o * np.ones(n), 0.15 * np.ones(n), 0.0 * w], 1))), keys(norm(elbow - (A + at) / 2)))
        # Loosely closed.
        m.q[:, I("fing" + s)] = axis(norm(np.cross(ALONG[s], PALM[s])), np.full(n, 0.95))
    return m.q


def flat(id_, n, far, hump, swing, *a, **k):
    """One round of a run (pk_runs.py), with a hump of its own: when in the swing the knee is highest, and when the leg is most folded."""
    import pk_runs as PR
    PR.BASE["full"] = (n, far)
    PR.run(id_, "full", id_, *a, both=PR.PUMP(*k.pop("arms")(PR)), **k)
    old, PR.astand.HUMP[:] = list(PR.astand.HUMP), hump
    r = PR.MOVES.pop(id_)()
    PR.astand.HUMP[:] = old
    r = {**r, "q": pumps(r, n, *swing)}
    return {**r, "path": np.zeros((n, 3)), "drawn": np.stack([np.zeros(n), far * np.arange(n) / n, np.zeros(n)], 1)}


# (He folds the leg early, under his seat, and only then the knee comes up: the other runs do both at once.)
EARLY = [(0.63, 1.5), (0.40, 1.25)]


@move
def goFull():
    # flat out: tall and leaning into it, heel to his seat, knee up at the hip, the arms long; a round covers 1.66 of his height
    return {**flat("goFull", 15, 1.66, EARLY, (50, -64, (96, 66), 20), (1.58, 2.25, 0.12), 0.19, 0.505, 0.040, 0.27, 0.075, 0.27, 0.40, 1.2, 1.0, coil=0.56, tip=0.05, back=0.03, split=0.26, eye=1.0,
                   arms=lambda R: (R.at(R.CHIN, 0, 0.02, 0.0), R.at(R.POCKET, -0.04, 0.05, -0.06))), "like": "goSprint"}


@move
def goFullBig():
    # a big man flat out: shorter and lower over the grass, feet wide, more lean, shoulders going from side to side, elbows out
    return {**flat("goFullBig", 16, 1.42, [(0.60, 1.5), (0.46, 1.35)], (40, -56, (92, 66), 32), (1.34, 1.95, 0.09), 0.235, 0.484, 0.034, 0.36, 0.120, 0.20, 0.28, 1.1, 0.8, coil=0.50, sway=0.03, tip=0.10, back=0.06, split=0.20, eye=0.95, sway2=0.06,
                   arms=lambda R: (R.at(R.CHIN, -0.05, -0.02, 0.03), R.at(R.POCKET, -0.09, 0.07, -0.03))), "like": "goPound"}


INFO = dict(goFull=("goSprint", "Flat out, tall"), goFullBig=("goPound", "A big man flat out"), ckBack=("brBack", "Right back the way he came, running"), ckWheel=("brBack", "Three quarters round, running"), ck45=("brPlant", "Slant at full speed, outer foot"), ck45x=("brPlant", "Slant at full speed, inner foot"), ck90=("brPlant", "Square cut at full speed, outer foot"), ck90x=("brSpeed", "Square cut at full speed, inner foot"),
            ckWheelx=("brBack", "Three quarters round off the inner foot"), ckBackx=("brBack", "Right back off the inner foot"),
            ckStop=("brStutter", "Stops dead, and is ready"), ckOff=("rlFire", "Off to the side out of standing"))
