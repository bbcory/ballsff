#!/bin/sh
# sh scripts/athlete/football/two.sh routes [catches ...]: draws, measures, says what fails
exec "/c/Program Files/Blender Foundation/Blender 5.3/5.3/python/bin/python.exe" "$(dirname "$0")/two_make.py" "$@"
