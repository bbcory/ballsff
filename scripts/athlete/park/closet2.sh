#!/bin/bash
# The closet again, after the polish. bash ../../heavy.sh bash scripts/athlete/park/closet2.sh
echo "park-menu $(git rev-parse --short HEAD) closet2"
timeout 150 bun scripts/athlete/park/shoot.ts "park/closet.html?=>390x844@1.5=>closet-tops" "park/closet.html?tab=Hats&tap=Beanie,Red=>390x844@1.5=>closet-hats" "park/closet.html?tab=Shoes&tap=High-top=>390x844@1.5=>closet-shoes" "park/closet.html?tab=Tops&tap=Hoodie,Stripes,Green=>844x390@1.5=>closet-wide" "park/closet.html?tab=Extras&tap=Silver,Visor=>375x667@1.5=>closet-small" "park/same.html"
