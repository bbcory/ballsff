"""Background beds: every video gets its own beat.

The style (tempo, drums, bass, lead) comes from a pool that fits the template, and the key, chord loop, drum
variation and lead line change with every episode, so two videos never share a bed. Everything is synthesized
here: no music files, no licenses, no paid services.

Harmony follows one clock from 0:00 (chord_at), so pads, bass, 808s and leads always agree, even when a
template stops and restarts its drums on a visual cue. Drum steps count from each segment's own start, so a
downbeat lands on the cue.

The bed is rendered into its own buffers and mixed in at one loudness (measured above 120 Hz, which is what a
phone speaker plays), so the sound effects sit the same in every style.

Use:  bed = beds.pick(total)            # template from the script's folder, episode from $BB_SPEC
      bed.pads(0, total); bed.drums(0, t1, heavy); bed.tail(t0, total); bed.master(wav_path, total)"""
import hashlib, os, random, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import synthlib as S

# Chord loops as (semitones above the key note, quality). Four bars each.
PROGS = {
    "home":  [(0, "m"), (0, "m"), (8, "M"), (7, "M")],
    "epic":  [(0, "m"), (8, "M"), (3, "M"), (10, "M")],
    "drive": [(0, "m"), (10, "M"), (8, "M"), (10, "M")],
    "fall":  [(0, "m"), (5, "m"), (8, "M"), (7, "M")],
    "rise":  [(8, "M"), (10, "M"), (0, "m"), (0, "m")],
    "pop":   [(0, "M"), (7, "M"), (9, "m"), (5, "M")],
    "doo":   [(0, "M"), (9, "m"), (5, "M"), (7, "M")],
}

# Lead lines: (instrument, gain, [patterns]); a pattern is [(step 0-15, chord tone 0-2 or 3 = root up an
# octave, octaves up)]. Only chord tones, so a lead can never be out of key.
LEADS = {
    "bell_sparse": ("bell", 0.55, [
        [(0, 2, 1), (6, 1, 1), (12, 0, 2)],
        [(0, 0, 2), (8, 2, 1)],
        [(4, 1, 1), (10, 2, 1), (14, 0, 2)],
    ]),
    "dark_bell": ("bell", 0.5, [
        [(0, 0, 1), (3, 1, 1), (6, 0, 1), (12, 2, 0)],
        [(0, 2, 1), (6, 1, 1), (8, 0, 1)],
        [(0, 0, 1), (6, 2, 0), (10, 1, 1)],
    ]),
    "pluck_arp": ("pluck", 0.6, [
        [(0, 0, 1), (2, 1, 1), (4, 2, 1), (6, 3, 1), (8, 2, 1), (10, 1, 1), (12, 2, 1), (14, 1, 1)],
        [(0, 3, 1), (2, 2, 1), (4, 1, 1), (6, 0, 1), (8, 1, 1), (10, 2, 1), (12, 3, 1), (14, 2, 1)],
        [(0, 0, 1), (3, 2, 1), (6, 1, 1), (8, 3, 1), (11, 2, 1), (14, 1, 1)],
    ]),
    "arp16": ("pluck", 0.42, [
        [(i, t, 1) for i, t in enumerate([0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 3, 2])],
        [(i, t, 1) for i, t in enumerate([0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 1, 3, 2, 1, 0])],
        [(i, t, 1) for i, t in enumerate([0, 0, 2, 0, 1, 0, 2, 0, 0, 0, 2, 0, 3, 0, 2, 1])],
    ]),
    "ostinato": ("pluck", 0.72, [
        [(0, 0, 0), (2, 0, 0), (4, 0, 0), (6, 2, 0), (8, 0, 0), (10, 0, 0), (12, 0, 0), (14, 1, 0)],
        [(0, 0, 0), (2, 0, 0), (4, 2, 0), (6, 0, 0), (8, 0, 0), (10, 1, 0), (12, 0, 0), (14, 2, 0)],
    ]),
}

# kick / snare: step tuples to choose from. hats: named patterns (see _hat). bass: [(step, tone, octaves up)].
# stabs: (kind, [step tuples]). Every list is a set of options; the episode picks one.
STYLES = {
    "trap": dict(bpm=(136, 146), progs=["home", "epic", "fall", "drive"], swing=0.0,
                 kick=("808", [(0, 10), (0, 6, 10), (0, 10, 13)]), snare=("snare", [(8,)]),
                 hats=["8", "8roll", "8roll"], bass=[None], stabs=[None],
                 lead=[None, "bell_sparse", "pluck_arp"], pad=0.75),
    "drill": dict(bpm=(138, 144), progs=["home", "fall", "drive"], swing=0.0,
                  kick=("808", [(0, 3, 10), (0, 7, 10, 13)]), snare=("snare", [(8,), (8, 14)]),
                  hats=["tresillo"], bass=[None], stabs=[None],
                  lead=["dark_bell", "dark_bell", None], pad=0.7),
    "halftime": dict(bpm=(150, 158), progs=["home", "fall", "epic"], swing=0.0,
                     kick=("808", [(0, 11), (0, 7)]), snare=("snare", [(8,)]),
                     hats=["4trip", "8"], bass=[None], stabs=[None],
                     lead=["dark_bell", "bell_sparse"], pad=0.85),
    "boombap": dict(bpm=(88, 96), progs=["home", "epic", "fall", "doo"], swing=0.16,
                    kick=("thump", [(0, 7, 10), (0, 10), (0, 3, 10)]), snare=("snare", [(4, 12)]),
                    hats=["8"], bass=[[(0, 0, 0), (7, 0, 0), (10, 0, 0)], [(0, 0, 0), (6, 2, 0), (10, 0, 0)]],
                    stabs=[("keys", [(0, 6), (0, 7, 10)]), ("keys", [(2, 10)])],
                    lead=[None, "pluck_arp"], pad=0.6),
    "house": dict(bpm=(122, 126), progs=["pop", "doo", "epic", "drive"], swing=0.0,
                  kick=("thump", [(0, 4, 8, 12)]), snare=("clap", [(4, 12)]),
                  hats=["offbeat"], bass=[[(2, 0, 0), (6, 0, 0), (10, 0, 0), (14, 0, 1)], [(2, 0, 0), (6, 0, 0), (10, 2, 0), (14, 0, 0)]],
                  stabs=[None, ("keys", [(3, 6, 11, 14)])],
                  lead=["arp16", "pluck_arp"], pad=0.7),
    "synthwave": dict(bpm=(106, 114), progs=["epic", "drive", "rise"], swing=0.0,
                      kick=("thump", [(0, 8), (0, 8, 10)]), snare=("snare", [(4, 12)]),
                      hats=["8"], bass=[[(i, 0, 1 if i in (6, 14) else 0) for i in range(16)], [(i, 0, 0) for i in range(0, 16, 2)]],
                      stabs=[None], lead=["bell_sparse", "arp16"], pad=1.1),
    "drumline": dict(bpm=(100, 110), progs=["epic", "drive", "rise", "home"], swing=0.0,
                     kick=("thump", [(0, 6, 8), (0, 8, 11)]), snare=("snare", [(4, 12)]),
                     hats=["rudiment"], bass=[[(0, 0, 0), (8, 0, 0)]],
                     stabs=[("brass", [(0,), (0, 10)]), ("brass", [(0, 6)])],
                     lead=[None], pad=0.7),
    "newsdesk": dict(bpm=(116, 124), progs=["drive", "epic", "home", "rise"], swing=0.0,
                     kick=("thump", [(0, 8), (0, 6, 8)]), snare=("rim", [(4, 12)]),
                     hats=["16soft"], bass=[[(0, 0, 0), (4, 0, 0), (8, 0, 0), (12, 0, 0)]],
                     stabs=[None, ("brass", [(0,)])],
                     lead=["ostinato"], pad=0.8),
}

# Which styles fit which template. The episode picks one from the pool.
POOLS = {
    "go-nuclear": ["trap", "drill", "house"],
    "sim-10000": ["synthwave", "house", "trap"],
    "would-you-rather": ["boombap", "house", "trap"],
    "birthday-picks": ["house", "boombap", "synthwave"],
    "blind-rank": ["halftime", "drill", "boombap"],
    "random-week-bracket": ["drumline", "trap", "house"],
    "random-year-bracket": ["boombap", "drumline", "synthwave"],
    "stat-shock": ["drill", "halftime", "synthwave"],
    "guess-the-player": ["halftime", "synthwave", "boombap"],
    "fleece-or-fair": ["boombap", "trap", "drill"],
    "perfect-season": ["drumline", "trap", "synthwave"],
    "challenge-17-0": ["drumline", "trap", "synthwave"],
    "perfect-lineup": ["synthwave", "house", "drumline"],
    "power-12": ["drumline", "trap", "halftime"],
    "points-replay": ["synthwave", "drumline", "house"],
    "odd-one-out": ["boombap", "house", "halftime"],
    "stat-by-stat": ["boombap", "house", "drill"],
    "game-day": ["drumline", "newsdesk", "trap"],
    "intel-report": ["newsdesk", "synthwave", "halftime"],
    "start-sit": ["newsdesk", "boombap", "house"],
    "waiver-wire": ["newsdesk", "house", "boombap"],
    "app-spotlight": ["house", "trap", "synthwave"],
    "draft-clock": ["halftime", "drumline", "trap"],
    "trade-chain": ["boombap", "house", "drill"],
    "four-doors": ["halftime", "synthwave", "boombap"],
}
ALL = list(STYLES)
# Loudness the bed is mixed in at (top half of 0.4 s windows, above 120 Hz, before mastering). This is what the
# original single trap bed measured, so sound effects sit where they always have.
TARGET = 0.172


def _seed(template):
    """One number per episode: the episode file if render.sh passed it, else the cue sheet."""
    h = hashlib.md5(template.encode())
    for p in (os.environ.get("BB_SPEC"), sys.argv[1] if len(sys.argv) > 1 else None):
        if p and os.path.isfile(p):
            h.update(open(p, "rb").read())
            break
    return int(h.hexdigest()[:12], 16)


class Bed:
    def __init__(self, total, style, seed):
        r = random.Random(seed)
        self.name = style
        st = STYLES[style]
        self.st = st
        self.bpm = r.randint(*st["bpm"])
        self.B = 60 / self.bpm
        self.BAR = 4 * self.B
        self.key = r.choice([-4, -3, -2, -1, 0, 1, 2, 3])
        self.prog_name = r.choice(st["progs"])
        self.prog = PROGS[self.prog_name]
        self.kick_sound, kicks = st["kick"]
        self.kick = r.choice(kicks)
        self.snare_sound, snares = st["snare"]
        self.snare = r.choice(snares)
        self.hats = r.choice(st["hats"])
        self.bass = r.choice(st["bass"])
        stabs = r.choice(st["stabs"])
        self.stab_kind, self.stab_steps = (stabs[0], r.choice(stabs[1])) if stabs else (None, ())
        lead = r.choice(st["lead"])
        self.lead_name = lead
        if lead:
            self.lead_inst, self.lead_gain, pats = LEADS[lead]
            self.lead_a, self.lead_b = r.sample(pats, 2) if len(pats) > 1 else (pats[0], pats[0])
        self.swing = st["swing"]
        self.pad_amp = st["pad"]
        self.jit = [0.85 + 0.3 * r.random() for _ in range(64)]  # small hat-level changes so it breathes
        self.quiet = []
        self.n = int(S.SR * (total + 0.5))
        self.L = np.zeros(self.n)
        self.R = np.zeros(self.n)
        self._cache = {}
        self.mixed = False

    # ----- harmony -----
    def chord_at(self, t):
        """(808 root, [pad notes]) at time t. One clock from 0:00 for everything."""
        off, q = self.prog[int(max(0.0, t) / self.BAR + 1e-6) % len(self.prog)]
        o = off if off <= 6 else off - 12
        root = 60 + self.key + o
        return 36 + self.key + o, [root, root + (3 if q == "m" else 4), root + 7]

    @property
    def ROOTS(self):
        return [self.chord_at(i * self.BAR)[0] for i in range(4)]

    # ----- plumbing -----
    def _put(self, sig, t, gain=1.0, pan=0.0):
        i = int(t * S.SR)
        if i >= self.n or i < 0:
            return
        s = sig[: self.n - i] * gain
        self.L[i:i + len(s)] += s * (1 - max(0, pan))
        self.R[i:i + len(s)] += s * (1 + min(0, pan))

    def _s(self, key, make):
        if key not in self._cache:
            self._cache[key] = make()
        return self._cache[key]

    def _muted(self, t):
        return any(a <= t < b for a, b in self.quiet)

    # ----- layers -----
    def pads(self, t0, t1, amp=0.8):
        """Sustained chords from t0 to t1, cut on the bar lines of the one clock."""
        t = t0
        while t < t1 - 0.05:
            nxt = min(t1, (int(t / self.BAR + 1e-6) + 1) * self.BAR)
            if nxt - t > 0.08:
                _, notes = self.chord_at(t)
                self._put(S.pad(notes, (nxt - t) + 0.2), t, amp * self.pad_amp / 0.75)
            t = nxt

    def _hat(self, i, bar, ts, step):
        h, j = self.hats, self.jit[(bar * 16 + i) % 64]
        hat = self._s("hat", S.hat)
        if h in ("8", "8roll"):
            if i % 2 == 0:
                self._put(hat, ts, 0.7 * j, -0.25)
            if h == "8roll" and bar % 2 == 1 and i >= 12:  # 32nd-note roll into the next bar
                self._put(hat, ts, 0.45 + 0.08 * (i - 12), -0.25)
                self._put(hat, ts + step / 2, 0.5 + 0.08 * (i - 12), -0.25)
        elif h == "tresillo":
            if i in (0, 3, 6, 8, 11, 14):
                self._put(hat, ts, 0.75 * j, -0.25)
            elif i % 2 == 0:
                self._put(hat, ts, 0.3, -0.25)
        elif h == "4trip":
            if i % 4 == 0:
                self._put(hat, ts, 0.7, -0.25)
            if bar % 2 == 1 and i in (12, 14):  # triplet fill
                for k in range(3):
                    self._put(hat, ts + k * step * 2 / 3, 0.4 + 0.1 * k, -0.25)
        elif h == "offbeat":
            self._put(hat, ts, 0.28 * j, -0.3)
            if i % 4 == 2:
                self._put(self._s("ohat", S.openhat), ts, 0.8, 0.2)
        elif h == "16soft":
            self._put(hat, ts, (0.5 if i % 4 == 0 else 0.28) * j, -0.25)
        elif h == "rudiment":  # marching snare: ghost notes around the backbeat, a roll every fourth bar
            if i in (2, 3, 7, 10, 11, 14, 15):
                self._put(self._s("roll", S.rolltick), ts, 0.55 * j, 0.15)
            if i % 4 == 0:
                self._put(hat, ts, 0.5, -0.25)

    def _step(self, i, bar, ts, step, heavy):
        root, notes = self.chord_at(ts)
        tones = notes + [notes[0] + 12]
        if i in self.kick:
            if self.kick_sound == "808":
                self._put(self._s(("808", root), lambda: S.kick808(S.midi(root), 0.6)), ts, 0.78 * heavy)
            else:
                self._put(self._s("thump", S.thump), ts, 0.66 * heavy)
        if i in self.snare:
            if self.snare_sound == "snare":
                self._put(self._s("snare", S.snare), ts, 0.68 * heavy)
            elif self.snare_sound == "clap":
                self._put(self._s("clap", S.clap), ts, 0.8 * heavy)
            else:
                self._put(self._s("rim", S.rim), ts, 0.9 * heavy, 0.15)
        if self.hats == "rudiment" and bar % 4 == 3 and i >= 12:  # tom fill down the kit
            m = 55 - 4 * (i - 12)
            self._put(self._s(("tom", m), lambda: S.tom(m)), ts, 0.7 * heavy, 0.25 - 0.15 * (i - 12))
        self._hat(i, bar, ts, step)
        if self.bass:
            for s_, tone, octv in self.bass:
                if s_ == i:
                    m = root + 12 + (7 if tone == 2 else 0) + 12 * octv
                    dur = min(0.34, step * 1.9)
                    self._put(self._s(("bass", m, round(dur, 3)), lambda: S.bass(m, dur)), ts, 0.62 if i % 4 == 0 else 0.5)
        if self.stab_kind and i in self.stab_steps:
            key = (self.stab_kind, tuple(notes))
            if self.stab_kind == "brass":
                sig = self._s(key, lambda: S.stab([n - 12 for n in notes] + [notes[0]], 0.42, 0.09, 2600))
                self._put(sig, ts, 0.9 if i == 0 else 0.7)
            else:
                sig = self._s(key, lambda: S.stab(notes, 0.3, 0.09, 1500))
                self._put(sig, ts, 0.8 if i == 0 else 0.6)
        if self.lead_name:
            for s_, tone, octv in (self.lead_a if bar % 2 == 0 else self.lead_b):
                if s_ == i:
                    m = tones[tone] + 12 * octv
                    if self.lead_inst == "bell":
                        sig = self._s(("bell", m), lambda: S.bell(m, 1.0))
                    else:
                        sig = self._s(("pluck", m), lambda: S.pluck(m, 0.36))
                    acc = 1.0 if i % 4 == 0 else 0.78
                    self._put(sig, ts, self.lead_gain * acc, 0.2 if (i // 2) % 2 else -0.1)

    def drums(self, t0, t1, heavy=1.0, hats=True):
        """The whole rhythm section (drums, bass, stabs, lead) from t0 to t1. Bar 1 starts at t0."""
        step = self.B / 4
        t, bar = t0, 0
        while t < t1 - 0.05:
            for i in range(16):
                ts = t + i * step + (self.swing * step if i % 2 else 0.0)
                if ts >= t1:
                    break
                if self._muted(ts):
                    continue
                self._step(i, bar, ts, step, heavy)
            t += self.BAR
            bar += 1

    def tail(self, t0, t1):
        """Half-time kick and snare for a let-down ending."""
        t = t0
        while t < t1 - 0.4:
            root, _ = self.chord_at(t)
            self._put(S.kick808(S.midi(root), 0.9), t, 0.6)
            self._put(self._s("snare", S.snare), t + 2 * self.B, 0.5)
            t += self.BAR

    # ----- mixdown -----
    def loudness(self):
        from scipy.signal import butter, sosfilt
        m = sosfilt(butter(2, 120, "high", fs=S.SR, output="sos"), (self.L + self.R) / 2)
        w = int(S.SR * 0.4)
        rm = np.sort([float(np.sqrt(np.mean(m[k:k + w] ** 2))) for k in range(0, len(m) - w, w)])
        top = rm[len(rm) // 2:]
        return float(np.mean(top)) if len(top) else 0.0

    def mix(self):
        """Add the bed to the main mix at the standard loudness. Safe to call once only."""
        if self.mixed:
            return 1.0
        self.mixed = True
        loud = self.loudness()
        g = min(2.2, max(0.45, TARGET / loud)) if loud > 1e-6 else 1.0
        peak = float(max(np.abs(self.L).max(), np.abs(self.R).max())) * g
        if peak > 1.25:  # keep headroom for the sound effects: never let a kick eat the whole mix
            g *= max(0.8, 1.25 / peak)
        n = min(self.n, S.N)
        S.L[:n] += self.L[:n] * g
        S.R[:n] += self.R[:n] * g
        return g

    def master(self, path, total):
        self.mix()
        S.master(path, total)

    def describe(self):
        return f"{self.name} {self.bpm}bpm key{self.key:+d} {self.prog_name} kick{self.kick} hats:{self.hats} lead:{self.lead_name} stabs:{self.stab_kind}"


def pick(total, template=None, seed=None):
    """The bed for this episode. Template defaults to the folder the running audio.py sits in."""
    template = template or os.environ.get("BB_TEMPLATE") or os.path.basename(os.path.dirname(os.path.abspath(sys.argv[0])))
    seed = _seed(template) if seed is None else seed
    pool = POOLS.get(template, ALL)
    return Bed(total, pool[seed % len(pool)], seed // 7)
