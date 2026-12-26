#!/bin/bash
# Small text against the whole, uniforms, a game, and how long each takes to get ready. bash ../../pics.sh bash scripts/athlete/park/once.sh
timeout 100 bun scripts/athlete/park/shoot.ts "park/sameclothes.html" "park/same.html" "park/footreal.html?hoops=1&s=1.5&n=8&to=on-hoops=>844x390@2" 2>&1 | grep -E "level|same|rror|done|NEVER" | grep -v DevTools | cut -c1-200
for v in none him game all all game him none; do timeout 40 bun scripts/athlete/park/shoot.ts "park/compile.html?v=$v" 2>&1 | grep -E "ready|rror" | cut -c1-90; done
