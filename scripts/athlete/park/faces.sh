#!/bin/bash
# bash ../../pics.sh bash scripts/athlete/park/faces.sh
rm -rf ../../source/shots/park-men; timeout 170 bun scripts/athlete/park/shoot.ts "park/faces.html?half=0=>1600x380@1=>faces0" "park/faces.html?half=1=>1600x380@1=>faces1" 2>&1 | grep -E "FACES|NOTHING|rror|NEVER" | grep -v DevTools | cut -c1-200
mkdir -p public/park/men && for f in ../../source/shots/park-men/*.png; do cp "$f" "public/park/men/$(basename "$f" .png).webp"; done; ls public/park/men | wc -l; du -ch public/park/men/* | tail -1
