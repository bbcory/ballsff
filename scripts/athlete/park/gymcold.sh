#!/bin/bash
# The Old Gym from a cold start (a new browser each time): in uniform, dressed, and both once more the other way round. bash ../../pics.sh bash scripts/athlete/park/gymcold.sh
for u in "late=1" "outfit=new" "outfit=new" "late=1"; do echo "== $u"; timeout 70 bun scripts/athlete/park/shoot.ts "park/real.html?gym=1&$u&at=20=>844x390@2=>gym-cold" 2>&1 | grep "a frame"; done
