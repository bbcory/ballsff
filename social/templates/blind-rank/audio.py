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
            if step in (0, 10): S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.6), ts, 0.75 * heavy)
            if step == 8: S.put(S.snare(), ts, 0.7 * heavy)
            if step % 2 == 0: S.put(S.hat(), ts, 0.75, -0.25)
        t += BAR; bar += 1
def pads(t0, t1, amp=0.8):
    t = t0; bar = 0
    while t < t1 - 0.05:
        S.put(S.pad(CH[bar % 4], min(BAR, t1 - t) + 0.2), t, amp); t += BAR; bar += 1
S.put(S.impact(0.7), 0.05, 1.0)
drums(0.0, c["gut"]); pads(0.0, TOTAL)
for t in c["rev"]: S.put(S.whoosh(0.35), t - 0.12, 0.8); S.put(S.pop(), t + 0.05, 0.7)
for t in c["hops"]: S.put(S.tick(), t, 0.9, 0.15)
for t in c["locks"]: S.put(S.stamp(), t + 0.2, 0.9)
S.put(S.buzz(), c["gut"], 1.3); S.put(S.impact(0.9), c["gut"], 1.0); S.put(S.crowd(1.5, 0.12), c["gut"], 1.0)
drums(c["gut"] + 2.0, c["truth"])
S.put(S.whoosh(0.5), c["truth"] - 0.25, 1.0); S.put(S.impact(0.6), c["truth"], 1.0)
for t, ok in zip(c["truth_t"], c["ok"]):
    S.put(S.ding() if ok else S.buzz(), t, 0.9 if ok else 0.8)
S.put(S.impact(1.0), c["score"], 1.0); S.put(S.buzz(), c["score"] + 0.05, 0.8)
t = c["score"] + 1.2; bar = 0
while t < TOTAL - 0.4:
    S.put(S.kick808(S.midi(ROOTS[bar % 4]), 0.9), t, 0.6); S.put(S.snare(), t + 2 * B, 0.5); t += BAR; bar += 1
S.master(sys.argv[2], TOTAL); print("ok")
