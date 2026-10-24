# PFF data: NFL Player Trends, projections and college football

## Short answer on college
Likely yes. PFF charts every FBS game, so college players could get routes, snaps by alignment, pressures and grades. But some PFF keys include NFL only, so the first step is to check what your key actually unlocks. I won't promise college coverage until that check passes.

## Step 1: Save the key and see what it unlocks
- You enter the key in a secure form. It stays hidden and never appears in the app's code.
- I run a test call to see which leagues (NFL, college), seasons, stats and limits your key covers.
- I report back in plain terms: what we get, how often it updates, and any usage limits. If the key turns out to be for reading the website only, not for app access, I'll tell you before building anything.

## Step 2: NFL (if covered)
- **Player Trends:** routes run, route participation %, yards per route run, targets per route, slot/wide/inline snaps, pass-block vs route snaps for TEs, pressure rates for QBs. These get the same charts, leaderboards, L3/L5/L10/Season filters and "What changed" rows as the current Advanced stats.
- **Projections:** route participation and targets per route become workload signals. They also feed the existing injury hand-off logic, so when a starter goes down we can see who actually took his routes. Like every other factor, each one is checked against past results and switched off on its own if it makes projections worse.
- **Weekly sync:** Tuesday morning after PFF finishes grading, plus a Wednesday pass for corrections.

## Step 3: College football (only if the key covers it)
- College Player Trends for FBS players: routes, snaps, targets per route, rushing after contact, QB pressure stats.
- Better college projections and waiver/start-sit context using those workload stats.
- Players matched by ESPN ID through PFF's player links. When a player can't be matched, I skip him instead of guessing.

## Rules kept
- Real PFF numbers only. Missing weeks stay blank.
- PFF's own grades stay behind sign-in and aren't shown in public share graphics, to stay within their terms.

## Technical details
- Secret `PFF_API_KEY` via add_secret. Probe script runs server-side only.
- New `src/lib/pff.server.ts` (fetch + ID crosswalk). Store weekly rows in new tables `pff_weekly` (sport-scoped: nfl / ncaaf, unique player+season+week) with RLS: signed-in read, server-only write.
- Scheduled hook `/api/public/hooks/refresh-pff` using `requireJobToken` + `runJob`, with a lease and per-call batch limits.
- Merge into `lab-usage-extra.server.ts` / `trends-board.ts` keys; projection inputs go into `projection-layers.ts` behind `checkFactors`.
- Tests: route participation = routes / team dropbacks; missing week returns null; unmatched player is skipped.
