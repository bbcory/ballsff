#!/usr/bin/env bash
# Both halves of the bench at once (two processes, one slot in the queue): arcade-bench.sh on|off [downs]
t=$(mktemp -d); bun scripts/gameday/arcade-bench.ts "$1" d "${2:-800}" > "$t/d" 2>&1 &
{ bun scripts/gameday/arcade-bench.ts "$1" o "${2:-800}"; bun scripts/gameday/arcade-bench.ts "$1" c "${2:-800}"; } > "$t/o" 2>&1; wait; cat "$t/o" "$t/d"; rm -f "$t/o" "$t/d"; rmdir "$t"
