import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import synthlib as S
c = json.load(open(sys.argv[1])); TOTAL = c["total"]; S.init(TOTAL)
import beds
bed = beds.pick(TOTAL); B, BAR = bed.B, bed.BAR; drums, pads = bed.drums, bed.pads
S.put(S.impact(0.7), 0.05, 1.0); S.put(S.whoosh(0.5), 0.15, 0.8); pads(0, TOTAL, 0.7)
drums(0, c["proj"])
for t in c["picks"]:
    S.put(S.whoosh(0.35), t, 0.7); S.put(S.pop(), t + 0.62, 0.8)
S.put(S.impact(0.9), c["proj"], 0.9)
end_drums = c["suspense"] if c["suspense"] is not None else c["end"]
drums(c["season"], end_drums, 0.9)
for t, w in zip(c["games"], c["wins"]):
    S.put(S.tick() if w else S.stamp(), t + 0.12, 1.0 if w else 0.9, 0.1)
if c["suspense"] is not None:
    S.put(S.riser(1.8), c["suspense"], 0.7)
S.put(S.impact(1.2), c["end"] + 0.28, 1.1)
if c["perfect"]:
    S.put(S.crowd(2.5, 0.2), c["end"] + 0.28, 1.0)
drums(c["end"] + 0.6, TOTAL, 1.0)
bed.master(sys.argv[2], TOTAL); print("ok", bed.describe())
