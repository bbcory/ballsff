#!/usr/bin/env bash
# Downloads the open data the Rebuild starting-league pack is built from (run outside the app).
#   nflverse (CC BY 4.0): rosters, players, combine, schedules, weekly player stats and snap counts
#   for this season and the two before it.
# Usage: scripts/rebuild-data/fetch.sh <raw-dir> [season]
#   then: bun scripts/rebuild-data/build.ts <raw-dir> public/rebuild-data/nfl.v6.json
set -u
RAW="${1:?raw dir}"; S="${2:-2026}"
mkdir -p "$RAW"
NV=https://github.com/nflverse/nflverse-data/releases/download
get() { curl -sSL --fail --retry 4 --max-time 300 -o "$RAW/$2" "$NV/$1" && echo "ok   $2" || echo "FAIL $1"; }
get "rosters/roster_$S.csv" "roster_$S.csv"
get "players/players.csv" "players.csv"
get "combine/combine.csv" "combine.csv"
get "schedules/games.csv" "games.csv"
get "teams/teams_colors_logos.csv" "teams_colors_logos.csv"
for y in $((S - 2)) $((S - 1)) "$S"; do
  get "stats_player/stats_player_week_$y.csv" "stats_player_week_$y.csv"
  get "snap_counts/snap_counts_$y.csv" "snap_counts_$y.csv"
done
# Real career totals: regular-season stats for every season since 2004.
for y in $(seq 2004 $((S - 1))); do get "stats_player/stats_player_reg_$y.csv" "stats_player_reg_$y.csv"; done
echo done
