import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import beat, synthlib as S

# The board's own two sounds on top of the shared ones: a sticker slapped down, and the sag of a bad number.
base = beat.event
def event(kind, t, gain=1.0):
    if kind == "slap": S.put(S.clap(), t, 0.45 * gain)
    elif kind == "low": S.put(S.tom(40, 0.5), t, 0.8 * gain); S.put(S.tom(35, 0.6), t + 0.16, 0.7 * gain)
    else: base(kind, t, gain)
beat.event = event
beat.render(sys.argv[1], sys.argv[2])
