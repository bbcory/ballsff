#!/bin/bash
# The clothes, checked: the men in uniform unchanged, then the outfit in a dunk, an ankle breaker's fall and a run on three builds.
#   bash ../../heavy.sh bash scripts/athlete/park/first.sh
echo "park-menu $(git rev-parse --short HEAD)"
[ -f src/components/park/clothes/street-data.ts ] || { echo "the clothes are not sculpted yet"; exit 1; }
timeout 200 bun scripts/athlete/park/shoot.ts "park/wear.html?ids=d_wind,bk_sit,run&to=first" "park/wear.html?mug=you/i_tall/0.5/0.35,slim/i_tall/0.5/0.35,big/i_tall/0.5/0.35&to=look&w=600&h=800" "park/same.html" "park/cost.html"
