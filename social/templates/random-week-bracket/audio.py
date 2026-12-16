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
S.put(S.impact(0.7), 0.05, 1.0); pads(0, TOTAL, 0.7); drums(0, c["mt"][6])
for k, t0 in enumerate(c["mt"]):
    a, b, w, pa, pb, win = c["log"][k]
    S.put(S.whoosh(0.3), t0 - 0.1, 0.7)
    # week reel ticks decelerating (power3.out over 0.9s, 31 steps)
    for n in range(1, 31):
        u = 1 - (1 - n / 31) ** (1 / 3); S.put(S.tick(), t0 + 0.15 + u * 0.9, 0.7, 0.1)
    S.put(S.ding(), t0 + 1.05, 0.8)
    upset = win != min(a, b); dnp = pa == 0 or pb == 0
    if dnp: S.put(S.buzz(), t0 + 2.0, 1.2); S.put(S.impact(0.8), t0 + 2.0, 1.0); S.put(S.crowd(1.2, 0.13), t0 + 2.0, 1.0)
    elif upset: S.put(S.stamp(), t0 + 2.0, 1.0); S.put(S.crowd(1.0, 0.12), t0 + 2.0, 1.0)
    else: S.put(S.pop(), t0 + 2.0, 0.8)
t6 = c["mt"][6]
S.put(S.riser(1.2), t6 + 0.0, 0.7); S.put(S.crowd(c["champ"] - t6, 0.1), t6, 1.0)
S.put(S.impact(1.2), c["champ"], 1.0); S.put(S.ding(), c["champ"] + 0.05, 1.0); S.put(S.crowd(2.5, 0.18), c["champ"], 1.0)
drums(c["champ"] + 0.4, TOTAL, 1.05)
S.master(sys.argv[2], TOTAL); print("ok")
