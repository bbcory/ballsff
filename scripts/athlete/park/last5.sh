#!/bin/bash
# Long shorts, boots, head wrap, bag, headphones: sculpted, close up, in three moves, in the closet; uniforms the same. bash ../../pics.sh bash scripts/athlete/park/last5.sh
[ "$1" = seen ] || { SMALL=1 bash scripts/athlete/park/sculpt.sh | tail -8; grep -q '"bagh"' src/components/park/clothes/street-data.ts || exit 1; }
timeout 220 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=slimL/i_tall/0.5/0.35,youL/i_tall/0.5/2.8,bigL/i_tall/0.5/-0.3,bigL/i_tall/0.5/2.7,slimP/i_tall/0.5/2.7,youP/i_tall/0.5/0.5,bigP/i_tall/0.5/-0.4,youP/i_tall/0.5/1.2/head,slimP/i_tall/0.5/0.4/head,slimL/i_tall/0.5/2.5/head,bigL/i_tall/0.5/0.4/feet,bigP/i_tall/0.5/2.6/feet&to=l&w=600&h=800&packs=none" \
  "park/wear.html?ids=d_wind,bk_sit,run&who=slimL,bigL,youP,bigP&to=last5&packs=nba-falls,nba-dunks,nba-street" "park/same.html" \
  "park/closet.html?career=0&tab=Hats&tap=Headphones=>390x844@1.5=>last-phones" "park/closet.html?career=1&tab=Pants&tap=Long shorts=>844x390@1.5=>last-longs" "park/closet.html?tab=Extras&tap=Shoulder bag=>390x844@1.5=>last-bag"
