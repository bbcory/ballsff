#!/bin/bash
# The small things and the football body. bash ../../heavy.sh bash scripts/athlete/park/third.sh
echo "park-menu $(git rev-parse --short HEAD) third"
bash scripts/athlete/park/sculpt.sh || exit 1
timeout 238 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=watch0/i_tall/0.5/0.35,watch1/i_tall/0.5/0.1,watch2/i_tall/0.5/-0.25&to=t&w=450&h=600&level=1&packs=none" "park/teams.html=>1600x0@1.25=>teams" "park/real.html?at=11&team=Rim=>400x200@1=>warm" "park/real.html?at=14&team=Night Watch=>844x390@2=>real-3" \
  "park/wear.html?mug=slimX/i_tall/0.5/0.35,youX/i_tall/0.5/0.35,bigX/i_tall/0.5/-0.3,tallX/i_tall/0.5/0.35&to=x&packs=none" \
  "park/wear.html?mug=slimX/i_tall/0.5/0.35/head,youX/i_tall/0.5/0.6/head,bigX/i_tall/0.5/-0.4/head,tallX/i_tall/0.5/1.2/head,slimX/i_tall/0.5/0.7/feet,youX/i_tall/0.5/0.7/feet&to=x&w=600&h=800&packs=none" \
  "park/wear.html?ids=d_wind,bk_sit,run&who=slimX,youX,bigX&to=extras" "park/wear.html?ids=k_firm_a&who=bigT&to=thigh&packs=nba-street" \
  "park/fball.html?ids=run,juke10L,truck5,koFold,hurdle3&to=fball" "park/same.html" \
  "park/room.html?s=join=>390x844@1.5=>room-join" "park/room.html?s=full=>390x844@1.5=>room-full" "park/room.html?s=guest=>390x844@1.5=>room-guest" "park/room.html?s=host=>375x667@1.5=>room-host-small"
