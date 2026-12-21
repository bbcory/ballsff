#!/usr/bin/env bash
# Refresh the Rebuild league data in one go, and only keep it if every test passes.
#
#   bash scripts/rebuild-data/refresh.sh [season]
#
# 1. Downloads the open nflverse data (fetch.sh).
# 2. Refuses to build in the middle of a week: a save starts at the first week with an
#    unplayed game, so a build made between Thursday night and Monday night starts people
#    in a half-played week (and the Rebuild tests fail: the test team has already played).
#    Run it from Tuesday until that week's Thursday game.
# 3. Builds the next pack version, points the app and the tests at it, removes the old one.
# 4. Runs the Rebuild tests, the Jump In drawing test and the typecheck. If anything fails,
#    everything is put back exactly as it was. Tests are never edited to make a refresh pass.
#
# It does not commit, push or deploy: that stays a person's call.
set -euo pipefail
cd "$(dirname "$0")/../.."
SEASON="${1:-2026}"
RAW="$(mktemp -d /tmp/rbraw.XXXXXX)"

bash scripts/rebuild-data/fetch.sh "$RAW" "$SEASON" > "$RAW/fetch.log" 2>&1 || true
if grep -q '^FAIL' "$RAW/fetch.log"; then grep '^FAIL' "$RAW/fetch.log"; echo "A download failed; nothing changed."; exit 1; fi

# The week a new save would start in, and whether any of its games are already played.
python3 - "$RAW/games.csv" "$SEASON" <<'PY'
import csv, sys
path, season = sys.argv[1], sys.argv[2]
games = [r for r in csv.DictReader(open(path)) if r["season"] == season and r["game_type"] == "REG"]
played = lambda r: r["home_score"] not in ("", "NA")
open_weeks = sorted({int(r["week"]) for r in games if not played(r)})
if not open_weeks:
    print("The regular season is over: build for the offseason by hand."); sys.exit(1)
w = open_weeks[0]
done = [r for r in games if int(r["week"]) == w and played(r)]
if done and __import__("os").environ.get("REBUILD_FORCE") == "1":
    print(f"Week {w} is half played, building anyway (REBUILD_FORCE=1).")
elif done:
    print(f"Week {w} is half played ({len(done)} games final). Run this between Tuesday and week {w + 1}'s Thursday game, or after week {w} ends.")
    sys.exit(1)
else:
    print(f"New saves will start in week {w}: no game of it has been played yet.")
PY

OLD="$(grep -oP 'REBUILD_PACK_VERSION = \K\d+' src/lib/rebuild/pack.ts)"
NEW=$((OLD + 1))
REFS=(src/lib/rebuild/play/online.test.ts scripts/rebuild-data/fetch.sh scripts/rebuild-data/build.ts)

restore() {
  echo "Putting everything back to v$OLD."
  rm -f "public/rebuild-data/nfl.v$NEW.json"
  # Unstage the removal first, or git can't check the old file out again.
  git reset -q -- "public/rebuild-data/nfl.v$OLD.json" 2>/dev/null || true
  git checkout -- src/lib/rebuild/pack.ts "${REFS[@]}" "public/rebuild-data/nfl.v$OLD.json"
}

sed -i "s/REBUILD_PACK_VERSION = $OLD;/REBUILD_PACK_VERSION = $NEW;/" src/lib/rebuild/pack.ts
if ! bun scripts/rebuild-data/build.ts "$RAW" "public/rebuild-data/nfl.v$NEW.json" | grep -E "^wrote|^QB "; then restore; exit 1; fi
sed -i "s/nfl\.v$OLD\.json/nfl.v$NEW.json/g" "${REFS[@]}"
git rm -q "public/rebuild-data/nfl.v$OLD.json"

echo "Testing v$NEW..."
if ! bunx vitest run src/lib/rebuild tests/jumpin-effects.test.ts > /tmp/rebuild-refresh-tests.log 2>&1; then
  grep -E "FAIL|AssertionError|TypeError|Tests " /tmp/rebuild-refresh-tests.log | head -30
  restore
  echo "Tests failed on the new data (full log: /tmp/rebuild-refresh-tests.log). Nothing changed."
  exit 1
fi
if ! bun run typecheck > /tmp/rebuild-refresh-tsc.log 2>&1; then
  tail -20 /tmp/rebuild-refresh-tsc.log
  restore
  echo "Typecheck failed. Nothing changed."
  exit 1
fi
grep -E "Tests " /tmp/rebuild-refresh-tests.log
echo "Ready: v$NEW built and every Rebuild test passes. Review, commit and push when you're happy."
