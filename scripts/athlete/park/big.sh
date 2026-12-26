#!/bin/bash
# Loose tops on very big men: before (the pieces as they are committed) and after. bash ../../pics.sh bash scripts/athlete/park/big.sh
[ "$1" = after ] || timeout 100 bun scripts/athlete/park/shoot.ts "park/fball.html?top=tank&wts=235,300,335&ids=ctSky,run&n=6&w=300&h=300&to=big-tank-was" "park/fball.html?top=tee&wts=235,300,335&ids=ctSky,run&n=6&w=300&h=300&to=big-tee-was"
SMALL=1 bash scripts/athlete/park/sculpt.sh | tail -1
timeout 150 bun scripts/athlete/park/shoot.ts "park/fball.html?top=tank&wts=235,300,335&ids=ctSky,run,ctDiveFar&n=6&w=300&h=300&to=big-tank" "park/fball.html?top=tee&wts=235,300,335&ids=ctSky,run,ctDiveFar&n=6&w=300&h=300&to=big-tee" "park/fball.html?top=vest&wts=235,300,335&ids=ctSky,run&n=6&w=300&h=300&to=big-vest" "park/wear.html?ids=d_wind,bk_sit&who=slimT,youT,bigJ&to=big-hoops&packs=nba-falls,nba-dunks"
