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
def drums(t0, t1, heavy=1.0):
    t = t0; bar = 0
    while t < t1 - 0.05:
        for step in range(16):
            ts = t + step * B / 4
            if ts >= t1: break
            if step in (0, 10): S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.6), ts, 0.75 * heavy)
            if step == 8: S.put(S.snare(), ts, 0.65 * heavy)
            if step % 2 == 0: S.put(S.hat(), ts, 0.7, -0.25)
        t += BAR; bar += 1
S.put(S.impact(0.7), 0.05, 1.0); S.put(S.whoosh(0.5), 0.15, 0.8); pads(0, TOTAL, 0.7)
drums(0, c["timer"])
for k in range(5): S.put(S.tick(), c["timer"] + k * 1.0, 1.4 if k >= 3 else 1.0, 0.1)
S.put(S.riser(c["tl"]), c["timer"], 0.5)
S.put(S.whoosh(0.4), c["math"] - 0.1, 0.9)
drums(c["math"], c["stamp"] - 0.3, 0.9)
S.put(S.pop(), c["math"] + 0.5, 0.8); S.put(S.pop(), c["math"] + 1.6, 0.8)
S.put(S.stamp(), c["stamp"] + 0.2, 1.2); S.put(S.impact(1.1), c["stamp"] + 0.2, 1.0); S.put(S.crowd(1.6, 0.14), c["stamp"] + 0.2, 1.0)
drums(c["stamp"] + 0.9, TOTAL, 1.0)
S.put(S.pop(), c["why"], 0.7); S.put(S.pop(), c["cta"], 0.8)
S.master(sys.argv[2], TOTAL); print("ok")
