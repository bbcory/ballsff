import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import beat, synthlib as S

# The table's own two sounds: a card put down, and the sag of a bad trade.
base = beat.event
def event(kind, t, gain=1.0):
    if kind == "card": S.put(S.rim(), t, 0.8 * gain); S.put(S.thump(0.16), t, 0.35 * gain)
    elif kind == "low": S.put(S.tom(40, 0.5), t, 0.8 * gain); S.put(S.tom(35, 0.6), t + 0.16, 0.7 * gain)
    else: base(kind, t, gain)
beat.event = event
beat.render(sys.argv[1], sys.argv[2])
