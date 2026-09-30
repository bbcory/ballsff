# One-build fantasy experience upgrade

## Outcome

Rebuild the connected fantasy experience around seven improvements delivered together:

1. A complete, trustworthy waiver system for every supported fantasy sport.
2. Waiver claim status directly on My Team.
3. A position-slot editor that makes lineup changes obvious and safe.
4. One shared settings hub for Fantasy and Scores, with league rules kept separate.
5. Curated background and trim color choices that remain readable.
6. More energetic, useful Scores and Players screens.
7. A roomier My Team presentation with headshots, visible Bench/IR, stronger separation, and better mobile bottom spacing.

The visual direction will be **Broadcast energy**: deep neutral surfaces, bright blue action trim, green live/success signals, gold highlights, team identity, compact score rails, and restrained motion. It will add energy without turning the app into a loud or card-heavy interface.

## Confirmed product decisions

- **Default waiver method:** Rolling priority.
- **Claim privacy:** Members see only their own pending claims, bids, drop choices, priority, and processing time before claims run.
- **Settings:** Fantasy and Scores open the same shared settings hub. Fantasy league rules remain a separate league-scoped area.
- **Players ordering:** The default all-position list sorts by the league’s projected fantasy points, so high-projected quarterbacks can appear first in football.
- **Lineup editing:** Tapping the position at the left of a row opens the editor for that exact slot.
- **Bench and IR:** Both begin expanded and can be collapsed by the user.
- **Headshots:** Stay visible in starter, bench, IR, waiver, and player-search rows.

## Current-state audit

### Waivers

The app already has rolling priority, FAAB, pending/won/lost/failed claims, cancellation, commissioner processing, acquisition limits, waiver alerts, and a dedicated Waivers page. The rolling-priority resolution itself is sound.

The important gap is sport parity. Waiver storage and player lookups currently point directly at football players, while basketball add/drop bypasses claims and acts as instant free agency. Basketball commissioners can currently configure waiver rules that basketball transactions do not honor. The configured waiver weekday/time is also not used by the clear-time calculation, and the weekly acquisition limit is enforced but not exposed in settings.

### My Team

The roster already enforces position eligibility, game locks, and IR eligibility. Its current two-tap swap is stricter than requested, and an unassigned-player replacement can temporarily leave the displaced player without a real bench slot. The left position label is not interactive. Bench and IR currently start collapsed.

### Settings and appearance

Account, privacy, appearance, notifications, team preferences, Fantasy settings, and Scores settings are spread across several screens. Scores reuses much of Fantasy’s settings UI, but some links return users to Fantasy chrome and Fantasy-only rows appear on the Scores side. Existing accent and density preferences are already persisted and an appearance applier exists; the safe extension is to add curated background presets and organize these controls in a shared Appearance area.

### Scores and Players

The fantasy Scores list uses only a small portion of data already returned by the matchup query. Team logos, live state, live projections, players remaining, and stronger matchup context can be surfaced without changing score calculations.

The Players screen has headshots and actions but does not display projections. Football currently sorts by draft-style rank; basketball already sorts by a computed projection but does not return that value to the screen. Availability defaults to free agents, which hides the requested rostered/free-agent distinction.

## Build plan

### 1. Make waivers sport-aware and reliable

- Generalize waiver assets from a football-only player reference to a sport-qualified player key.
- Preserve existing football claims and waiver history during the migration.
- Add explicit sport identity to waiver claims and on-waiver records so leagues and sports cannot leak into each other.
- Keep league ID as the primary boundary for every waiver read, write, claim, result, and notification.
- Create one shared waiver service with sport adapters for player identity, name, team, position, and roster mutation.
- Route basketball drops and acquisitions through the same waiver gate used by football.
- Make the shared shape ready for baseball, college football, and hockey when those fantasy engines become active, without inventing unavailable player data now.
- Keep rolling priority as the default for newly created leagues. Preserve existing league choices, including FAAB and no waivers.
- For rolling priority, award claims by priority and move a successful team to the back.
- For FAAB, keep bids private, use priority as the tie-breaker, deduct only a winning bid, and preserve failed-claim recovery.
- Actually honor the configured waiver day and time when calculating processing windows.
- Add a configurable weekly acquisition limit, including an unlimited option, to commissioner settings.
- Reset priority and FAAB correctly when a new fantasy season is initialized, using that league’s saved rules.
- Keep the commissioner’s manual “Process waivers” action as an override.
- Keep scheduled processing protected by the existing private job-token and lease pattern used by the project’s other scheduled jobs.

### 2. Put personal waiver status on My Team

Add a compact **My waiver claims** band near the top of My Team, below urgent lineup alerts and above the lineup:

- Show only the signed-in member’s claims before processing.
- Each row shows player headshot, player name, claim priority, optional player being dropped, FAAB bid when relevant, and processing time.
- Use clear pending, won, missed, failed, and cancelled states.
- Allow pending claims to be cancelled in place.
- Show the member’s current rolling priority, or remaining FAAB, in the section header.
- Link to the full Waivers screen for league-wide on-waiver players and personal history.
- Collapse the section to a single quiet summary when there are no active claims; do not create a large empty panel.
- Refresh My Team, Players, Waivers, and roster data together after a claim is placed, cancelled, or processed.

### 3. Replace ambiguous lineup swaps with a position editor

- Turn the position label at the left of every lineup row into the editor trigger.
- Open a mobile bottom sheet titled for the selected slot, such as “Choose RB” or “Choose UTIL.”
- List only rostered players eligible for that slot under the league’s sport and roster rules.
- Keep player headshots, injury status, team, opponent/game state, projected points, and matchup grade visible in each choice.
- Sort eligible choices by projected points, while keeping locked players visibly unavailable rather than silently disappearing.
- When a bench player replaces a starter, move the displaced starter into the exact bench slot the replacement vacated.
- When filling an empty starter slot, simply move the selected bench player into it.
- If a replacement comes from an unassigned/overflow state, place the displaced starter into a real open bench slot. If none exists, stop and explain that the bench is full.
- Never silently orphan a displaced player.
- Preserve game locks, IR eligibility, commissioner override, staged edits, and the existing Save lineup action.
- Keep an explicit player-row action area for details, trade block, drop, and deliberate IR moves.
- Confirm successful swaps with concise feedback naming both players.

### 4. Reorganize settings into one shared hub

Both Fantasy and Scores will open the same settings structure, while preserving their appropriate back navigation:

**Shared account settings**
- Profile and identity
- Account security and password
- Privacy and social visibility
- Sign out and account deletion

**Shared app preferences**
- Appearance
- Notifications and quiet hours
- Favorite teams and sport order
- Live Activities and followed-game alerts

**Fantasy-only area**
- Leagues and teams
- Watchlist
- Team identity
- Commissioner/league rules when authorized

**Scores-only context**
- Followed teams/games and sport preferences remain available, but Fantasy-only Watchlist and commissioner rows do not appear in Scores context.

Additional cleanup:
- Remove duplicate push controls and keep one authoritative notification-device area.
- Ensure every Account/Profile/Notifications link preserves the user’s current Fantasy or Scores context.
- Keep roster, scoring, draft, trade, schedule, and waiver rules in the league-scoped commissioner screen—not in account settings.
- Retain public Support, Privacy, and Terms access.

### 5. Add safe background and trim customization

Create a shared Appearance screen with live preview and curated combinations only.

**Background presets**
- **Midnight:** deepest neutral blue-black; the default broadcast surface.
- **Carbon:** neutral charcoal with slightly brighter panels.
- **Stadium:** cool dark steel with stronger separation between rails and content.

**Trim presets**
- Blue, green, gold, red, pink, and ice remain available.
- Blue is the default action color for the selected broadcast direction.

Implementation rules:
- Store the background choice on the member profile alongside the existing trim and density preferences.
- Extend the existing root appearance applier so Fantasy and Scores change together immediately.
- Define every choice through semantic color tokens; do not place raw colors in screen components.
- Keep success, warning, destructive, injury, and live-state colors stable so meaning never changes with a theme.
- Validate presets server-side and reject arbitrary values.
- Preview combinations before saving and include a one-tap reset to the BB Sports default.
- Keep text and controls at accessible contrast across every permitted combination.

### 6. Refine My Team’s visual hierarchy

- Use comfortable rows rather than the previous overly compressed treatment.
- Keep a clear border between every player while avoiding nested cards.
- Preserve 36–40px headshots and enough vertical space for name, position/team, game state, projection, and matchup information.
- Add restrained broadcast flare to section labels and key words: blue starter rail, gold projection emphasis, green live/healthy signals, and sport-aware accents where meaningful.
- Keep starters together; show Bench and IR fully expanded on first load.
- Let members collapse Bench or IR manually for that visit.
- Keep roster news and depth below the complete roster rather than hiding players behind them.
- Reserve enough safe-area space so Save lineup and the final IR/player rows remain fully visible above the native bottom navigation.
- Avoid decorative gradients, oversized banners, and color that competes with injury/live status.

### 7. Upgrade the fantasy Scores screen

Rebuild the weekly matchup list as a broadcast scoreboard while preserving the compact mobile flow:

- Keep week selection prominent and thumb-friendly.
- Group matchups by live, upcoming, and final state when relevant.
- Show both team logos, complete team names/abbreviations, actual score, live projection, and players remaining.
- Emphasize the signed-in member’s matchup without making other games feel secondary.
- Use a compact win-chance or projected-edge rail only when the data is meaningful.
- Add live/final/upcoming labels and restrained pulse/motion for genuinely live matchups, respecting reduced-motion settings.
- Improve empty and loading states without replacing already-loaded content with a full-screen splash.
- Preserve tap-to-open, matchup swiping, weekly navigation, and the existing compact matchup-detail layout.
- Keep all logic league-scoped and sport-aware through the existing shared query boundary.

### 8. Upgrade the Players screen and ordering

- Default to **All players** so rostered and available players can be compared in one projection-ranked list.
- Sort the combined list by the active league’s projected fantasy points, descending.
- Use the same league projection source and scoring conversion used by lineups and matchups; do not introduce a second projection number.
- Return and display the projection value for both football and basketball.
- Show a clear ownership state: “Free agent,” “Waivers,” or the owning team’s name.
- Show a compact plus action only for immediately addable free agents.
- For players on waivers, replace the instant-add affordance with a claim action/state.
- Do not show add controls for rostered players.
- Keep headshot, injury tag, position/team, opponent or schedule context, projection, matchup grade, rank/tier context, and watch action.
- Preserve position, availability, and search filters; make their active state visually stronger.
- Keep rows comfortably dense, with a right-side projection column and broadcast-style rank/availability trim.
- Basketball uses its active league scoring format and schedule window; football uses the active league’s weekly projection and scoring settings.

## Technical details

- Add a database migration for sport-qualified waiver assets and the new profile background preset. Every new or changed public table/column path will retain explicit role grants, row-level access rules, indexes, and league/member ownership checks.
- Migrate legacy football waiver rows without deleting pending claims or results.
- Keep authenticated operations in protected server functions; scheduled processing remains a verified public job endpoint.
- Continue using shared sport-dispatch functions so the screens remain one UI across football, basketball, and future fantasy sports.
- Do not duplicate sport-specific pages. Sport adapters provide eligibility, player metadata, projection formatting, and roster mutation behavior.
- Add focused tests for rolling priority, FAAB tie-breaking/private claims, sport isolation, basketball claims, waiver timing, acquisition limits, slot eligibility, displaced-player bench placement, projection sorting, and theme validation.

## Verification

Before completion:

- Test rolling-priority and FAAB claims in football and basketball leagues.
- Confirm one league cannot read or mutate another league’s claims, budget, priority, roster, or settings.
- Confirm members cannot see other members’ pending claims or bids.
- Verify starter replacement, empty-slot filling, full-bench rejection, IR eligibility, locked-player handling, and save persistence.
- Verify Bench and IR start open and the bottom rows/actions remain visible at 402×725 and larger phone sizes.
- Verify the shared settings hub from both Fantasy and Scores, including correct back navigation.
- Check every allowed background/trim combination for readable text and stable status colors.
- Confirm football and basketball Players lists use the exact projections shown in their league matchup/lineup experience.
- Confirm Scores, Players, My Team, and Waivers handle loading, empty, pending, error, and success states.
- Run focused tests, inspect current build/runtime logs, and complete mobile browser checks before reporting the build finished.

## Scope boundary

This build completes the shared architecture and full behavior for the fantasy sports currently active in the product. Baseball, college football, and hockey will inherit the same waiver, settings, roster, Scores, and Players contracts when their fantasy data engines are activated; this work will not fabricate unavailable projections or rosters for inactive sports.
