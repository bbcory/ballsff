import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import synthlib as S
c = json.load(open(sys.argv[1])); TOTAL = c["total"]; S.init(TOTAL)
B = 60 / 140; BAR = 4 * B
ROOTS = [36, 36, 32, 31]; CH = [[60, 63, 67], [60, 63, 67], [56, 60, 63], [55, 59, 62]]
def pads(t0, t1, amp=0.8):
    t = t0; bar = 0
    while t < t1 - 0.05:
        S.put(S.pad(CH[bar % 4], min(BAR, t1 - t) + 0.2), t, amp); t += BAR; bar += 1
def drums(t0, t1, heavy=1.0, hats=True):
    t = t0; bar = 0
    while t < t1 - 0.05:
        for step in range(16):
            ts = t + step * B / 4
            if ts >= t1: break
            if step in (0, 10): S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.6), ts, 0.7 * heavy)
            if step == 8: S.put(S.snare(), ts, 0.6 * heavy)
            if hats and step % 2 == 0: S.put(S.hat(), ts, 0.7, -0.25)
        t += BAR; bar += 1
S.put(S.impact(0.7), 0.05, 1.0); pads(0, TOTAL, 0.7)
drums(0, c["rev"] - 0.6, 0.8)
for t0 in c["clues"]:
    S.put(S.whoosh(0.35), t0 - 0.12, 0.8); S.put(S.pop(), t0 + 0.05, 0.8)
    for k in range(5):  # clock ticks, last two louder
        S.put(S.tick(), t0 + 0.3 + k * 1.0, 1.4 if k >= 3 else 0.9, 0.1)
S.put(S.riser(1.0), c["rev"] - 1.0, 0.8)
S.put(S.impact(1.1), c["rev"], 1.0); S.put(S.ding(), c["rev"] + 0.05, 1.0); S.put(S.crowd(2.0, 0.14), c["rev"], 1.0)
drums(c["rev"] + 0.4, TOTAL, 1.0)
S.put(S.pop(), c["end"], 0.8)
S.master(sys.argv[2], TOTAL); print("ok")
