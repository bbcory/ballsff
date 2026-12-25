#!/bin/bash
# Draws a pack and puts it through the bar in four parts at once, at low priority: hoops2/check.sh nba-offball [ids…]
# (Parts don't write the list of what is turned down. When a wave is finished, run `bun scripts/athlete/bar.ts <pack>` by itself: that does.)
cd "$(dirname "$0")/../../.."; P=$1; shift
PY="/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe"
nice -n 10 "$PY" scripts/athlete/hoops2/${P#nba-}.py || exit 1
IDS=(${@:-$(grep -oP '^    \K\w+(?=: ")' src/components/rebuild/athlete/packs/$P.ts)})
T=$(mktemp -d); N=${N:-4}
for i in $(seq 0 $((N-1))); do L=(); for ((j=i;j<${#IDS[@]};j+=N)); do L+=(${IDS[j]}); done
  [ ${#L[@]} -gt 0 ] && nice -n 10 bun scripts/athlete/bar.ts $P ${L[@]} > $T/$i 2>&1 & done; wait
cat $T/* | grep -v "of .* pass" | sort; echo "$(cat $T/* | grep -c ^PASS) of ${#IDS[@]}"; rm -r $T
