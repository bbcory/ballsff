import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import synthlib as S
c = json.load(open(sys.argv[1])); TOTAL = c["total"]; S.init(TOTAL)
B = 60 / 140; BAR = 4 * B
ROOTS = [36, 36, 32, 31]; CH = [[60, 63, 67], [60, 63, 67], [56, 60, 63], [55, 59, 62]]
def drums(t0, t1, heavy=1.0):
    t = t0; bar = 0
    while t < t1 - 0.05:
        for step in range(16):
            ts = t + step * B / 4
            if ts >= t1: break
            if step in (0, 10): S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.6), ts, 0.8 * heavy)
            if step == 8: S.put(S.snare(), ts, 0.75 * heavy)
            if step % 2 == 0: S.put(S.hat(), ts, 0.8, -0.25)
        t += BAR; bar += 1
def pads(t0, t1, amp=0.8):
    t = t0; bar = 0
    while t < t1 - 0.05:
        S.put(S.pad(CH[bar % 4], min(BAR, t1 - t) + 0.2), t, amp); t += BAR; bar += 1
# hook + spins: beat under everything until suspense
S.put(S.impact(0.7), 0.05, 1.0)
drums(0.0, c["susp"]); pads(0.0, c["susp"])
for t in c["ticks"]: S.put(S.tick(), t, 0.9, 0.1)
for t0 in c["spins"]: S.put(S.whoosh(0.4), t0 - 0.1, 0.8); S.put(S.ding(), t0 + c["len"], 1.0)
for t0 in c["spins"]: S.put(S.pop(), t0 + c["len"] + 0.25, 0.8)
for tb in c["bad"]: S.put(S.buzz(), tb - 0.3, 1.0); S.put(S.stamp(), tb, 1.0)
S.put(S.impact(0.6), c["ovr"] + 0.9, 1.0)
S.put(S.whoosh(0.5), c["sim"] - 0.2, 1.0)
for i, (t, r) in enumerate(zip(c["games"], c["res"])):
    if i == 16: break
    S.put(S.pop(True) if r == "W" else S.buzz(), t, 0.7 if r == "W" else 0.5, 0.2 if i % 2 else -0.2)
# suspense: drop beat, drum roll accelerating + crowd swell + riser
ts, tf = c["susp"], c["games"][16]
S.put(S.riser(tf - ts), ts, 0.9); S.put(S.crowd(tf - ts + 0.3, 0.15), ts, 1.0)
t = ts; gap = 0.16
while t < tf - 0.05:
    S.put(S.rolltick(), t, 0.9, 0.1); t += gap; gap = max(0.035, gap * 0.9)
S.put(S.buzz() if c["res"][16] == "L" else S.ding(), tf, 1.3); S.put(S.impact(1.1), tf, 1.0)
# end: sad half-time tail then beat back under CTA
pads(c["end"], TOTAL, 0.7)
t = c["end"] + 1.6; bar = 0
while t < TOTAL - 0.4:
    S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.9), t, 0.6); S.put(S.snare(), t + 2 * B, 0.5); t += BAR; bar += 1
S.put(S.pop(), c["end"] + 1.6, 0.8)
S.master(sys.argv[2], TOTAL); print("ok")
