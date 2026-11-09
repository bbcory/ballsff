#!/usr/bin/env bash
# Downloads the open data the Games packs are built from (run outside the app).
#   NFL: nflverse (players, schedules, weekly player stats 1999 on)
#   NBA / WNBA: SportsDataverse ESPN player box scores (NBA 2002 on)
#   NHL: SportsDataverse NHL skater/goalie box scores, schedules, game rosters (2009-10 on)
#   College football / men's and women's college hoops: SportsDataverse ESPN box scores
#   MLB: Lahman Baseball Database 1871-2022 (CC BY-SA 3.0), SQLite build by jknecht
# Usage: scripts/games-data/fetch.sh <raw-dir> [first-season] [last-season]
set -u
RAW="${1:?raw dir}"; FIRST="${2:-1999}"; LAST="${3:-2025}"
mkdir -p "$RAW/nfl" "$RAW/nba" "$RAW/wnba" "$RAW/nhl" "$RAW/ncaaf" "$RAW/ncaam" "$RAW/ncaaw" "$RAW/mlb"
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
get "https://github.com/jknecht/baseball-archive-sqlite/releases/download/2022/lahman_1871-2022.sqlite" "$RAW/mlb/lahman.sqlite"
for y in $(seq 2003 2026); do
  get "$SD/espn_mens_college_basketball_player_boxscores/player_box_$y.csv" "$RAW/ncaam/box_$y.csv"
  get "$SD/espn_womens_college_basketball_player_boxscores/player_box_$y.csv" "$RAW/ncaaw/box_$y.csv"
  [ "$y" -ge 2004 ] && get "$SD/espn_cfb_player_box/player_box_$y.csv" "$RAW/ncaaf/box_$y.csv"
  [ "$y" -ge 2004 ] && get "$SD/espn_cfb_schedules/cfb_schedule_$y.csv" "$RAW/ncaaf/sched_$y.csv"
  if [ "$y" -ge 2010 ]; then
    get "$SD/nhl_skater_boxscores/skater_box_$y.csv" "$RAW/nhl/skater_$y.csv"
    get "$SD/nhl_goalie_boxscores/goalie_box_$y.csv" "$RAW/nhl/goalie_$y.csv"
    get "$SD/nhl_schedules/nhl_schedule_$y.csv" "$RAW/nhl/sched_$y.csv"
    get "$SD/nhl_rosters/rosters_$y.csv" "$RAW/nhl/rosters_$y.csv"
  fi
done
echo done
