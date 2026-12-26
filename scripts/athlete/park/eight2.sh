#!/bin/bash
# After looking at eight.sh and lots.sh. bash ../../pics-first.sh bash scripts/athlete/park/eight2.sh
SMALL=1 bash scripts/athlete/park/sculpt.sh | tail -1
timeout 230 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=you2/i_tall/0.5/0.8/feet,big4/i_tall/0.5/0.5/feet,slim4/i_tall/0.5/2.6/feet,you2/i_tall/0.5/0.2/top,big2/i_tall/0.5/-0.2/top,big3/i_tall/0.5/2.8/head,slim3/i_tall/0.5/2.6/head,slimT/i_tall/0.5/2.7/head&to=e&w=600&h=800&packs=none" "park/same.html" \
  "park/closet.html?career=0&lots=1&tap=Tops,Stripes=>390x844@2=>lots-up-tops" "park/closet.html?career=0&tap=Shoes,Slides=>390x844@2=>eight-up-shoes" "park/closet.html?career=0&tap=Shoes,Low=>844x390@2=>lots-side-shoes" "park/closet.html?career=0&tap=Tops,Open=>375x667@2=>lots-small-tops" "park/closet.html?career=0&tap=Pants,Cargo=>390x844@2=>eight-up-pants"
