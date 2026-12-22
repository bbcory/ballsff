#!/usr/bin/env bash
# Downloads the public data the Rebuild NHL starting-league pack is built from (run outside the app).
#   SportsDataverse (open): NHL skater and goalie box scores, three seasons
#   NHL public feed (api-web.nhle.com): standings, rosters, each club's schedule and results, player pages
#   CapWages (public pages, credited in the app): contracts, clauses, AHL players, reserve lists, picks owned, coaches
# Usage: scripts/rebuild-data/nhl-fetch.sh <raw-dir> [season-ending-year]
#   then: bun scripts/rebuild-data/nhl-build.ts <raw-dir> public/rebuild-data/nhl.v1.json
set -u
RAW="${1:?raw dir}"; S="${2:-2027}"
SID="$((S - 1))$S"
mkdir -p "$RAW/team" "$RAW/cw" "$RAW/player" "$RAW/search"
UA="Mozilla/5.0 (BB Sports data build)"
get() { # url file
  [ -s "$2" ] && return 0
  for i in 1 2 3 4; do
    code=$(curl -sSL -A "$UA" -o "$2.part" -w "%{http_code}" --max-time 300 "$1")
    if [ "$code" = "200" ] && [ -s "$2.part" ]; then mv "$2.part" "$2"; echo "ok   $2"; return 0; fi
    rm -f "$2.part"; [ "$code" = "404" ] && { echo "none $1"; return 1; }
    sleep $((i * 3))
  done
  echo "FAIL $1"; return 1
}
SD=https://github.com/sportsdataverse/sportsdataverse-data/releases/download
for y in $((S - 2)) $((S - 1)) "$S"; do
  get "$SD/nhl_skater_boxscores/skater_box_$y.csv" "$RAW/skater_$y.csv"
  get "$SD/nhl_goalie_boxscores/goalie_box_$y.csv" "$RAW/goalie_$y.csv"
  get "$SD/nhl_team_boxscores/team_box_$y.csv" "$RAW/teambox_$y.csv"
done
NHL=https://api-web.nhle.com/v1
get "$NHL/standings/now" "$RAW/standings.json"
for y in $((S - 1)) "$S"; do get "$NHL/draft/picks/$y/all" "$RAW/draft_$y.json" || true; done
jq -r '.standings[] | [.teamAbbrev.default, .teamName.default] | @tsv' "$RAW/standings.json" | while IFS=$'\t' read -r ab name; do
  get "$NHL/roster/$ab/$SID" "$RAW/team/roster_$ab.json"
  get "$NHL/club-schedule-season/$ab/$SID" "$RAW/team/sched_$ab.json"
  get "$NHL/prospects/$ab" "$RAW/team/prospects_$ab.json"
  slug=$(printf '%s' "$name" | sed -e "s/é/e/g" -e "s/É/E/g" | tr '[:upper:]' '[:lower:]' | sed -e 's/\.//g' -e 's/[^a-z0-9]\+/_/g' -e 's/^_//' -e 's/_$//')
  if get "https://capwages.com/teams/$slug" "$RAW/cw/$ab.html"; then
    python3 -I -c 'import json,re,sys; h=open(sys.argv[1],encoding="utf8").read(); m=re.search(r"<script id=\"__NEXT_DATA__\"[^>]*>(.*?)</script>",h,re.S); json.dump(json.loads(m.group(1))["props"]["pageProps"],open(sys.argv[2],"w"))' "$RAW/cw/$ab.html" "$RAW/cw/$ab.json"
  fi
done
# Player pages: the league id of every player under contract or on a reserve list (see nhl-ids.py).
python3 -I "$(dirname "$0")/nhl-ids.py" "$RAW" "$SID"
# Team totals for every game played so far this season (power-play chances are only in these).
mkdir -p "$RAW/rail"
jq -r '.games[] | select(.gameType == 2 and (.gameState == "OFF" or .gameState == "FINAL")) | .id' "$RAW"/team/sched_*.json | sort -u > "$RAW/rail/ids.txt"
rail() { f="$RAW/rail/$1.json"; [ -s "$f" ] && return 0; curl -sSL -A "$UA" -o "$f.part" --max-time 60 "$NHL/gamecenter/$1/right-rail" && mv "$f.part" "$f"; }
export -f rail; export RAW UA NHL
xargs -P 8 -I{} bash -c "rail {}" < "$RAW/rail/ids.txt"
# Skating speed, shot speed and zone time for rostered skaters (the league's tracking summary), this season and last.
mkdir -p "$RAW/edge"
PREV="$((S - 2))$((S - 1))"
jq -r '(.forwards + .defensemen)[] | .id' "$RAW"/team/roster_*.json | sort -u > "$RAW/edge/ids.txt"
edge() { # id season
  f="$RAW/edge/$1_$2.json"; [ -s "$f" ] && return 0
  code=$(curl -sSL -A "$UA" -o "$f.part" -w "%{http_code}" --max-time 60 "$NHL/edge/skater-detail/$1/$2/2")
  if [ "$code" = "200" ]; then mv "$f.part" "$f"; else rm -f "$f.part"; echo "{}" > "$f"; fi
}
export -f edge; export RAW UA NHL
xargs -P 8 -I{} bash -c "edge {} $SID; edge {} $PREV" < "$RAW/edge/ids.txt"
echo done
