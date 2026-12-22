#!/usr/bin/env bash
# Rebuild NBA — download the open data the pack builder reads. Run from the repo root:
#   bash scripts/rebuild-data/nba-fetch.sh /tmp/nba-raw && bun scripts/rebuild-data/nba-build.ts /tmp/nba-raw
# Sources: ESPN box scores via the SportsDataverse data releases, ESPN's public team roster,
# schedule and player pages. Nothing here needs a key. The draft board and traded-pick lists
# (nba-prospects-2027.txt, nba-picks.txt) are kept in this folder and updated by hand from public pages.
set -euo pipefail
OUT="${1:-/tmp/nba-raw}"
mkdir -p "$OUT/rosters" "$OUT/sched"
REL="https://github.com/sportsdataverse/sportsdataverse-data/releases/download"
for y in 2024 2025 2026 2027; do
  curl -sSL -o "$OUT/box_$y.csv" "$REL/espn_nba_player_boxscores/player_box_$y.csv"
done
curl -sSL -o "$OUT/cbb_2027.csv" "$REL/espn_mens_college_basketball_player_boxscores/player_box_2027.csv"
for id in $(seq 1 30); do
  curl -sS -o "$OUT/rosters/$id.json" "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/$id/roster"
  curl -sS -o "$OUT/sched/$id.json" "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/$id/schedule?season=2027&seasontype=2"
done
# Player pages (age, draft, experience) for everyone on a roster plus recent players without a team:
# see nba-bios.py in this folder. It writes athletes.json (current players) and bios_hist.json (past players, for eras).
python3 "$(dirname "$0")/nba-bios.py" "$OUT"
