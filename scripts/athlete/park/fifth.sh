#!/bin/bash
# Shoes on heavy legs, and uniforms still the same. bash ../../heavy.sh bash scripts/athlete/park/fifth.sh
echo "park-menu $(git rev-parse --short HEAD) fifth"
timeout 150 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=bigR/i_tall/0.5/0.5/feet,bigH/i_tall/0.5/0.5/feet,bigT/i_tall/0.5/0.5/feet,bigX/i_tall/0.5/0.5/feet,slimX/i_tall/0.5/0.5/feet,youX/i_tall/0.5/0.7/feet&to=z&w=600&h=800&packs=none" \
  "park/wear.html?ids=run,bk_sit&who=bigR,bigT,slimX&to=shoes" "park/wear.html?mug=bigT/i_tall/0.5/0.1/legs,youT/i_tall/0.5/0.3/legs&to=z&w=600&h=800&packs=none" "park/same.html"
