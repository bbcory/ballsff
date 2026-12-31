#!/usr/bin/env bash
# Saves made by an older version, opened in a newer one.
#   bash scripts/saves/run.sh <old commit> <new commit> [part ...]
# Parts: career-nfl career-nba nfl nba mlb nhl (all six if none is named). half-nfl half-nba half-franchise half-nflf half-park (half.ts): a game half
# played by the old code finishes in the new one with the same plays and score. Each commit's code is unpacked into .saves-work/ (git ignores it), the
# saves are made by the OLD code and opened by the NEW one, both with this checkout's scripts and node_modules. Made-up players only; nothing is sent
# anywhere and no database is touched. One "ROW" line a save: loads | nothing lost | one step further | resume. Ends 1 if anything failed.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2
[ $# -ge 2 ] || { echo "use: run.sh <old commit> <new commit> [part ...]"; exit 2; }
old=$1 new=$2
shift 2
[ $# -gt 0 ] || set -- career-nfl career-nba nfl nba mlb nhl
work=.saves-work
mkdir -p "$work" && echo '*' > "$work/.gitignore"
rm -rf "$work/old" "$work/new" "$work/phones" && mkdir -p "$work/phones"
for side in old new; do
  id=${!side}
  git cat-file -e "$id^{commit}" 2>/dev/null || git fetch --quiet --depth=1 origin "$id" || { echo "no commit $id here or on origin"; exit 2; }
  mkdir -p "$work/$side/scripts/saves"
  git archive "$id" src public/rebuild-data tsconfig.json package.json | tar -x -C "$work/$side" || exit 2
  cp scripts/saves/*.ts "$work/$side/scripts/saves/"
done
echo "saves made by $old, opened by $new"
status=0
for part in "$@"; do
  case $part in
    career-nfl) run="career.ts" sport=nfl ;;
    career-nba) run="career.ts" sport=nba ;;
    nfl | nba | mlb | nhl) run="franchise.ts" sport=$part ;;
    half-nfl | half-nba | half-franchise | half-nflf | half-park) run="half.ts" sport=${part#half-} ;;
    *) echo "no part $part"; exit 2 ;;
  esac
  echo "== $part"
  (cd "$work/old" && bun "scripts/saves/$run" make "$sport" ../phones) 2>&1 | tail -12
  [ "${PIPESTATUS[0]}" = 0 ] || { echo "FAIL the old code could not make every $part save"; status=1; }
  (cd "$work/new" && bun "scripts/saves/$run" open "$sport" ../phones) 2>&1 | tail -30
  [ "${PIPESTATUS[0]}" = 0 ] || status=1
done
exit $status
