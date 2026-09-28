# Scores upgrade: audit first, then plan

## Scope (from your answers)
All sports get the same attention: NFL, college football, NBA, college hoops, MLB, NHL, soccer. Goals: faster live updates, more detail on each game, a cleaner look, and better data sources. On the live game screen: a game preview before start, richer live visuals, and player stat leaders updating live.

## Step 1 — Audit (no changes to the app)
For each sport I will check:
- **Data sources:** what we use now (mostly ESPN) compared with official or faster free sources. Examples: NBA's own stats feed, MLB's official Stats API (pitch-by-pitch, free), NHL's official API (shot locations, free), league feeds for college, and free soccer data. For each I'll note speed, depth, reliability, and whether it's actually free and allowed.
- **Update speed:** how many seconds it takes for a real play to show up in the app, measured on live games where there are any.
- **Scores screen:** what each game card shows, clutter, empty space, and how it looks on your phone size.
- **Live game screen:** what the preview, live, and final states show, and what's missing: injuries, probable starters, weather, head-to-head, leaders, charts.
- **Bugs and gaps:** broken or empty sections, stale data, slow loads.

## Step 2 — Findings report
You get a short report for each sport, sorted into:
- **Quick wins:** small and high impact.
- **Source upgrades:** switching to or adding a better feed.
- **New features:** preview, visuals, leaders.
Each item gets an effort size (small, medium, or large), so you can choose what to build.

## Step 3 — Build plan
Once you pick, I write a focused build plan from your choices.

## Rules that still apply
- The look and detail stay BB Sports, and every sport keeps the same screens.
- Soccer data stays separate for each competition.
- No odds, picks, or betting content.
- The live updates stay as one quick pass each time, with slow work kept in separate jobs.

## Technical details
- The audit is read-only: reading code, test calls to candidate feeds (MLB statsapi, NHL api-web, NBA cdn liveData, and others), timing checks against the stored game data and the refresh jobs, and Playwright screenshots at 402×725.
- The findings report is delivered in chat. It doesn't change any code, tables, or scheduled jobs.
