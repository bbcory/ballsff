#!/bin/bash
# The closet's three wishes, held sideways, before (&was=1: closet-was.tsx) and now. bash ../../pics.sh bash scripts/athlete/park/walk.sh
L=""; for w in ${WAS:+"&was=1"} ""; do n=$([ -n "$w" ] && echo was || echo now); L="$L park/closet.html?career=0$w=>844x390@2=>w3-$n-fits park/closet.html?career=0$w&tap=Tops,Hoodie,Denim=>844x390@2=>w3-$n-hoodie"; done
timeout 110 bun scripts/athlete/park/shoot.ts $L ${WAS:+"park/closet.html?career=0&was=1&tap=Tops,Hoodie,Purple,Shoes,High-top=>844x390@2=>w3-was-shoes"} "park/closet.html?career=0&tap=Tops,Hoodie,Purple,Shoes,High-top,Match%20his%20top=>844x390@2=>w3-now-shoes" "park/closet.html?career=0&tap=Shoes,Boots=>667x375@2=>w3-now-small" 2>&1 | grep -E "TAPS|SCROLL|NO BUTTON|rror|done|NEVER" | grep -v DevTools | cut -c1-200
