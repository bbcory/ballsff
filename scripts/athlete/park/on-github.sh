#!/usr/bin/env bash
# The same pictures where there is no graphics card and no person at the machine: on-github.sh <what shoot.ts takes...> . Each picture comes back as text on a line of its own ("IMG name base64").
mkdir -p ../../source/shots/park-menu; rm -f ../../source/shots/park-menu/*
CHROME="$(command -v google-chrome || command -v chromium)" STOP=${STOP:-1500000} timeout 1700 bun scripts/athlete/park/shoot.ts "$@" 2>&1 | grep -v DevTools | cut -c1-220
for f in ../../source/shots/park-menu/*.png; do echo "IMG $(basename "$f" .png) $(base64 -w0 "$f")"; done
