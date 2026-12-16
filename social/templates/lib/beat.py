"""Shared audio for the batch-2 templates: a 140 BPM trap bed plus sound effects on the visual cues.

cues.json carries {"total": s, "events": [[t, kind, gain], ...], "quiet": [[t0, t1], ...]}.
kind: tick pop popup whoosh impact ding buzz stamp swish riser:<dur> roll:<dur> crowd:<dur>
"quiet" spans drop the drums (suspense); pads keep going. No music files or licenses."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import synthlib as S

B = 60 / 140
BAR = 4 * B
ROOTS = [36, 36, 32, 31]
CH = [[60, 63, 67], [60, 63, 67], [56, 60, 63], [55, 59, 62]]


def _quiet(t, spans):
    return any(a <= t < b for a, b in spans)


def bed(total, spans, heavy=1.0):
    t, bar = 0.0, 0
    while t < total - 0.05:
        S.put(S.pad(CH[bar % 4], min(BAR, total - t) + 0.2), t, 0.75)
        for step in range(16):
            ts = t + step * B / 4
            if ts >= total or _quiet(ts, spans):
                continue
            if step in (0, 10):
                S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.6), ts, 0.8 * heavy)
            if step == 8:
                S.put(S.snare(), ts, 0.7 * heavy)
            if step % 2 == 0:
                S.put(S.hat(), ts, 0.7, -0.25)
        t += BAR
        bar += 1


def event(kind, t, gain=1.0):
    name, _, arg = kind.partition(":")
    d = float(arg) if arg else 0.0
    if name == "tick": S.put(S.tick(), t, gain, 0.1)
    elif name == "pop": S.put(S.pop(), t, gain)
    elif name == "popup": S.put(S.pop(True), t, gain)
    elif name == "whoosh": S.put(S.whoosh(0.45), t - 0.1, gain)
    elif name == "impact": S.put(S.impact(1.0), t, gain)
    elif name == "ding": S.put(S.ding(), t, gain)
    elif name == "buzz": S.put(S.buzz(), t, gain)
    elif name == "stamp": S.put(S.stamp(), t, gain)
    elif name == "swish": S.put(S.swish(), t, gain)
    elif name == "riser": S.put(S.riser(max(0.3, d)), t, gain)
    elif name == "crowd": S.put(S.crowd(max(0.3, d), 0.14), t, gain)
    elif name == "roll":
        x, gap = t, 0.16
        while x < t + d - 0.05:
            S.put(S.rolltick(), x, gain, 0.1)
            x += gap
            gap = max(0.035, gap * 0.9)


def render(cues_path, wav_path):
    c = json.load(open(cues_path))
    total = c["total"]
    S.init(total)
    S.put(S.impact(0.7), 0.04, 1.0)
    bed(total, c.get("quiet", []))
    for e in c.get("events", []):
        event(e[1], e[0], e[2] if len(e) > 2 else 1.0)
    os.makedirs(os.path.dirname(os.path.abspath(wav_path)), exist_ok=True)
    S.master(wav_path, total)
    print("ok")


if __name__ == "__main__":
    render(sys.argv[1], sys.argv[2])
