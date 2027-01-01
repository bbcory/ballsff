#!/usr/bin/env bash
# One template rendered on a GitHub machine: the film, its check and a strip at 2 pictures a second, printed as base64 (the run's
# only output is text).   bash scripts/videos/render-job.sh <template-id>
set -e
sudo apt-get update -qq >/dev/null && sudo apt-get install -y -qq ffmpeg fonts-dejavu-core >/dev/null
pip install --quiet --break-system-packages numpy scipy pillow 2>/dev/null || pip install --quiet numpy scipy pillow
export PATH="$(ls -d /opt/hostedtoolcache/node/22.*/x64/bin | tail -1):$PATH"; node -v
B=/tmp/l; mkdir -p $B/compositions $B/assets; python3 social/templates/$1/build.py $B social/templates/$1/example.json >/dev/null; npx --yes hyperframes@0.10.45 lint $B 2>&1 | grep -A3 -i "error\|✗" | head -20 || true
# Samples only, on this throwaway machine: the ending at 1.2 s instead of 1.8 (asked of the outro's owner as a real option).
sed -i 's/^LONG = 1.8/LONG = 1.2/' social/templates/lib/outro.py
bash social/templates/render.sh "$1" "" "/tmp/$1.mp4"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "/tmp/$1.mp4"); n=$(python3 -c "import math;print(math.ceil(math.ceil($d*2)/6))")
ffmpeg -v error -y -i "/tmp/$1.mp4" -vf "fps=2,scale=320:-1,tile=6x$n:padding=6:color=white" -frames:v 1 -q:v 3 "/tmp/$1.jpg"
echo "LENGTH $1 $d"
for f in mp4 jpg; do echo "FILE $1.$f $(base64 -w0 "/tmp/$1.$f")"; done
