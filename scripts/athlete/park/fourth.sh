#!/bin/bash
# After the third: shoes, the heavy man's shorts, uniforms, the full room. bash ../../heavy.sh bash scripts/athlete/park/fourth.sh
echo "park-menu $(git rev-parse --short HEAD) fourth"
bash scripts/athlete/park/sculpt.sh || exit 1
timeout 200 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=slimX/i_tall/0.5/0.7/feet,youX/i_tall/0.5/0.7/feet,bigX/i_tall/0.5/-0.4/feet,bigT/i_tall/0.5/0.1/legs,slimX/i_tall/0.5/0.35,youX/i_tall/0.5/0.35&to=x&w=600&h=800&packs=none" \
  "park/wear.html?ids=k_firm_a&who=bigT&to=thigh&packs=nba-street" "park/wear.html?ids=bk_sit,run&who=bigT,youX&to=shoes" "park/same.html" "park/cost.html" \
  "park/room.html?s=full=>390x844@1.5=>room-full"
