# Matchups, roster editing, and navigation consolidation

## Goal
Restore the detailed fantasy-football experience without reconnecting league ownership or roster state to ESPN. Matchups will again show recognizable players, live status, projections, points, and matchup context. Roster editing will become clearer and phone-friendly, while Home and navigation stop repeating the same information.

## 1. Rebuild the full matchup on standalone league data
- Make `/scores/$week/$home` the single matchup detail screen.
- Recreate the richer matchup presentation with app-owned teams, rosters, lineup slots, scoring rules, weekly stats, and projections.
- Use the selected **mirrored-row layout** on phones:
  - away player, centered lineup slot, home player;
  - player face, name, NFL team/opponent, injury or live-game status;
  - current points and projected finish;
  - subtle 1–10 matchup grade;
  - tap any player to open the existing news, game log, schedule, and add/drop popup.
- Make the entire Home matchup panel tappable, while preserving clear accessibility text; remove the separate “Full box score” requirement.
- Give starters and bench distinct full-width section bands. Bench remains on the same page but no longer visually runs into starters.
- Add clear empty-slot, bye, pregame, live, final, and unavailable-data states.

## 2. Projection and matchup-grade system
- Keep the app database as the only source of league teams, ownership, schedules, lineups, and scoring.
- Continue using cached public NFL player stats/projections as inputs, then calculate fantasy points with each league’s scoring settings.
- Keep live projected finish based on current fantasy points, pregame projection, and remaining game time.
- Add an app-owned fallback projection when the external projection feed is stale or missing:
  - recent weighted player production;
  - season usage and position baseline;
  - opponent points allowed by position;
  - injury/game status and remaining playing time;
  - regression for small samples and unusually high/low recent games.
- Calculate matchup grades from opponent performance allowed by position, with defense handled inversely.
- Store projection source and freshness so stale or estimated values can be labeled honestly rather than shown as authoritative.
- Keep the current public scoreboard source only for NFL clock/game state; do not restore ESPN fantasy-league reads.

## 3. Replace the roster editor
- Make `/roster` the only place to view and edit the user’s lineup; retire the duplicate `/lineup` screen and redirect old links.
- Replace slot dropdowns with polished player rows containing:
  - headshot or team logo;
  - name, position, NFL team, opponent, and injury status;
  - live indicator/game clock;
  - current points and projected finish;
  - a clear selected/locked state.
- Use the selected **tap-to-swap** interaction:
  1. Tap “Edit lineup.”
  2. Tap a player.
  3. Highlight only legal destination slots.
  4. Tap a destination to swap or move.
  5. Save all changes once.
- Enforce the requested position locks:
  - QB → QB only;
  - RB → RB or FLEX;
  - WR → WR or FLEX;
  - TE → TE or FLEX;
  - FLEX accepts RB/WR/TE only;
  - K and D/ST stay in their own positions;
  - bench accepts rostered players;
  - IR additionally requires the league’s injury eligibility and lineup-lock rules.
- Prevent moving players whose games have locked and explain why the move is unavailable.
- Separate **Starters**, **Bench**, and **IR** with visible section headers and spacing, without turning them into separate pages.
- Replace the browser drop confirmation with an in-app confirmation showing the player, waiver consequence, and transaction result.
- Keep Add Free Agent and empty-slot actions close to the relevant roster sections.

## 4. Redesign Home around “League Pulse”
- Keep the user’s live matchup first and make the full panel open its detailed matchup.
- Remove the complete league scoreboard from Home because Scores already owns that job.
- Replace it with a compact League Pulse assembled from existing league data:
  - closest live matchup;
  - current weekly high scorer;
  - user lineup/injury/empty-slot alerts;
  - recent adds, drops, waiver awards, and trades;
  - latest commissioner announcement.
- Keep only concise standings movement or rank context on Home; link to the full destination instead of reproducing another full page.
- Do not repeat the full player board or full roster on Home.

## 5. Consolidate duplicate and confusing destinations
- **Scores vs Matchups:** keep `/scores` and `/scores/$week/$home`; retire old ESPN-backed `/matchups` pages and redirect their old URLs to the corresponding Scores views.
- **Roster vs Set Lineup:** keep `/roster`; remove Set Lineup from the League menu and redirect `/lineup` to `/roster`.
- **Player popup vs player page:** use the shared popup everywhere and redirect the separate player-detail route into Players with that player opened when practical.
- **Standings duplication:** remove full standings from Scores; Scores becomes weekly scores and matchup entry. Keep standings in one league-focused destination and only summarize movement on Home.
- **Roster naming:** label the bottom tab **My Team** and the league-wide menu destination **League Rosters** so singular/plural labels are not easily confused.
- **Draft clarity:** group and label real league draft tools separately from practice drafts; make “Draft Room” unmistakably the real league draft and “Solo Mock/Group Mock” unmistakably practice.
- **Rankings clarity:** distinguish Team Power Rankings, Position Strength, and Player Rankings. Stop linking a panel called “Player rankings” to a generic player pool unless it uses the same ranking data.
- **Profile ownership:** keep team claiming/assignment in Leagues only; Profile should display the current league/team rather than offering a second ownership system.
- Add contextual links between Trade Center and Trade Calculator without merging their distinct jobs.

## 6. Additional user-friendliness fixes from the audit
- Raise tiny matchup labels to a readable phone minimum and preserve 44px touch targets.
- Ensure locked, loading, stale, error, and empty states explain what the user can do next.
- Preserve scroll position and selected week when returning from a player popup or matchup.
- Avoid silent option disappearance during lineup changes; show legal targets and explain illegal ones.
- Keep primary actions reachable above the bottom navigation and safe-area inset.
- Verify mobile back behavior from chat threads, player popups, and matchup details.
- Remove remaining visible references that imply league data is still synced from ESPN.

## Technical notes
- Reuse and extend `teamWeek`, `weekScoreboard`, player detail, cached player headshots, scoring rules, weekly stats/projections, and NFL game-state data.
- Extract one shared player-row presentation for matchup, roster, and league-roster screens so faces and statuses remain consistent.
- Keep external feeds behind cached server syncs; screens read saved app data and degrade to the latest stored values.
- Preserve existing league-scoped authorization, commissioner controls, waiver behavior, and transaction logging.
- Preserve old published URLs with redirects while eliminating duplicate live implementations.

## Verification
- Check Home, Scores, matchup detail, My Team, League Rosters, Players, and the League menu at 360px, 402px, and 430px widths.
- Verify no horizontal scroll, clipped names, overlapping scores, or bottom-nav obstruction.
- Test legal and illegal swaps, FLEX eligibility, bench moves, IR eligibility, game locks, save/cancel, and drop confirmation.
- Confirm player popups open from both matchup sides, starters, bench, roster, and league rosters.
- Confirm matchup totals equal the sum of starters under each league’s scoring settings and refresh during live games.
- Confirm old `/matchups`, matchup-detail, `/lineup`, and player-detail links land on their consolidated replacements.
- Run focused tests, type checks, build checks, and authenticated phone-sized interaction checks.
