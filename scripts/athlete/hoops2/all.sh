#!/bin/bash
# The five packs through the whole bar, one after another (each rewrites packs/not-yet.ts). Run it through the team's heavy.sh.
cd "$(dirname "$0")/../../.."
for p in defense offball passes cheer pregame; do bun scripts/athlete/bar.ts nba-$p | grep -E "FAIL|of .* pass"; done
