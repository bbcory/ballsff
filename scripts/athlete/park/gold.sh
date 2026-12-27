#!/bin/bash
# The gold gloves, switched on here only: won, in the closet before and after, on the card; and a zero that says why. bash ../../pics.sh bash scripts/athlete/park/gold.sh
timeout 115 bun scripts/athlete/park/shoot.ts "park/oneend.html?gold=1&balls=10,10,0,10&kinds=caught,caught,dropped,caught&was=22&at=1000=>844x390@2=>gold-won" "park/oneend.html?balls=2,0,0,4&kinds=caught,picked,dropped,caught&was=22&at=1000=>844x390@2=>zero-why" "park/parkpage.html?gold=1&sport=nfl&s=on&best=22&want=catch=>844x390@2=>gold-card" \
  "park/closet.html?gold=1&best=22&tap=Arms,Gloves=>844x390@2=>gold-notyet" "park/closet.html?gold=1&best=30&tap=Arms,Gloves,Gold gloves=>844x390@2=>gold-on" 2>&1 | grep -E "WANT|TAPS|NO BUTTON|kept|rror|NEVER" | grep -v DevTools | cut -c1-260
