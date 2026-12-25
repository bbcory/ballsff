#!/bin/bash
# Draws all five packs, then the bar's checks (by id, so nothing is rewritten) and hands.ts, two at a time.
cd "$(dirname "$0")/../../.."; PY="/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe"; T=$(mktemp -d); A=(${@:-defense offball passes cheer pregame})
for p in ${A[@]}; do nice -n 10 "$PY" scripts/athlete/hoops2/$p.py > $T/draw-$p 2>&1 & done; wait; grep -lE "Error|not written" $T/draw-* | xargs -r cat
one() { nice -n 10 bun scripts/athlete/bar.ts nba-$1 $(grep -oP '^    \K\w+(?=: ")' src/components/rebuild/athlete/packs/nba-$1.ts) | grep -E "FAIL|of .* pass"; nice -n 10 bun scripts/athlete/hoops2/hands.ts nba-$1 | grep -E "LOOK|to look"; }
for ((i=0;i<${#A[@]};i+=2)); do for p in ${A[@]:i:2}; do one $p > $T/$p & done; wait; done; for p in ${A[@]}; do cat $T/$p; done; rm -r $T
