#!/bin/bash
# bash ../../pics.sh bash scripts/athlete/park/faces-qb.sh
rm -rf ../../source/shots/park-qb; timeout 170 bun scripts/athlete/park/shoot.ts "park/faces-qb.html=>900x200@1=>faces-qb" 2>&1 | grep -E "FACES|NOTHING|rror|NEVER" | grep -v DevTools | cut -c1-200
mkdir -p public/park/qb && for f in ../../source/shots/park-qb/*.png; do cp "$f" "public/park/qb/$(basename "$f" .png).webp"; done; ls public/park/qb; du -ch public/park/qb/* | tail -1
