#!/bin/bash
# Street clothes in football's own moves, no pads: hit and be hit, the pile, over the head, dives, a throw, a carry. bash ../../pics.sh bash scripts/athlete/park/football.sh
timeout 200 bun scripts/athlete/park/shoot.ts \
  "park/fball.html?team=cold&ids=tkHit,tkHitb,tkGang3,tkGang3c,koBlastb&n=8&w=200&h=210&to=fb-hits" \
  "park/fball.html?team=moving&ids=ctSky,ctRise,ctHighBack,ctDiveFar,ctDiveOne&n=8&w=200&h=210&to=fb-catches" \
  "park/fball.html?team=double&ids=thBullet,run,ctScoop1&n=8&w=200&h=210&to=fb-carry" \
  "park/fball.html?team=cold&pads=1&ids=tkHitb,ctSky,ctDiveFar&n=8&w=200&h=210&to=fb-pads"
timeout 60 bun scripts/athlete/park/shoot.ts "park/footpage.html?s=new=>390x844@1.5=>foot-page-new" "park/footpage.html?s=on=>390x844@1.5=>foot-page-on" "park/footpage.html?s=cut=>844x390@1.5=>foot-page-cut" "park/room.html?s=offline=>390x844@1.5=>room-offline"
