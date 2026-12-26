#!/bin/bash
# Heavy legs in shorts, once more. bash ../../heavy.sh bash scripts/athlete/park/sixth.sh
echo "park-menu $(git rev-parse --short HEAD) sixth"
timeout 120 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=bigT/i_tall/0.5/0.1/legs,bigT/i_tall/0.5/2.9/legs,youT/i_tall/0.5/0.3/legs&to=z&w=600&h=800&packs=none" \
  "park/wear.html?ids=run,bk_sit,d_wind&who=bigT,youT&to=thigh" "park/same.html"
