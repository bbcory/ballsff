"""Two runs of pack nfl-stars, drawn with the runs' own kit (pk_runs.py): same ground in the same time as the core stride each is like.
  python pk_stars_runs.py rnVault out.pkl      (pk_stars.py asks for it like that)"""
import pickle, sys

import pk_runs as R

R.run("rnVault", "goRun", "Run: both arms locked over the ball", (1.05, 1.90, 0.07), 0.37, 0.462, 0.024, 0.42, 0.12, 0.15, 0.18, 1.0, 0.4, coil=0.14, tip=0.04, back=0.34, split=0.13, eye=0.75, ball=R.HIGHER,
      free=[(0.0, R.at(R.OVER, -0.045, 0.125, 0.045)), (0.5, R.at(R.OVER, -0.045, 0.137, 0.055))])
R.run("rnHighStep", "goSprint", "Run: high-stepping, nobody near him", (1.75, 2.45, 0.15), 0.27, 0.505, 0.055, 0.04, 0.09, 0.33, 0.30, 1.30, 1.0, coil=0.50, tip=0.07, back=-0.10, split=0.17, eye=1.25, ball=[(t, R.at(a, -0.02, 0.085, 0.03)) for t, a in R.TUCKED],
      free=R.PUMP(R.at(R.CHIN, 0, 0.12, 0.02), R.at(R.POCKET, -0.04, 0.06, -0.03)))

if __name__ == "__main__":
    pickle.dump(R.MOVES[sys.argv[1]](), open(sys.argv[2], "wb"))
