#!/bin/bash
# One queued job: the five packs through the bar and hands.ts. bash heavy.sh bash scripts/athlete/hoops2/batch.sh
cd "$(dirname "$0")/../../.."
bash scripts/athlete/hoops2/all.sh
for p in defense offball passes cheer pregame reads; do bun scripts/athlete/hoops2/hands.ts nba-$p | grep -E "LOOK|to look|out +([2-9][0-9]|100)%|face +([1-9][0-9]|100)%"; done
for p in nba-reads nba-dribble nba-handle nba-layups nfl-runs nfl-stances nfl-quarterback nfl-kicks; do bun scripts/athlete/bar.ts $p; done
echo "== tests"; node_modules/.bin/vitest.exe run --maxWorkers=2 src/components/rebuild/nba/gameday src/components/rebuild/athlete src/components/rebuild/gameday/football-moves3.test.ts src/components/rebuild/gameday/quarterback.test.ts src/components/rebuild/gameday/football-moves.test.ts 2>&1 | grep -E "×|FAIL|Tests|Test Files|Error:"
echo "== types"; bun x --package @typescript/native-preview tsgo --noEmit --incremental --tsBuildInfoFile C:/Users/User/AppData/Local/Temp/claude/s/932015672882/scratchpad/ts.info -p tsconfig.json 2>&1 | grep -E "error" | head -20; echo "== done"
