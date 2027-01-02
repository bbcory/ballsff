#!/usr/bin/env bash
# A drawn-series story rendered on a GitHub machine: film with sound, strip, empty voice track and line times, as base64.
#   bash scripts/videos/series-job.sh <series> <story> <name> [stills]
set -e
D=social/series/$1; N="$3"
sudo apt-get update -qq >/dev/null && sudo apt-get install -y -qq ffmpeg fonts-dejavu-core >/dev/null
pip install --quiet --break-system-packages numpy 2>/dev/null || pip install --quiet numpy
export PATH="$(ls -d /opt/hostedtoolcache/node/22.*/x64/bin | tail -1):$PATH"; node -v
cat $D/kit.js $D/engine.js > /tmp/all.js && node --check /tmp/all.js
B=/tmp/s; mkdir -p $B; python3 $D/build.py $B $D/stories/$2.json
# every frame's drawing code run once before the machine's browser is asked to: a mistake shows here with its line
node -e 'require("/tmp/all.js"); const c=require("/tmp/s/cues.json"); const h=require("fs").readFileSync("/tmp/s/index.html","utf8"); const S=JSON.parse(h.match(/const S = (.*);\n/)[1]); for(let t=0;t<c.total;t+=0.05){const f=ENGINE.frame(S,t); if(/NaN|undefined/.test(f)) {console.log("bad frame at",t, f.match(/.{80}(NaN|undefined).{40}/)[0]); process.exit(1)}} console.log("frames ok")'
if [ "$4" = stills ]; then
  npx --yes hyperframes@0.10.45 render $B --output /tmp/v0.mp4 --quality standard --fps 24
  n=$(python3 -c "import json;print(int(json.load(open('/tmp/s/cues.json'))['total']))")
  ffmpeg -v error -y -i /tmp/v0.mp4 -vf "select='eq(mod(n\,24)\,14)',scale=360:-1,tile=4x$(( (n+3)/4 )):padding=8:color=white" -frames:v 1 -q:v 3 /tmp/$N.jpg
  echo "FILE $N.jpg $(base64 -w0 /tmp/$N.jpg)"
  for p in "14 snow" "38 smile"; do set -- $p; ffmpeg -v error -y -i /tmp/v0.mp4 -vf "select='eq(n\,$1)'" -frames:v 1 -q:v 3 /tmp/draft-pick-1-$2.jpg; echo "FILE draft-pick-1-$2.jpg $(base64 -w0 /tmp/draft-pick-1-$2.jpg)"; done
else
  python3 $D/audio.py $B/cues.json /tmp/mix.wav /tmp/$N-voice-empty.wav /tmp/$N-lines.srt
  npx --yes hyperframes@0.10.45 render $B --output /tmp/v.mp4 --quality delivery --fps 60
  ffmpeg -v error -y -i /tmp/v.mp4 -i /tmp/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart /tmp/$N.mp4
  ffprobe -v error -show_entries stream=width,height,r_frame_rate -show_entries format=duration -of csv=p=0 /tmp/$N.mp4
  ffmpeg -i /tmp/$N.mp4 -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume"
  d=$(python3 -c "import json,math;print(math.ceil(math.ceil(json.load(open('/tmp/s/cues.json'))['total']*2)/6))")
  ffmpeg -v error -y -i /tmp/$N.mp4 -vf "fps=2,scale=320:-1,tile=6x$d:padding=6:color=white" -frames:v 1 -q:v 3 /tmp/$N.jpg
  for f in $N.mp4 $N.jpg $N-voice-empty.wav $N-lines.srt; do echo "FILE $f $(base64 -w0 /tmp/$f)"; done
fi
