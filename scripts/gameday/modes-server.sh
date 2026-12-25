#!/usr/bin/env bash
# The app on http://127.0.0.1:5261 with no backend behind it: the live database's address is replaced before anything reads .env.
cd "$(dirname "$0")/../.."
export SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_URL=http://127.0.0.1:9 SUPABASE_PUBLISHABLE_KEY=none VITE_SUPABASE_PUBLISHABLE_KEY=none SUPABASE_PROJECT_ID=none VITE_SUPABASE_PROJECT_ID=none
export VITE_REBUILD_OPEN=1 VITE_CAREER_OPEN=1
exec nice -n 5 bun x vite dev --config scripts/gameday/vite.modes.config.ts
