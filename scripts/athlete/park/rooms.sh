#!/bin/bash
# The invite and waiting screens at phone size. bash ../../heavy.sh bash scripts/athlete/park/rooms.sh
echo "park-menu $(git rev-parse --short HEAD) rooms"
timeout 150 bun scripts/athlete/park/shoot.ts "park/room.html?s=door=>390x844@1.5=>room-door" "park/room.html?s=join=>390x844@1.5=>room-join" "park/room.html?s=host=>390x844@1.5=>room-host" "park/room.html?s=full=>390x844@1.5=>room-full" "park/room.html?s=guest=>390x844@1.5=>room-guest" "park/room.html?s=host=>844x390@1.5=>room-host-wide" "park/room.html?s=door=>844x390@1.5=>room-door-wide" "park/room.html?s=host=>375x667@1.5=>room-host-small"
