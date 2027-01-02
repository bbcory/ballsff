"""Random Week Bracket. The look and the timing are in lib/bracket.py, one for both brackets."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load
import bracket

OUT, S = load(__file__)
bracket.make(OUT, S, "random-week-bracket", years=False)
