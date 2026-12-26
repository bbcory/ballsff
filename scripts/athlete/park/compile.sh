#!/bin/bash
# A new browser for each. bash ../../pics.sh bash scripts/athlete/park/compile.sh
for v in ${*:-uniform clothes was clothes uniform was}; do timeout 60 bun scripts/athlete/park/shoot.ts "park/compile.html?v=$v" 2>&1 | grep -E "ready|rror" | cut -c1-600; done
