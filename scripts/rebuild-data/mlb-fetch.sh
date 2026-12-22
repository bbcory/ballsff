#!/usr/bin/env bash
# Rebuild MLB — download the public data the pack builder reads. Run from the repo root (outside the app):
#   bash scripts/rebuild-data/mlb-fetch.sh /tmp/mlb-raw && bun scripts/rebuild-data/mlb-build.ts /tmp/mlb-raw
# Sources (no key needed, everything carries MLB's own player IDs):
#   statsapi.mlb.com        teams, 40-man rosters, minor leaguers, stats 2024-26 (majors + four minor levels),
#                           schedules, standings, the playoff bracket, drafts, coaches
#   baseballsavant.mlb.com  sprint speed, outs above average, expected stats, pitch speeds, catcher pop time
#   fangraphs.com           RosterResource rosters (options left, service time) and payroll pages (contracts by year)
#   site.api.espn.com       team colors
# Nothing here runs inside the app or on a timer.
set -u
OUT="${1:-/tmp/mlb-raw}"; S="${2:-2026}"; NEXT=$((S + 1))
mkdir -p "$OUT/roster40" "$OUT/coaches" "$OUT/rr" "$OUT/payroll"
API=https://statsapi.mlb.com/api/v1
SAV=https://baseballsavant.mlb.com/leaderboard
get() { # url file
  [ -s "$OUT/$2" ] && return 0
  for i in 1 2 3 4; do
    code=$(curl -sSL -o "$OUT/$2.part" -w "%{http_code}" --max-time 180 "$1")
    if [ "$code" = "200" ] && [ -s "$OUT/$2.part" ]; then mv "$OUT/$2.part" "$OUT/$2"; echo "ok   $2"; return 0; fi
    rm -f "$OUT/$2.part"; sleep $((i * 3))
  done
  echo "FAIL $2 ($1)"; return 1
}
get "$API/teams?sportId=1&season=$NEXT" teams.json
get "$API/teams?sportIds=11,12,13,14,16&season=$S" minor-teams.json
get "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams" espn-teams.json
get "$API/standings?leagueId=103,104&season=$S&standingsTypes=regularSeason" standings.json
get "$API/schedule/postseason/series?season=$S&sportId=1" postseason.json
SLIM="fields=dates,date,games,gamePk,gameType,officialDate,doubleHeader,gameNumber,dayNight,status,codedGameState,teams,away,home,team,id,score,venue,seriesGameNumber,gamesInSeries"
get "$API/schedule?sportId=1&season=$NEXT&gameType=R&$SLIM" "schedule_$NEXT.json"
for y in $((S - 2)) $((S - 1)) "$S"; do
  get "$API/schedule?sportId=1&season=$y&gameType=R&$SLIM" "schedule_$y.json"
  for sp in 1 11 12 13 14; do
    for g in hitting pitching; do
      get "$API/stats?stats=season&group=$g&season=$y&sportId=$sp&playerPool=ALL&limit=6000&gameType=R" "${g}_${sp}_$y.json"
    done
  done
  get "$API/stats?stats=season&group=fielding&season=$y&sportId=1&playerPool=ALL&limit=6000&gameType=R" "fielding_1_$y.json"
  get "$SAV/sprint_speed?year=$y&position=&team=&min=5&csv=true" "sprint_$y.csv"
  get "$SAV/outs_above_average?type=Fielder&startYear=$y&endYear=$y&split=no&team=&range=year&min=5&pos=&roles=&viz=hide&csv=true" "oaa_$y.csv"
  get "$SAV/expected_statistics?type=batter&year=$y&position=&team=&min=25&csv=true" "xbat_$y.csv"
  get "$SAV/expected_statistics?type=pitcher&year=$y&position=&team=&min=25&csv=true" "xpit_$y.csv"
  get "$SAV/pitch-arsenals?year=$y&min=30&type=avg_speed&hand=&csv=true" "speed_$y.csv"
done
for sp in 11 12 13 14; do get "$API/stats?stats=season&group=fielding&season=$S&sportId=$sp&playerPool=ALL&limit=9000&gameType=R" "fielding_${sp}_$S.json"; done
get "$SAV/poptime?year=$S&team=&min2b=5&min3b=0&csv=true" "poptime_$S.csv"
get "$SAV/catcher-framing?year=$S&team=&min=q&type=catcher&sort=4,1&csv=true" "framing_$S.csv"
get "$SAV/arm-strength?type=player&year=$S&minThrows=50&pos=&team=&csv=true" "arm_$S.csv"
for sp in 1 11 12 13 14 16; do get "$API/sports/$sp/players?season=$S" "players_$sp.json"; done
for y in $(seq $((S - 5)) "$S"); do get "$API/draft/$y" "draft_$y.json"; done
get "$API/stats?stats=career&group=hitting&sportId=1&playerPool=ALL&limit=6000&gameType=R" career_hitting.json
get "$API/stats?stats=career&group=pitching&sportId=1&playerPool=ALL&limit=6000&gameType=R" career_pitching.json
ids=$(python3 -I -c "import json,sys;print(' '.join(str(t['id']) for t in json.load(open(sys.argv[1]))['teams']))" "$OUT/teams.json")
for id in $ids; do
  get "$API/teams/$id/roster?rosterType=40Man&hydrate=person" "roster40/$id.json"
  get "$API/teams/$id/coaches?season=$S" "coaches/$id.json"
done
# RosterResource: FanGraphs numbers its clubs 1-30; the rows carry MLB player IDs, so no club table is needed.
for n in $(seq 1 30); do get "https://www.fangraphs.com/api/depth-charts/roster?teamid=$n" "rr/$n.json"; sleep 1; done
for slug in angels orioles red-sox white-sox guardians tigers royals twins yankees athletics mariners rays rangers blue-jays diamondbacks braves cubs reds rockies marlins astros dodgers brewers nationals mets phillies pirates cardinals padres giants; do
  get "https://www.fangraphs.com/roster-resource/payroll/$slug" "payroll/$slug.html"; sleep 1
done
echo done
