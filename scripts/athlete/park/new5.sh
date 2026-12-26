#!/bin/bash
# Jacket, vest, bucket hat, high socks, arm sleeves: close up, in three moves, in the closet; uniforms the same. bash ../../pics.sh bash scripts/athlete/park/new5.sh
timeout 200 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=slimK/i_tall/0.5/0.35,youK/i_tall/0.5/2.8,bigK/i_tall/0.5/-0.3,slimV/i_hips/0.5/0.35,youV/i_tall/0.5/2.8,bigV/i_tall/0.5/0.3,bigK/i_tall/0.5/2.8,slimW/i_tall/0.5/2.8,slimW/i_tall/0.5/0.4/head,bigW/i_tall/0.5/1.6/head,bigW/i_tall/0.5/0.3/legs,youW/i_tall/0.5/0.3/legs&to=n&w=600&h=800&packs=none" \
  "park/wear.html?ids=d_wind,bk_sit,run&who=slimK,bigK,youV,bigV,bigW&to=new5&packs=nba-falls,nba-dunks,nba-street" "park/cost.html" \
  "park/wear.html?mug=youK/i_tall/0.5/0.35,youV/i_tall/0.5/0.35,slimK/i_tall/0.5/2.8,bigV/i_tall/0.5/2.8&to=far&w=220&h=220&d=62&packs=none" \
  "park/closet.html?career=0&tab=Tops&tap=Jacket=>390x844@1.5=>new-jacket" "park/closet.html?tab=Shoes&tap=High=>375x667@1.5=>new-socks" "park/closet.html?career=1&tab=Tops&tap=Vest,Whole outfit=>844x390@1.5=>new-vest"
