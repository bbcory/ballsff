#!/usr/bin/env bash
# Build, check and render one episode.
#   social/templates/render.sh <template-id> [episode.json] [out.mp4]
#   CHECK_ONLY=1 social/templates/render.sh <template-id> [episode.json]   (build + quality gate, no video)
# Exit code is non-zero if the episode data is invalid or the quality gate fails; nothing is rendered then.
# Needs: python3 (numpy, scipy), node 22+, ffmpeg; the HyperFrames CLI brings its own headless Chrome.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ID="$1"; SPEC="${2:-$HERE/$ID/example.json}"; OUT="${3:-$PWD/$ID.mp4}"
HF="npx --yes hyperframes@0.10.45"
WORK="$(mktemp -d)"
python3 "$HERE/$ID/build.py" "$WORK" "$SPEC"
python3 "$HERE/$ID/audio.py" "$WORK/cues.json" "$WORK/assets/mix.wav"
(cd "$WORK" && $HF check --json --safe-zone tiktok > /dev/null 2>&1 || true)
python3 "$HERE/lib/gate.py" "$WORK"
if [ "${CHECK_ONLY:-0}" = "1" ]; then echo "checked $ID"; exit 0; fi
$HF render "$WORK" --output "$OUT" --quality delivery --fps 30
echo "rendered $OUT"
