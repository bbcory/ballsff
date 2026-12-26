#!/bin/bash
# Park's page, both sports: taps, scrolling, words. bash ../../pics.sh bash scripts/athlete/park/parkpage.sh now
N=${1:-now}; L=""   # (LESS=1: only what is held sideways.)
for s in nba nfl; do L="$L park/parkpage.html?sport=$s&s=on&want=play=>844x390@2=>pp-$N-$s-side park/parkpage.html?sport=$s&s=on&want=who&open=1=>844x390@2=>pp-$N-$s-who park/parkpage.html?sport=$s&s=new&want=play=>390x844@2=>pp-$N-$s-up-new park/parkpage.html?sport=$s&s=on&want=last=>390x844@2=>pp-$N-$s-up"; done
timeout 170 bun scripts/athlete/park/shoot.ts $L "park/parkpage.html?sport=nba&s=on&want=last=>667x375@2=>pp-$N-nba-small" "park/parkpage.html?sport=nfl&s=on&want=catch=>844x390@1=>x" "park/parkpage.html?sport=nba&s=on&want=gym=>844x390@1=>x" "park/parkpage.html?sport=nba&s=on&want=friends=>844x390@1=>x" 2>&1 | grep -E "tap |WANT|NOT THERE|rror|NEVER" | grep -v DevTools | cut -c1-220
