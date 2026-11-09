#!/usr/bin/env bash
# Downloads the open data the Games packs are built from (run outside the app).
#   NFL: nflverse (players, schedules, weekly player stats 1999 on)
#   NBA / WNBA: SportsDataverse ESPN player box scores (NBA 2002 on)
# Usage: scripts/games-data/fetch.sh <raw-dir> [first-season] [last-season]
set -u
RAW="${1:?raw dir}"; FIRST="${2:-1999}"; LAST="${3:-2025}"
mkdir -p "$RAW/nfl" "$RAW/nba" "$RAW/wnba"
get() { # url file
  [ -s "$2" ] && return 0
  for i in 1 2 3 4 5 6; do
    code=$(curl -sSL -o "$2.part" -w "%{http_code}" --max-time 300 "$1")
    if [ "$code" = "200" ] && [ -s "$2.part" ]; then mv "$2.part" "$2"; echo "ok   $2"; return 0; fi
    rm -f "$2.part"; [ "$code" = "404" ] && { echo "none $1"; return 1; }
    sleep $((i * 4))
  done
  echo "FAIL $1"; return 1
}
NV=https://github.com/nflverse/nflverse-data/releases/download
SD=https://github.com/sportsdataverse/sportsdataverse-data/releases/download
get "$NV/players/players.csv" "$RAW/nfl/players.csv"
get "$NV/schedules/games.csv" "$RAW/nfl/games.csv"
for y in $(seq "$FIRST" "$LAST"); do
  get "$NV/stats_player/stats_player_week_$y.csv" "$RAW/nfl/week_$y.csv"
  [ "$y" -ge 2002 ] && get "$SD/espn_nba_player_boxscores/player_box_$y.csv" "$RAW/nba/box_$y.csv"
  [ "$y" -ge 2003 ] && get "$SD/espn_wnba_player_boxscores/player_box_$y.csv" "$RAW/wnba/box_$y.csv"
done
echo done
