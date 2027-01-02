#!/usr/bin/env bash
# Render one episode: social/templates/render.sh <template-id> [episode.json] [out.mp4]
# Needs: python3 (numpy, scipy, pillow), node 22+, Chrome (via the HyperFrames CLI), ffmpeg.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ID="$1"; SPEC="${2:-$HERE/$ID/example.json}"; OUT="${3:-$PWD/$ID.mp4}"
WORK="$(mktemp -d)"; mkdir -p "$WORK/compositions" "$WORK/assets"
python3 "$HERE/$ID/build.py" "$WORK" "$SPEC"
BB_SPEC="$SPEC" python3 "$HERE/$ID/audio.py" "$WORK/cues.json" "$WORK/assets/mix.wav"
python3 "$HERE/lib/placeholders.py" "$WORK"
python3 "$HERE/lib/layoutcheck.py" "$WORK"
npx --yes hyperframes@0.10.45 render "$WORK" --output "$OUT" --quality delivery --fps 30
python3 "$HERE/lib/mux.py" "$OUT" "$WORK/assets/mix.wav"
python3 "$HERE/lib/outro.py" "$OUT" --template "$ID" --episode "$SPEC" --approved   # the coin and one line about the app: only for the templates in lib/outro/words.json "approved" (Cory's yes, one by one)
python3 "$HERE/lib/videocheck.py" "$OUT"   # a glitchy video never leaves this machine
echo "rendered $OUT"
