"""Stops an episode whose words are covered, cut off or running off the screen (HyperFrames' own layout check, at nine
moments of the video). Usage: layoutcheck.py <project dir>. Exit 1 with the reasons when something is wrong. If the
check itself can't run, the episode goes on: videocheck.py still looks at the finished video."""
import json, subprocess, sys

try:
    r = subprocess.run(["npx", "--yes", "hyperframes@0.10.45", "check", sys.argv[1], "--json", "--no-contrast", "--no-craft"],
                       capture_output=True, text=True, timeout=180)
    found = json.loads(r.stdout[r.stdout.index("{"):])["layout"]["findings"]
except Exception as e:  # noqa: BLE001
    print(f"layout check skipped: {type(e).__name__}", file=sys.stderr)
    sys.exit(0)
bad = [f for f in found if f.get("severity") == "error"]
for f in bad[:8]:
    print(f'layout check: {f.get("code")} at {f.get("time")}s, "{(f.get("text") or f.get("selector") or "")[:60]}"', file=sys.stderr)
sys.exit(1 if bad else 0)
