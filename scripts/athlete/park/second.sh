#!/bin/bash
# The clothes a file each; the summer outfit again; the eight teams in theirs. bash ../../heavy.sh bash scripts/athlete/park/second.sh
echo "park-menu $(git rev-parse --short HEAD) second"
[ "$1" = again ] || bash scripts/athlete/park/sculpt.sh || exit 1
bash scripts/athlete/park/rooms.sh
M=""; for t in sunday rattlers deep hands light screen watch regulars; do M="$M${M:+,}${t}0/i_tall/0.5/0.35,${t}1/i_tall/0.5/0.1,${t}2/i_tall/0.5/-0.25"; done
timeout 230 bun scripts/athlete/park/shoot.ts "park/wear.html?ids=d_wind,bk_sit,run&who=slimT,youT,bigT&to=summer" "park/wear.html?mug=slimT/i_hips/0.5/0.4,youT/i_tall/0.5/0.3,bigT/i_tall/0.5/-0.3&to=s" "park/wear.html?mug=$M&to=t&w=450&h=600&level=1" "park/teams.html=>1600x0@1.25=>teams" "park/same.html" "park/real.html?at=14&team=Night Watch=>844x390@2=>real-3"
echo "types:"; bun run typecheck 2>&1 | tail -25; echo "types ended with ${PIPESTATUS[0]}"
