#!/bin/bash
# Bandana, durag, gloves; the computer's teams; the closet again. bash ../../pics-first.sh bash scripts/athlete/park/heads.sh
timeout 200 bun scripts/athlete/park/shoot.ts "looks.html?what=cloth:heads&shot=head&w=300&h=360&cols=4=>1200x720@1=>hd-heads" "looks.html?what=cloth:heads&shot=full=>1600x380@1=>hd-full" "looks.html?what=cloth:teams&shot=full&cols=12=>2400x760@1=>hd-teams" "looks.html?what=cloth:football&shot=full&cols=10=>2000x1520@1=>hd-football" \
  "park/closet.html?career=0&tap=Front=>390x844@2=>hd-up-front" "park/closet.html?career=0&tap=Arms,Gloves=>844x390@2=>hd-side-arms" "park/closet.html?career=0&tap=Shoes,Runner=>390x844@2=>hd-up-shoes" \
  "park/wear.html?mug=you2/i_tall/0.5/0.8/feet,slim4/i_tall/0.5/-0.5/feet&to=mend&w=600&h=800&packs=none" "park/same.html"
for v in clothes uniform; do timeout 60 bun scripts/athlete/park/shoot.ts "park/compile.html?v=$v" 2>&1 | grep -E "ready|rror" | cut -c1-600; done
