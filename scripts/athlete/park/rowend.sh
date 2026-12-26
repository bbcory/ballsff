#!/bin/bash
# The proposal for basketball's ONE ON ONE: its last moment (the card's pictures need a `feature` on park/play.tsx, put there for the run only). bash ../../pics.sh bash scripts/athlete/park/rowend.sh
B="pic=place-cage-wide.png"
timeout 118 bun scripts/athlete/park/shoot.ts "park/rowend.html?$B&won=7-3,7-5&best=4=>844x390@2=>row-1-won" "park/rowend.html?$B&won=7-3,7-5,7-2,7-6,7-4&best=4&at=600=>844x390@2=>row-2-best" "park/rowend.html?$B&won=7-3,7-5,7-2&lost=5-7&best=4=>844x390@2=>row-3-lost" "park/rowend.html?$B&lost=5-7&best=4=>844x390@2=>row-4-lost-first" \
  ${CARD:+"park/parkpage.html?sport=nba&s=on&row=0,4&want=play=>844x390@2=>rowcard-1-best" "park/parkpage.html?sport=nba&s=on&row=3,4&want=play=>844x390@2=>rowcard-2-running" "park/parkpage.html?sport=nba&s=new&row=0,0&want=play=>844x390@2=>rowcard-3-new"} 2>&1 | grep -E "WANT|tap|NO B|rror|NEVER" | grep -v DevTools | cut -c1-220
