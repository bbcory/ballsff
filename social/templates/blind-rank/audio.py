import json, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import synthlib as S
c = json.load(open(sys.argv[1])); TOTAL = c["total"]; S.init(TOTAL)
import beds
bed = beds.pick(TOTAL); B, BAR = bed.B, bed.BAR; drums, pads = bed.drums, bed.pads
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
bed.tail(c["score"] + 1.2, TOTAL)
bed.master(sys.argv[2], TOTAL); print("ok", bed.describe())
