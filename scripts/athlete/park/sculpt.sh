#!/bin/bash
# Sculpts the clothes: bash ../../heavy.sh bash scripts/athlete/park/sculpt.sh
echo "park-menu $(git rev-parse --short HEAD) sculpt"
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python-exit-code 1 --python scripts/athlete/arcade/street.py < /dev/null 2>&1 | grep -vE "^(Read|Warn|Blender|$)" | tail -40
[ -f src/components/park/clothes/street-data.ts ]
