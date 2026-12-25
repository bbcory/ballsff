#!/bin/sh
# ./shot.sh name : a picture of the clay in BB Players/source/shots
"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --python look.py -- "$(cygpath -m "$PWD/../../../../source/shots/$1.png")" 2>&1 | grep -E "Error|line |done"
