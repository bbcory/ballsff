#!/bin/bash
# Today's man, switched on here only: his card (somebody who has played, somebody new, beaten), and the last moment with him. bash ../../pics.sh bash scripts/athlete/park/today.sh
G=11.8.15.12.6.19.12.9.14.11
timeout 118 bun scripts/athlete/park/shoot.ts "park/parkpage.html?sport=nfl&s=on&best=22&man=$G&want=play=>844x390@2=>man-1-card" "park/parkpage.html?sport=nfl&s=new&man=&want=play=>844x390@2=>man-2-new" "park/parkpage.html?sport=nfl&s=on&best=22&man=$G&beaten=1&want=play=>844x390@2=>man-3-beaten" "park/parkpage.html?sport=nfl&s=on&best=22&man=$G&want=play=>390x844@2=>man-up" \
  "park/oneend.html?man=$G&balls=10,5,1,2&was=22&at=1000=>844x390@2=>man-4-won" "park/oneend.html?man=$G&balls=5,2,0,4&was=22&at=1000=>844x390@2=>man-5-near" 2>&1 | grep -E "TODAY|WANT|rror|NEVER" | grep -v DevTools | cut -c1-200
