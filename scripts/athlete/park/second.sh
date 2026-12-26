#!/bin/bash
# The eight teams in their own clothes, a real game, the summer outfit, both outfits at the ball check, uniforms still the same, the waiting screens.
#   bash ../../heavy.sh bash scripts/athlete/park/second.sh
echo "park-menu $(git rev-parse --short HEAD) second"
M=""; for t in sunday rattlers deep hands light screen watch regulars; do M="$M${M:+,}${t}0/i_tall/0.5/0.35,${t}1/i_tall/0.5/0.1,${t}2/i_tall/0.5/-0.25"; done
timeout 238 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=$M&to=t&w=450&h=600&level=1&packs=none" "park/teams.html=>1600x0@1.25=>teams" \
  "park/real.html?at=13&team=Night Watch=>844x390@2=>real-3" "park/real.html?at=11&team=Rim Rattlers=>844x390@2=>real-4" \
  "park/wear.html?ids=d_wind,bk_sit,run&who=slimT,youT,bigT&to=summer" "park/wear.html?ids=k_firm_a,k_bounce_b&who=slim,bigT,big&to=check&packs=nba-street" \
  "park/wear.html?mug=slimT/i_hips/0.5/0.4,youT/i_tall/0.5/0.3,bigT/i_tall/0.5/-0.3&to=s&packs=none" "park/same.html" \
  "park/room.html?s=host=>390x844@1.5=>room-host" "park/room.html?s=door=>390x844@1.5=>room-door" "park/room.html?s=host=>844x390@1.5=>room-host-wide"
