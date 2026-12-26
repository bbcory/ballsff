#!/bin/bash
# The head wrap from behind, the long shorts' hem, his saved fits; uniforms the same. bash ../../pics.sh bash scripts/athlete/park/fits.sh

timeout 200 bun scripts/athlete/park/shoot.ts \
  "park/wear.html?mug=slimL/i_tall/0.5/2.5/head,bigL/i_tall/0.5/3.1/head,youL/i_tall/0.5/1.7/head,slimP/i_tall/0.5/1.4/head,youP/i_tall/0.5/0.6/head,slimT/i_tall/0.5/0.35/head,slimV/i_tall/0.5/0.4/head&to=l&w=600&h=800&packs=none" "park/wear.html?ids=run&who=youL,slimL,slimT&to=wrap-run&packs=nba-falls" \
  "park/closet.html?career=0&fits=2&tap=My fits=>390x844@1.5=>fits" "park/closet.html?career=0&fits=2&tap=My fits,Save over=>844x390@1.5=>fits-wide" "park/closet.html?fits=2&tap=My fits,Wear,Rename Friday night=>375x667@1.5=>fits-small"
timeout 150 bun scripts/athlete/park/shoot.ts park/sameclothes.html
