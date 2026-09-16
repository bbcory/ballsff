# BB Sports polish pass: livelier screens, smarter live pages, UFC path, and trade aging

## What this pass will improve

Make the app feel less bare without changing the core fantasy rules or taking away the fast mobile layout. This pass will focus on better wording, richer first screens, more useful quiet live-score pages, clearer trade history, and a realistic UFC path.

## Current state confirmed

- The live game preview currently labels every scheduled start as "Kickoff", even for NBA, MLB, NHL, and other sports.
- The live sports list currently covers NFL, CFB, NBA, MLB, and NHL; UFC is not part of the app’s sport config yet.
- The live game page already has pregame cards for venue, line, TV, start time, probable starters, form, players to watch, season series, and headlines, but quiet days can still feel empty.
- The Home screen currently shows recent trade alert cards near the top with no 24-hour promotion window.
- The Trades screen already has active and completed trade sections, so it is a good place to add a fuller recent trade archive.
- Login currently sends signed-in users straight into the app instead of asking whether to enter Live Scores or Fantasy.

## 1. Sport-specific start wording

Replace generic "Kickoff" copy with sport-aware labels everywhere users see a scheduled start.

Planned labels:

- NFL: Kickoff
- CFB: Kickoff
- NBA: Tip-off
- MLB: First pitch
- NHL: Puck drop
- UFC: Fight time or Card starts, depending on whether the row is an event or a bout

Technical notes:

- Add a shared helper in the sports config so score cards, game previews, alerts, and future UFC screens use the same wording.
- Keep internal database field names like `kickoff` unchanged unless they are only developer-facing, because renaming storage fields would be high-risk and not visible to users.

## 2. UFC feasibility and first build path

UFC is possible, but the level depends on data reliability.

What the research shows:

- Paid UFC/MMA providers can offer fight-night clocks, bout status, round-by-round stats, live streams, and WebSocket/SSE updates; Cito documents live UFC REST/SSE/WebSocket feeds and 1–2 second polling recommendations [1](https://citoapi.com/docs/api/ufc/live/).
- Sportradar documents UFC live events, fight details, live fight stats, and fight actions with low-latency data, which is the kind of source needed for a Real-style product [3](https://docs.sportradar.com/ufc).
- ESPN has public/undocumented MMA league endpoints, including UFC under `mma/ufc`, but those are not guaranteed and are better treated as basic schedule/results sources rather than a dependable live fight-stat engine [1](https://github.com/pseudo-r/sportly/blob/88c74a8ba05d041ca1e4ed31f23eec2feff2223b/docs/espn/mma.md).

Implementation plan:

1. Try the highest-quality route first: inspect available public UFC/MMA endpoints and see whether they expose enough card, bout, status, round, clock, and result data to build without a paid key.
2. If public live detail is unreliable, add UFC as a basic sport first: event cards, fight order, fighter names, records where available, estimated start times, results, and final method.
3. Design the UFC data layer so a paid feed can be plugged in later without rebuilding the UI.
4. If a paid key is needed for true live clocks/stats, leave the app ready for that key and clearly mark which UFC pieces are live versus basic.

UFC screen direction:

- Scoreboard becomes a fight-card list.
- Game detail becomes a bout/event center.
- Live bout panel shows round, clock, red/blue corners, knockdowns, significant strikes, takedowns, submission attempts, control time, and method/winner when final.
- Finished cards keep top finishes and notable fights so the page does not go empty.

## 3. Fill bare live-score screens with useful content

Add a richer section underneath scores/box scores so days with one game, no games, or quiet pregame slates still feel alive.

Build these modules, using what data is available per sport:

### Daily Picks

- Users pick 5 entries for the day.
- Entries can be players where box-score/player data is strong, or teams/fighters where player data is not available.
- Each sport gets simple scoring that is visible before locking.
- Add a leaderboard for the day.
- Keep it low-friction: one compact card, quick picks, and one rankings view.

### Mini Challenges

Examples:

- NFL/CFB: winner, over/under, first TD, top passer/rusher/receiver.
- NBA: winner, top scorer, double-double, biggest scoring run.
- MLB: winner, home run yes/no, total runs, pitcher strikeouts.
- NHL: winner, first goal, total goals, goalie saves.
- UFC: fight winner, method, round, performance pick.

### Trending Rankings

- Today’s top players/teams/fighters.
- Hot games to watch.
- Biggest favorites/upsets/live movers where the data supports it.
- Fantasy-relevant NFL leaders for your league when signed in.

### News and cards

- Upcoming games/cards.
- Headlines.
- Injuries or key status notes when available.
- Broadcast and venue details.

Placement:

- On `/live`, show the modules below the score carousel or empty-state message.
- On a single game page, show a compact version below the feed/box score so it never looks abandoned.
- Keep the top of the live game page reserved for score, situation, feed, and box score.

## 4. Live/Fantasy entry choice after sign-in

Add a polished choice screen after login so users can pick where to start.

Behavior:

- After sign-in, show a detailed but fast choice screen with two strong options: Fantasy and Live Scores.
- Each option gets a preview-style panel: current league snapshot for Fantasy and live/today slate preview for Live Scores.
- Each option includes a small "set as default" toggle.
- If the user picks a side without setting a default, keep asking after future sign-ins.
- If the user sets a default, send them there automatically on future sign-ins.
- Keep the existing top toggle so users can switch between Fantasy and Scores anytime.

Technical notes:

- Store the default per device/account preference in safe client storage first.
- If the project already has user settings suitable for this, use that later; do not block this pass on a new database setting unless needed.
- Do not show this chooser while already deep-linking to a specific page.

## 5. Trade alerts age out of the top after 24 hours

Change trade news so the newest trade feels big, then becomes part of league history.

Behavior:

- Trades less than 24 hours old can appear as the bold top-of-Home "Trade Alert" story.
- After 24 hours, remove them from the top placement.
- Add a compact "Recent trades" area lower on Home so older trades are still discoverable.
- Add a fuller trade archive on the Trades screen with grades, sides, players, summary, and date.
- Keep active/pending trades separate from completed trade stories so users do not confuse offers with finished deals.

Technical notes:

- Add query support for promoted trade news versus archived trade news.
- Reuse the existing trade-news data and grade cards rather than creating a second trade model.

## 6. Starting-screen polish

Improve the app’s entry points so they feel intentional instead of empty.

Targets:

- Login screen: richer BB Sports identity, two small preview panels for Fantasy and Live, less bare spacing, still simple enough for a phone.
- League selection/start screen: more useful cards for Join Big Balls, create a league, invite/code, and current account state.
- Fantasy Home empty or setup states: better draft/league setup guidance without turning it into a marketing page.
- Live empty states: richer quiet-day view with daily picks, upcoming slate, trending teams, and news.

Keep:

- Mobile-first 360–430px behavior.
- Dark BB Sports style.
- No PWA/add-to-home prompts.
- No broad navigation restructure beyond the new chooser and live content modules.

## 7. Spice/detail audit

Do a focused audit after the feature work and fix high-impact barren spots.

Audit checklist:

- Screens that show a single sentence in a large empty area.
- Pages where the first phone viewport lacks useful content.
- Repeated cards that need stronger hierarchy or better summaries.
- Labels that still sound football-only outside football.
- Empty states that should offer a next action.
- Trade/news/activity modules that should be discoverable but not noisy.
- Mobile spacing: no horizontal scroll, no clipped top/bottom content, and no oversized panels pushing the useful content too far down.

Deliverable:

- A short written audit summary after implementation listing what was improved and what should be handled in a later pass.

## Build order

1. Add sport-specific start labels and update the visible "Kickoff" spots.
2. Add the sign-in destination chooser and default behavior.
3. Add live-score filler modules and compact empty-state cards.
4. Add daily picks/minichallenges foundation with a simple first scoring model.
5. Split trade alerts into 24-hour promoted cards plus recent-trade archive placement.
6. Explore UFC feeds; add basic UFC if full live is not reliable without a paid provider, and leave the full-live adapter path ready.
7. Polish starting screens and run the spice/detail audit.
8. Test phone-width routes for Fantasy Home, Login, Live Scores, a live/pregame/final game page, Trades, and the new chooser.

## What this pass will not do unless you ask later

- It will not replace the current live-score data provider for NFL/CFB/NBA/MLB/NHL.
- It will not require a paid UFC provider without your approval.
- It will not rebuild the entire navigation.
- It will not change fantasy scoring, rosters, or league rules.
