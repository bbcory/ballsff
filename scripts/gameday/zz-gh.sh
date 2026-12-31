#!/usr/bin/env bash
sed -i 's/deviceScaleFactor: 2/deviceScaleFactor: 0.5/; s/"--headless=new"/"--headless=new", "--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"/' scripts/gameday/drive.ts
export BROWSER_EXE=$(command -v google-chrome) OUT=$PWD/zzout
(bash scripts/gameday/modes-server.sh > srv.log 2>&1 &)
for i in $(seq 1 60); do curl -s -m 5 -o /dev/null http://127.0.0.1:5261/privacy && break; sleep 2; done
curl -s -m 120 -o /dev/null http://127.0.0.1:5261/scripts/film/rec.tsx; sleep 20
timeout 1400 bun "$@" | cut -c1-420
for f in $(ls zzout/*.jpg 2>/dev/null | head -14); do echo "PIC $(basename $f) $(base64 -w0 $f)"; done
