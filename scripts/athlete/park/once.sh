#!/bin/bash
# The clothes' paint, old (wear-was.ts) and new: the same picture, and how long each takes to get ready. bash ../../pics.sh bash scripts/athlete/park/once.sh
timeout 100 bun scripts/athlete/park/shoot.ts "park/sameclothes.html" 2>&1 | grep -E "level|rror|done|NEVER" | cut -c1-300
bash scripts/athlete/park/compile.sh ${*:-was clothes clothes was was clothes clothes was} | cut -c1-60
