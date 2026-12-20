import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import synthlib as S
c = json.load(open(sys.argv[1])); TOTAL = c["total"]; S.init(TOTAL)
import beds
bed = beds.pick(TOTAL); B, BAR = bed.B, bed.BAR; drums, pads = bed.drums, bed.pads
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
bed.master(sys.argv[2], TOTAL); print("ok", bed.describe())
