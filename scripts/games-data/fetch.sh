#!/usr/bin/env bash
# Downloads the open data the Games packs are built from (run outside the app).
#   NFL: nflverse (players, schedules, weekly player stats 1999 on)
#   NBA / WNBA: SportsDataverse ESPN player box scores (NBA 2002 on)
#   NHL: SportsDataverse NHL skater/goalie box scores, schedules, game rosters (2009-10 on)
#   College football / men's and women's college hoops: SportsDataverse ESPN box scores
#   MLB: Lahman Baseball Database 1871-2022 (CC BY-SA 3.0), SQLite build by jknecht;
#        2022 on from ESPN game logs (WalrusQuant/sportsleader-data Parquet; 2022 links players to Lahman)
# The newest season of each sport may still be in progress; the build marks it live.
# Usage: scripts/games-data/fetch.sh <raw-dir> [first-season] [last-season]
set -u
RAW="${1:?raw dir}"; FIRST="${2:-1999}"; LAST="${3:-2027}"
MLB_LAST="${MLB_LAST:-2026}"
# College hoops: a new season is only worth adding once teams have ~3+ games.
COLLEGE_HOOPS_LAST="${COLLEGE_HOOPS_LAST:-2026}"
# NFL season numbers are the starting year (2026 = the 2026-27 season); NBA/NHL/college hoops use the ending year.
NFL_LAST="${NFL_LAST:-2026}"
mkdir -p "$RAW/nfl" "$RAW/nba" "$RAW/wnba" "$RAW/nhl" "$RAW/ncaaf" "$RAW/ncaam" "$RAW/ncaaw" "$RAW/mlb"
get() { # url file
  [ -s "$2" ] && return 0
  case "$2" in *.csv) [ -s "${2%.csv}.slim.csv" ] && return 0;; esac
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
get "$NV/teams/teams_colors_logos.csv" "$RAW/nfl/teams.csv"
for y in $(seq "$FIRST" "$LAST"); do
  [ "$y" -le "$NFL_LAST" ] && get "$NV/stats_player/stats_player_week_$y.csv" "$RAW/nfl/week_$y.csv"
  [ "$y" -ge 2002 ] && get "$SD/espn_nba_player_boxscores/player_box_$y.csv" "$RAW/nba/box_$y.csv"
  [ "$y" -ge 2003 ] && get "$SD/espn_wnba_player_boxscores/player_box_$y.csv" "$RAW/wnba/box_$y.csv"
done
get "https://github.com/jknecht/baseball-archive-sqlite/releases/download/2022/lahman_1871-2022.sqlite" "$RAW/mlb/lahman.sqlite"
mkdir -p "$RAW/mlb/espn"
SL=https://github.com/WalrusQuant/sportsleader-data/releases/download
for y in $(seq 2022 "$MLB_LAST"); do
  for d in batting_game_logs pitching_game_logs games team_game_stats; do
    get "$SL/mlb_$d/$y.parquet" "$RAW/mlb/espn/mlb_${d}_$y.parquet"
  done
done
for y in $(seq 2003 "$LAST"); do
  if [ "$y" -le "$COLLEGE_HOOPS_LAST" ]; then
    get "$SD/espn_mens_college_basketball_player_boxscores/player_box_$y.csv" "$RAW/ncaam/box_$y.csv"
    get "$SD/espn_womens_college_basketball_player_boxscores/player_box_$y.csv" "$RAW/ncaaw/box_$y.csv"
  fi
  [ "$y" -ge 2004 ] && get "$SD/espn_cfb_player_box/player_box_$y.csv" "$RAW/ncaaf/box_$y.csv"
  [ "$y" -ge 2004 ] && get "$SD/espn_cfb_schedules/cfb_schedule_$y.csv" "$RAW/ncaaf/sched_$y.csv"
  if [ "$y" -ge 2010 ]; then
    get "$SD/nhl_skater_boxscores/skater_box_$y.csv" "$RAW/nhl/skater_$y.csv"
    get "$SD/nhl_goalie_boxscores/goalie_box_$y.csv" "$RAW/nhl/goalie_$y.csv"
    get "$SD/nhl_schedules/nhl_schedule_$y.csv" "$RAW/nhl/sched_$y.csv"
    get "$SD/nhl_rosters/rosters_$y.csv" "$RAW/nhl/rosters_$y.csv"
    get "$SD/nhl_game_rosters/game_rosters_$y.csv" "$RAW/nhl/game_rosters_$y.csv"
  fi
  # College football game rosters are ~200 MB a season: keep one slim row per player-team.
  if [ "$y" -ge 2004 ] && [ ! -s "$RAW/ncaaf/roster_$y.csv" ]; then
    mkdir -p "$RAW/tmp"
    get "$SD/espn_cfb_game_rosters/game_rosters_$y.csv" "$RAW/tmp/gr.csv" && python3 -I "$(dirname "$0")/slim_cfb_rosters.py" "$RAW/tmp/gr.csv" "$RAW/ncaaf/roster_$y.csv"
    rm -f "$RAW/tmp/gr.csv"
  fi
done
# College hoops box scores are ~80 MB a season: keep only the columns the build reads.
python3 -I "$(dirname "$0")/slim_college_hoops.py" "$RAW/ncaam"
python3 -I "$(dirname "$0")/slim_college_hoops.py" "$RAW/ncaaw"
echo done
