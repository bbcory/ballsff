#!/bin/sh
# Makes one file's moves in four parts side by side: sh scripts/athlete/football/run.sh tackle
cd "$(dirname "$0")" || exit 1
for i in 0 1 2 3; do "/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python "$1.py" -- $i/4 2>&1 | grep -v "^Blender\|^$" & done
wait
