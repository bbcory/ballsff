#!/bin/bash
# The Old Gym in the friends' room and on the card after. bash ../../pics.sh bash scripts/athlete/park/gymroom.sh
timeout 150 bun scripts/athlete/park/shoot.ts "park/room.html?s=host&gym=gym=>390x844@1.5=>gym-room" "park/room.html?s=host&gym=gym=>844x390@1.5=>gym-room-wide" "park/room.html?s=host&gym=three=>844x390@1.5=>gym-room-three" "park/room.html?s=host&gym=three=>375x667@1.5=>gym-room-small" "park/room.html?s=guest&gym=gym=>844x390@1.5=>gym-room-guest" "park/end.html?s=won&gym=1=>390x844@1.5=>gym-end" "park/end.html?s=lost&gym=1=>844x390@1.5=>gym-end-lost"
