"""The arcade set: every move the game knows, by the same names, made big (docs/arcade-style.md). The moves of the ordinary set
are drawn again deeper, wider and harder (`Bold` changes what kit.py makes of them), and the ones that carry a play are drawn
from nothing with act.py. Frames the game steers by stay where they were, but a throw leaves his hand at frame 8, not 4.
sh run.sh arcade, then build_arcade.py."""
import os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, phys
from act import *
from kit import Man, k1

# ── what makes it big ───────────────────────────────────────────────────────
_steps, _trunk, _pump, _arm, _fight, _legs = Man.steps, Man.trunk, Man.pump, Man.arm, phys.fight, Man.legs


def steps(self, plan, stance=6.0, every=10.0, wide=0.045, lift=None, push=0.8, land=0.1):
    p = [(s[0], s[1], s[2], (s[3] if len(s) > 3 else 0) * 1.35, (s[4] if len(s) > 4 else 0) * 1.25, *s[5:]) for s in plan]
    return _steps(self, p, stance * 0.92, every * 0.95, wide * 2.0, None if lift is None else lift * 1.7, 1.0, land)


def trunk(self, high=0.535, bow=0.12, tip=0.0, turn=0.0, back=None, side=None, coil=0.0, sway=0.0, ahead=0.0, bob=0.012, swing=1.0, lean=0.45):
    n = self.n
    h = k1(high, n)
    # lower when he is low, higher when he flies
    h = np.where(h > 0.56, 0.56 + (h - 0.56) * 1.35, 0.50 - (0.56 - h) * 1.05)
    # (Down on a ball he goes as low as he must; on his feet, never so low that his legs are gone.)
    h = np.where((h < 0.405) & (h > 0.30), 0.405 - (0.405 - h) * 0.35, h)
    f = spring(np.stack([h, k1(bow, n) * 1.35 + 0.05, k1(tip, n) * 1.6, k1(turn, n) * 1.15], 1), 6.0, 0.62)
    c = spring(np.stack([k1(0.1 if back is None else back, n) * 1.25, k1(0.0 if side is None else side, n) * 1.5, np.clip(k1(coil, n) * 1.45, -0.95, 0.95)], 1), 5.0, 0.55)
    return _trunk(self, f[:, 0], f[:, 1], f[:, 2], f[:, 3], c[:, 0], c[:, 1], c[:, 2], sway, ahead, k1(bob, n) * 1.6 if np.ndim(bob) or bob else 0.0, swing * 1.5, lean * 1.7)


def pump(self, s="p", big=1.0, w=((0, 1),)):
    x, n = SGN[s], self.n
    L = self.loc(self.ank[s])
    u = np.clip(-smooth(L[:, 2:3], 0.8)[:, 0] / 0.22 * big, -1.1, 1.1)
    f = (u + 1.1) / 2.2
    pos = np.stack([x * (0.25 - 0.075 * f), 0.60 + 0.31 * f**1.4 + 0.06 * (1 - f), -0.19 + 0.375 * f], 1)
    return _arm(self, s, pos, np.stack([-x * 0.15 * np.ones(n), -0.35 + 1.25 * f, 0.9 - 0.45 * f], 1), [(0, (-x * 0.95, -0.1, 0.1))], [(0, (x * 0.8, -0.1, -0.75))], w)


def arm(self, s, where, fingers, palm, pole, w=((0, 1),)):
    a = (curve(where, self.n) if not isinstance(where, np.ndarray) else where).copy()
    x = SGN[s]
    # further from his body, and a little late
    out = a[:, 0] * x
    a[:, 0] = x * np.where(out > 0.07, 0.07 + (out - 0.07) * 1.22, out)
    a = spring(a, 6.5, 0.62)
    return _arm(self, s, a, fingers, palm, pole, w)


def tuck(self, s="n", high=0.0, tight=1.0, w=((0, 1),)):
    """The ball a little further out than a real back has it: pads and a big helmet have to fit."""
    x, n = SGN[s], self.n
    u = k1(high, n)
    wr = np.stack([np.full(n, x * 0.150) * tight, 0.735 + u + 0.008 * np.sin(np.arange(n) * 0.6), np.full(n, 0.165)], 1)
    return _arm(self, s, wr, [(0, (-x * 0.62, 0.62, 0.48))], [(0, (-x * 0.35, 0.35, -0.87))], [(0, (x * 0.95, -0.55, -0.35))], w)


def legs(self, out=0.10, reach=0.985):
    return _legs(self, out * 1.5, 0.992)


def fight(men, free, hold=0.10, loose=None, grips=(), shoves=(), size=None, ground_mu=0.8, sub=8, body_mu=0.35, girth=None):
    """Harder, higher, and they hang there a moment."""
    # (Whoever is doing the hitting runs on through it for a step.)
    if len(men) > 1:
        free = [free[0]] + [[(0, 1)] + [(t + 2, v) for t, v in f[1:]] for f in free[1:]]
    # (A man by himself needs none of this: he would leave the picture.)
    one = len(men) == 1
    s = [(m, a, b, (v[0] * 1.25, v[1] * (1.5 if v[1] > 0 else 1.1), v[2] * 1.25), j) for m, a, b, v, j in shoves] if not one else shoves
    # (Nobody goes quite limp: a man on the grass still has his knees and elbows bent.)
    if isinstance(hold, (list, tuple)):
        hold = [[(t, max(v, 0.022)) for t, v in h] if isinstance(h, (list, tuple)) else h for h in hold]
    g, phys.G9 = phys.G9, 5.3 if one else 4.3
    try:
        return _fight(men, free, hold, loose, grips, s, size, ground_mu, sub, body_mu, girth)
    finally:
        phys.G9 = g


for k, f in dict(steps=steps, trunk=trunk, pump=pump, arm=arm, tuck=tuck, legs=legs).items():
    setattr(Man, k, f)
phys.fight = fight
import tackle  # noqa: E402  (after the changes above, so it is made with them)

for m_ in ("carry", "receive", "line", "stand", "tackle"):
    M_ = __import__(m_)
    if hasattr(M_, "fight"):
        M_.fight = fight
import astand, carry, line, receive, stand  # noqa: E402

MOVES, GROUND, SKIP = {}, {}, {"run"}


def move(f):
    MOVES[f.__name__] = f
    return f


def raw(f):
    """Drawn whole with act.py: the changes above stay out of it."""
    def g():
        now = {k: getattr(Man, k) for k in ("steps", "trunk", "pump", "arm", "tuck", "legs")}
        for k, v in dict(steps=_steps, trunk=_trunk, pump=_pump, arm=_arm, legs=_legs).items():
            setattr(Man, k, v)
        try:
            return f()
        finally:
            for k, v in now.items():
                setattr(Man, k, v)
    g.__name__ = f.__name__
    MOVES[f.__name__] = g
    g.src = f
    return g


# ── a throw: ball back and down, front knee up, whip, and he holds the finish. It leaves at frame 8 ─────────────────────
def throw(n=34, coil=1.0, leg=1.0, slot=1.0, out=0.0, bow=0.42, kick=1.0, low=0.0, stay=1.0, vel=None, lean=0.0, hold=0.0, quick=0.0):
    c = coil
    r0, r1 = 3.0 - quick, 8
    keys = [
        (0, dict(h=(0, 0.45, -0.03), t=(0.05, 0.05, -0.75), b=(0.02, 0, 0.0), p=(0.12, ANK, 0.06, 0.1, 0.1), n=(0.17, ANK, -0.08, 0.1, 0.5), l=(0.09, 0.79, 0.25), r=(0.16, 0.82, 0.18), lf=(-0.2, 0.7, 0.6), rf=(0, 0.8, 0.4), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0.2), le=(1, -0.3, 0.1), re=(1, -0.2, 0), eye=(0, 0.95, 6))),
        # everything back over his right leg, front arm at the target
        (r0, dict(e="hit", h=(-0.055 * c, 0.44 - 0.03 * c, -0.11 * c), t=(-0.12 * c + lean, 0.26 * c, -1.05 * c), b=(-0.16 * c, 0.10 * c, -0.35 * c), p=(0.10, ANK + 0.20 * leg, 0.12, 0.35, 0.2), l=(0.10, 0.96, 0.30), lf=(0, 0.3, 0.95), lp=(-0.2, -1, 0), le=(1, 0, 0),
                  r=(0.27 + out * 0.5, 0.80 + 0.10 * slot, -0.16), rf=(0.35, 0.75, -0.5), rp=(0.2, 0.4, 0.9), re=(1, 0.05, -0.35))),
        (r0 + 2, dict(e="io", p=(0.13, ANK, 0.26 * min(max(leg, 0.5), 1.2), 0.0, 0.1))),
        # let go: hips first, arm last, right up off the floor
        (r1, dict(e="inn", h=(0.02, 0.475 - low, 0.06), t=(bow * 0.55 + lean, -0.16 + 0.05 * out, 0.25), b=(0.12, -0.10, 0.50), l=(0.34, 0.72, 0.06), lf=(0, 0, 1), le=(0.9, 0, -0.6), n=(0.16, ANK + 0.03, -0.12, 0.9, 0.2),
                  r=(0.13 + out, 0.72 + 0.42 * slot, 0.17), rf=(-0.1, 0.8, 0.55), rp=(0, -0.45, 0.9), re=(1, 0.2, 0.2))),
        # through and down across his far knee, back leg flying
        (r1 + 4, dict(e="hit", h=(0.03, 0.42 - low, 0.10), t=(bow * 1.35 * (1 - hold) + lean, -0.10, 0.62 * (1 - 0.5 * hold)), b=(0.30 * (1 - hold), -0.12, 0.55 * (1 - 0.6 * hold)), n=(0.15, ANK + 0.24 * kick, -0.26, 1.25, 0.2),
                      r=(-0.03 + 0.14 * hold, 0.56 + 0.42 * hold, 0.32), rf=(-0.6, -0.75 + 0.9 * hold, 0.3), rp=(0.2, -0.3, -0.95), re=(1, 0.0, 0.5), l=(0.37, 0.72, -0.04), eye=(0, 0.9, 6))),
        (r1 + 4 + 7 * stay, dict(e="io", n=(0.15, ANK + 0.15 * kick, -0.20, 1.1, 0.2))),
        (r1 + 13 + 7 * (stay - 1), dict(e="io", h=(0, 0.46, 0.03), t=(0.16, 0, 0.1), b=(0.10, 0, 0.05), n=(0.17, ANK, -0.02, 0.1, 0.2), r=(0.24, 0.60, 0.12), rf=(0, -0.1, 1), rp=(-0.9, -0.2, 0), re=(0.8, 0, -0.5), l=(0.26, 0.60, 0.08))),
        (n - 1, dict(e="io", h=(0, 0.49, 0.02))),
    ]
    return act(n, keys, vel, tight=1.35)


@raw
def thOver():
    # the bullet: a long step, three-quarter arm, chest right down over his front knee, back leg flying
    return throw(36, 1.2, 1.15, 0.80, 0.07, 0.62, 1.5, 0.03, 1.2).out()


@raw
def thQuick():
    return throw(26, 0.55, 0.35, 0.92, 0.02, 0.22, 0.45, stay=0.6, quick=0.6).out()


@raw
def thDeep():
    # everything he has: the ball down by his hip behind him, off the grass as it goes
    m = throw(42, 1.35, 1.45, 1.12, 0.0, 0.62, 1.6, -0.03, 1.4)
    return m.out()


@raw
def thTouch():
    # up on his toes and leaning back, arm straight over the top, and it stays up there
    return throw(38, 0.85, 1.3, 1.22, -0.03, -0.04, 0.35, low=-0.055, stay=1.7, hold=1.35, lean=-0.10).out()


@raw
def thSide():
    return throw(32, 1.05, 0.7, 0.30, 0.22, 0.30, 0.9, 0.05).out()


@raw
def thBack():
    # falling away, front leg kicked up in the air
    m = throw(32, 0.9, 1.3, 1.08, 0.0, 0.05, 0.2, lean=-0.26, hold=0.6)
    return m.out()


def on_the_run(way):
    """Legs of a run, that throw from the waist up."""
    m = astand.goRun()
    n = 26
    b = throw(n, 1.15, 0, 0.92, 0.10, 0.34, 0, hold=0.25)
    q, h = m["q"], m["h"]
    i = np.arange(n) % len(q)
    o = Man(n, 0.0)
    o.q, o.h = b.q.copy(), h[i].copy()
    low = [0] + [I(x + s) for x in ("thigh", "shin", "foot", "toe") for s in "pn"]
    o.q[:, low] = q[i][:, low]
    # (Off the grass as he lets it go.)
    o.h[:, 1] += 0.075 * np.exp(-((np.arange(n) - 7.5) / 3.0) ** 2)
    # shoulders have further to come round when he is going away from his arm
    o.lean("spine", Y, [(0, 0.45 * way), (8, 0.1 * way), (n - 1, 0)]).lean("spine", Z, [(0, 0), (4, -0.16 * way), (12, -0.10 * way), (n - 1, 0)])
    return o.out()


@raw
def thRunR():
    return on_the_run(1)


@raw
def thRunL():
    return on_the_run(-1)


@raw
def thAway():
    return on_the_run(-0.5)


@raw
def qbSnap():
    n = 18
    b = dict(h=(0, 0.425, -0.04), t=(0.34, 0, 0), b=(0.16, 0, 0), p=(0.205, ANK, 0.05, 0, 0.3), n=(0.205, ANK, -0.03, 0, 0.3), l=(0.07, 0.70, 0.30), r=(0.07, 0.70, 0.30), lf=(-0.05, 0.4, 0.9), rf=(-0.05, 0.4, 0.9), lp=(-0.7, 0, 0.6), rp=(-0.7, 0, 0.6), le=(1, -0.3, 0), re=(1, -0.3, 0), eye=(0, 0.8, 3))
    return act(n, [(0, b), (7, dict(e="snap", h=(0, 0.40, -0.10), t=(0.16, 0, 0), l=(0.07, 0.72, 0.20), r=(0.07, 0.72, 0.20))), (15, dict(e="hit", h=(0, 0.46, -0.02), t=(0.08, 0.05, -0.7), b=(0.04, 0, 0), l=(0.04, 0.80, 0.22), r=(0.16, 0.81, 0.18), lf=(-0.1, 0.8, 0.5), rf=(0, 0.8, 0.5), n=(0.18, ANK, -0.07, 0.1, 0.5), eye=(0, 0.95, 6))), (17, {})], tight=1.4).out()


@raw
def qbHand():
    # right down into it, ball shoved out, then a big empty-handed fake
    n = 40
    A = dict(h=(0, 0.45, 0), t=(0.2, 0, -0.2), b=(0.1, 0, 0), p=(0.17, ANK, 0.05, 0, 0.2), n=(0.17, ANK, -0.05, 0, 0.4), l=(0.10, 0.70, 0.2), r=(0.10, 0.70, 0.22), rp=(-0.5, 0.7, 0.2), re=(1, -0.3, -0.3), eye=(-1, 0.7, 2))
    return act(n, [(0, A), (6, dict(e="hit", h=(-0.05, 0.37, 0.02), t=(0.45, 0.18, -0.75), b=(0.16, 0.05, -0.25), n=(0.24, ANK, 0.08, 0, 0.7), r=(0.20, 0.62, 0.36), rf=(0.1, 0, 1), l=(0.30, 0.72, 0.0), eye=(-1.6, 0.6, 2))), (11, dict(e="io")),
                   (18, dict(e="hit", h=(0.04, 0.43, 0.05), t=(0.35, -0.12, 0.35), b=(0.14, 0, 0.3), r=(0.06, 0.60, 0.13), rf=(-0.8, 0.2, 0.4), rp=(-0.2, 0, -1), l=(0.05, 0.63, 0.15), lf=(-0.8, 0.2, 0.4), lp=(-0.2, 0, -1), le=(1, 0, -0.2), re=(1, 0, -0.2), p=(0.17, ANK, 0.16, 0, 0.1), eye=(0.5, 0.8, 4))),
                   (28, dict(e="io")), (39, dict(e="io", h=(0, 0.50, 0), t=(0.06, 0, 0), b=(0.02, 0, 0), p=(0.17, ANK, 0.03, 0, 0.3), n=(0.17, ANK, -0.03, 0, 0.3), l=(0.28, 0.56, 0.05), r=(0.28, 0.56, 0.05), lf=(0.2, -0.7, 0.6), rf=(0.2, -0.7, 0.6), lp=(-0.9, 0, 0), rp=(-0.9, 0, 0), eye=(0, 0.9, 5)))], tight=1.3).out()


@raw
def qbPitch():
    n = 28
    return act(n, [(0, dict(h=(0, 0.44, 0), t=(0.25, 0, 0.1), p=(0.18, ANK, 0.03, 0, 0.2), n=(0.18, ANK, -0.03, 0, 0.2), l=(0.05, 0.64, 0.18), r=(0.07, 0.64, 0.18), lp=(-0.7, 0.6, 0), rp=(-0.7, 0.6, 0), le=(1, 0, -0.3), re=(1, 0, -0.3), eye=(-3, 0.8, 2))),
                   (3, dict(e="hit", h=(0.05, 0.38, -0.02), t=(0.35, -0.1, 0.35), b=(0.12, 0, 0.35), l=(0.15, 0.55, 0.06), r=(-0.03, 0.55, 0.10))),
                   (7, dict(e="hit", h=(-0.07, 0.43, 0.03), t=(0.22, 0.20, -0.85), b=(0.06, 0.05, -0.55), n=(0.29, ANK, 0.05, 0, 0.8), l=(-0.05, 0.82, 0.37), r=(0.13, 0.84, 0.37), lf=(0, 0.3, 0.95), rf=(0, 0.3, 0.95))),
                   (14, dict(e="io")), (27, dict(e="io", h=(0, 0.50, 0), t=(0.06, 0, -0.2), b=(0.02, 0, 0), n=(0.18, ANK, -0.02, 0, 0.3), l=(0.27, 0.57, 0.05), r=(0.27, 0.57, 0.05)))], tight=1.4).out()


import acheer, amoves  # noqa: E402

for M_ in (acheer, amoves):
    for k_, f_ in M_.MOVES.items():
        f_.__name__ = k_
        raw(f_)
import atackle  # noqa: E402

atackle.fight = fight
import acore  # noqa: E402  (after that line: it takes the harder physics from there)
import hits  # noqa: E402


# ── kicks: a long last step, thrown right back, and the leg up past his face mask. The ball leaves at frame 7 ───────────
@move
def kkGoal():
    return stand.kick(40, 0.30, 1.35)


@move
def kkGoal2():
    return stand.kick(38, 0.20, 1.1)


@move
def kkPunt():
    return stand.kick(42, 0.48, 1.0, True)


GR = {"slide", *atackle.ALL, *line.GROUND, *receive.GROUND, *tackle.ALL}


def make(part=0, of=1):
    """The whole set. What has the same name in two places is the later one."""
    src = open(__file__, encoding="utf8").read()
    base = src[src.index("# ── what makes it big") : src.index("import tackle  # noqa")] + "".join(open(os.path.join(HERE_F, f), encoding="utf8").read() for f in ("kit.py", "phys.py"))
    import hashlib, inspect, pickle
    d = os.path.join(REPO, "../source/football/cache")
    jobs = {}
    for M, w in ((stand, None), (line, None), (receive, None)):
        for k, f in M.MOVES.items():
            if k not in astand.MOVES:
                jobs[k] = (lambda f=f: [f()], open(M.__file__, encoding="utf8").read())
    for k, f in {**tackle.ALL, **atackle.ALL}.items():
        jobs[k] = (lambda f=f, k=k: atackle.stop(k, tackle.men(*f())), open(tackle.__file__, encoding="utf8").read() + open(atackle.__file__, encoding="utf8").read())
    # (Mended ones in place of those. Each by what it says itself, and by what they all lean on.)
    whole = open(acore.__file__, encoding="utf8").read()
    lean = whole[: whole.index("\n@move")] + "".join(open(M.__file__, encoding="utf8").read() for M in (tackle, atackle))
    for k, f in acore.ALL.items():
        jobs[k] = (lambda f=f, k=k: atackle.stop(k, tackle.men(*f())), lean + inspect.getsource(f))
    # (Drawn hits. No beat of their own in which the contact hangs.)
    for k, f in hits.CORE.items():
        jobs[k] = (lambda f=f: tackle.men(*f()), lean + open(hits.__file__, encoding="utf8").read())
    for k, f in MOVES.items():
        jobs[k] = (lambda f=f: (lambda r: r if isinstance(r, list) else [r])(f()), src + "".join(open(os.path.join(HERE_F, x), encoding="utf8").read() for x in ("act.py", "astand.py", "acheer.py", "stand.py", "amoves.py")))
    out = {}
    for i, (k, (f, s)) in enumerate(jobs.items()):
        if i % of != part:
            continue
        p = os.path.join(d, f"arc-{k}-{hashlib.sha1((base + s).encode()).hexdigest()[:12]}.pkl")
        if not os.path.exists(p):
            v = f()
            with open(p + ".part", "wb") as o:
                pickle.dump(v, o)
            os.replace(p + ".part", p)
        out[k] = pickle.load(open(p, "rb"))
        if k[:2] == "tk" or k == "sack1":
            out[k] = hits.reel(out[k], hits.LOOSE.get(k, hits.FAR))
    if part == 0 or of == 1:
        out = {**{k: [v] for k, v in carry.make().items() if k not in MOVES and k != "run"}, **out}
    for k, v in out.items():
        if k in stand.LOOPS:
            v[0]["loop"] = True
    return out


if __name__ == "__main__":
    a = [x for x in sys.argv if re.fullmatch(r"\d+/\d+", x)]
    p, o = map(int, a[0].split("/")) if a else (0, 1)
    save(make(p, o), f"arcade{p}" if a else "arcade")
