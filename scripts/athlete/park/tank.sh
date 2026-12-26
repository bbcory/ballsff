#!/bin/bash
# Tank top and jeans: sculpted, close up, in the three moves and the ball check, in the closet, uniforms the same.
echo "park-menu $(git rev-parse --short HEAD) tank"
bash scripts/athlete/park/sculpt.sh || exit 1
timeout 220 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=slimJ/i_tall/0.5/0.35,youJ/i_hips/0.5/0.35,bigJ/i_tall/0.5/-0.3,youJ/i_tall/0.5/2.8,bigJ/i_tall/0.5/0.2/legs,youJ/i_tall/0.5/0.6/top&to=j&w=600&h=800&packs=none" \
  "park/wear.html?ids=d_wind,bk_sit,run,k_firm_a&who=slimJ,youJ,bigJ&to=tank&packs=nba-falls,nba-dunks,nba-street" "park/same.html" "park/cost.html" \
  "park/closet.html?tab=Tops&tap=Tank top,Red=>390x844@1.5=>closet-tank" "park/closet.html?tab=Pants&tap=Jeans=>390x844@1.5=>closet-jeans" "park/closet.html?career=0&tab=Tops&tap=T-shirt=>390x844@1.5=>closet-career" "park/closet.html?career=0&tab=Hats&tap=Beanie=>390x844@1.5=>closet-career-hat" "park/closet.html?career=1&tab=Pants&tap=Shorts=>390x844@1.5=>closet-career-big"
