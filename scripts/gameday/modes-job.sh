#!/usr/bin/env bash
# One queued job: starts the app, runs each check given (one after another), then stops everything it started.
#   bash "<BB Players>/heavy.sh" bash scripts/gameday/modes-job.sh "franchise 1 nba full" ["career 1 nfl" ...]
# LIMIT = the most seconds one check may take (default 240). Answers go to $LOGS/<check>.log, pictures beside them.
cd "$(dirname "$0")/../.."
LOGS="${LOGS:-$TEMP/bb-modes}"; mkdir -p "$LOGS"
down() {
  powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.ProcessId -ne \$PID -and \$_.Name -match '^(chrome|bun)\.exe\$' -and \$_.CommandLine -match 'bb-modes-chrome-|gameday[/\\\\](modes|onemove|open-live|park-live|park-football|first-football|first-minutes)\.ts|vite\.modes\.config\.ts' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" >/dev/null 2>&1
}
trap down EXIT; trap 'exit 130' INT TERM
bash scripts/gameday/modes-server.sh > "$LOGS/server.log" 2>&1 &
for i in $(seq 1 60); do curl -s -m 20 -o /dev/null http://127.0.0.1:5261/privacy && break; sleep 1; done
for a in "$@"; do
  n=$(echo "$a" | tr ' =' '--')
  f=modes; case "$a" in "onemove "*) f=onemove; a="${a#onemove }";; "open "*) f=open-live;; "park "*) f=park-live;; "lot "*) f=park-football;; "minutes "*|"old "*|"gear "*) f=first-minutes;; "first "*|"days "*|"guys "*|"cards "*) f=first-football;; esac
  OUT="$LOGS/$n" timeout "${LIMIT:-240}" bun scripts/gameday/$f.ts $a > "$LOGS/$n.log" 2>&1; r=$?
  echo "$n exit $r"
done
