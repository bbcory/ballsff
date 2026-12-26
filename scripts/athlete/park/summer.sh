#!/bin/bash
# The T-shirt, shorts and chain: sculpted, in the same three moves on three men, up close, uniforms still the same, and what ten cost.
echo "park-menu $(git rev-parse --short HEAD) summer"
bash scripts/athlete/park/sculpt.sh || exit 1
timeout 200 bun scripts/athlete/park/shoot.ts "park/wear.html?ids=d_wind,bk_sit,run&who=slimT,youT,bigT&to=summer" "park/wear.html?mug=slimT/i_hips/0.5/0.4,youT/i_tall/0.5/0.3,bigT/i_tall/0.5/-0.3,youT/i_tall/0.5/2.9&to=s" "park/same.html" "park/cost.html"
