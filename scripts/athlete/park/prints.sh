#!/bin/bash
# Prints and patterns in the new closet, and on the newest shapes. bash ../../pics-first.sh bash scripts/athlete/park/prints.sh
timeout 235 bun scripts/athlete/park/shoot.ts "looks.html?arcade=1&what=cloth:shapes&shot=full=>1600x1100@1=>pr-shapes" "park/same.html" "park/compile.html?v=clothes" \
  "park/closet.html?career=0=>390x844@2=>pr-up-fits" "park/closet.html?career=0&tap=Front,Bear=>390x844@2=>pr-up-front" "park/closet.html?career=0&tap=Front,Skull=>844x390@2=>pr-side-front" "park/closet.html?career=0&tap=Tops,Camo=>390x844@2=>pr-up-tops" "park/closet.html?career=1&tap=Tops,Plaid=>844x390@2=>pr-side-tops" \
  "park/closet.html?career=0&tap=Hats,Cap,Bolt=>390x844@2=>pr-up-hats" "park/closet.html?career=0&tap=Shoes,Runner=>390x844@2=>pr-up-shoes" \
  "park/wear.html?mug=big3/i_tall/0.5/2.7/head,slim3/i_tall/0.5/2.7/head,n2/i_tall/0.5/0.8/feet,you2/i_tall/0.5/0.8/feet,you2/i_tall/0.5/2.6/feet&to=mend&w=600&h=800&packs=none"
