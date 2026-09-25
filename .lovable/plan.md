# One fantasy system for every sport

Basketball will stop opening its old hidden hub and will use the same routes, navigation, layouts, controls, and league tools as football. Sport-specific data stays separate behind those shared screens. Old Big Balls assumptions will be removed from general league features, while the private ESPN roster/lineup sync remains available only to the site owner inside Big Balls.

## User-visible result

- Football and basketball each feel like a complete standalone fantasy product inside the same app.
- Switching sports restores the last league used for that sport; each league keeps its own teams, settings, scoring, rosters, trades, draft, schedule, rankings, playoffs, dynasty state, rules, and history.
- Basketball uses the same Home, Scores, My Team, Players, Trades, Trade Calculator, league rosters, rankings, draft, schedule, playoffs, waivers, dynasty, rules, history, settings, and commissioner screens as football.
- The shared screens change only what the sport requires: basketball positions and stat lines, daily lineup dates and tip-off locks, points/categories scoring, NBA projections, and NBA player/dynasty values.
- No old basketball tabbed hub remains reachable through links, redirects, browser history, or direct navigation.
- Custom Rules remain a normal per-league feature. A basketball league’s rules never appear in a football league, and vice versa.
- The Big Balls name and one-league assumptions disappear from general account, admin, rules, awards, and league-management screens.
- ESPN roster and lineup sync stays private, site-admin-only, and server-restricted to Big Balls. It will not appear in other leagues.

## Build scope

### 1. Enforce league and sport isolation

- Make every league read and mutation accept the selected `leagueId`, verify membership or commissioner access for that exact league, and verify the league sport before using sport-specific data.
- Stop commissioner/settings actions from relying on one ambient “last active league” value, preventing two tabs or two sports from affecting the wrong league.
- Restore the most recent league separately for football and basketball on initial load, not only after switching.
- Audit query keys and invalidation so changing basketball settings refreshes only that basketball league.
- Keep global site-admin ranking boards sport-specific: football rankings affect football drafts only; basketball rankings affect basketball drafts only.

### 2. Replace the legacy basketball hub with shared screens

- Remove every `HoopsHub` route switch from Home, My Team, and Trades.
- Port the useful basketball data/actions behind the shared fantasy query and action layer.
- Make each existing football screen render sport-aware rows and controls instead of maintaining a second basketball UI.
- Remove the old hub component and obsolete basketball-only navigation/actions after all routes use the shared system.
- Add route guards so an NFL-only function can never silently run against an NBA league, and vice versa.

### 3. Shared basketball My Team and Players

- Use the football roster screen structure for basketball, including team switcher, compact player rows, injury tags, projections, player details, add/drop controls, and Best lineup.
- Add the basketball day picker and individual tip-off locks to that shared roster screen.
- Use the shared Players screen and player sheet with basketball positions, NBA stats, daily/rest-of-week projections, availability, watchlist, injury information, and add/drop flow.
- Use the shared league-rosters and team-detail screens for every basketball team.
- Preserve the rule that automatic filling only fills empty slots; Best lineup remains an explicit action when replacements are needed.

### 4. One trade system and calculator

- Make the current football-style Trade Hub the only trade screen for both sports: Block, Teams, My block, Offers, direct offers, untouchables, targets, wants, picks, live grade, and balancing suggestions.
- Teach the shared trade data layer to read NBA rosters and players for NBA leagues while retaining NFL behavior unchanged.
- Add basketball value and lineup-impact grading using NBA projections, roster construction, position eligibility, injuries, age, and dynasty value when applicable.
- Make the shared Trade Calculator sport-aware with the same UI and personalized analyst explanation in both sports.
- Move existing open basketball trades into the shared trade records, preserving status, teams, players, picks, notes, and timestamps; then retire the old basketball trade path.
- Ensure accept/reject/cancel, roster limits, pick ownership, review settings, and notifications use the active league’s own rules.

### 5. One settings and commissioner system

- Extend the shared League Settings screen rather than keeping basketball settings elsewhere.
- Football shows football roster slots, scoring, weekly locks, and football schedule controls.
- Basketball shows PG/SG/SF/PF/C/G/F/UTIL/BN/IR slots; points or categories scoring; selected categories; daily lineup/tip-off locks; basketball schedule, playoff, waiver, trade, draft, keeper, and dynasty controls.
- Store and load all values by league ID. No setting saved in one league can alter another league or sport.
- Use the shared Commissioner Settings screen for teams, invites, rules, announcements, schedule, recaps, playoff controls, and draft management, with sport-specific labels only where required.

### 6. Rankings parity

- Replace the separate basketball ranking-board page with the same admin-only ranking editor used for football.
- The shared editor switches sport data sources and position filters, while keeping drag ordering, search/add/remove, injury filters, reference rank, projections, dynasty rank, depth-only auto-rank, complete auto-rank, reset, and Save & publish.
- Keep redraft and dynasty boards separate for both sports.
- Make league-facing positional rankings derive from the correct site-admin board and the active sport; commissioners cannot edit the master player rankings.
- Basketball position groups use basketball eligibility rather than football position assumptions.

### 7. Complete remaining route parity

- Convert standings, schedule, power rankings, positional rankings, watchlist, waivers, playoffs, dynasty HQ, dynasty rankings, draft recap, history, trophy room, weekly recap, and Rules to shared sport-aware screens.
- Build basketball waivers on the same controls and league settings as football, using NBA roster and tip-off lock rules.
- Feed awards, recaps, and history from each league’s own schedule/results rather than ESPN-only identity fields.
- Keep the existing shared full-screen draft room and shared matchup HUD, then verify their links always stay inside the active sport and league.
- Update league menu text where necessary (for example, “Every NFL game” becomes sport-aware) without creating a different menu design.

### 8. Remove Big Balls-only assumptions from the general product

- Replace “Add someone to Big Balls” with a site-admin league picker that can add a user to any selected league.
- Remove Big Balls wording and name-based lookups from general admin/account flows.
- Keep each league’s editable Rules isolated by `league_id`; do not expose Big Balls rules elsewhere.
- Move any global ESPN-team identity assumption out of general user flows. ESPN mapping remains attached only to the private Big Balls sync workflow.
- Keep the private sync hidden outside Big Balls and enforce both site-admin access and the exact league on the server.

### 9. Safe data transition and retirement

- Use additive database changes only: add shared sport-aware fields/tables where needed, backfill existing NBA settings, trades, picks, and history, and mark replaced legacy structures deprecated rather than dropping data.
- Preserve all current football and basketball leagues, rosters, draft results, and completed/open transactions.
- Make migrated operations idempotent so publishing or retrying cannot duplicate trades or roster records.
- Remove code references to the old basketball hub and old basketball trade path only after their data is represented in the shared system.

## Verification

- Create fresh admin test leagues for NFL points, NBA points, NBA categories, NFL dynasty, and NBA dynasty; instantly complete each draft.
- On a phone viewport, exercise every bottom-tab and league-menu destination in both sports and confirm the same screen structure appears.
- Complete basketball add/drop, waiver, trade-block listing, calculator grade, proposed trade, accepted trade, daily lineup save, settings save, playoff view, and dynasty pick trade.
- Switch repeatedly between one football and one basketball league, including two simultaneous browser tabs, and verify settings/actions never cross leagues.
- Confirm direct navigation and browser back cannot reopen the retired basketball hub.
- Confirm non-admins cannot access either ranking editor or the Big Balls ESPN sync; confirm the owner can still run that sync only in Big Balls.
- Run focused football regression tests, basketball parity tests, type checks, build checks, and authenticated mobile preview checks before marking complete.

## Technical direction

- Shared UI routes remain the source of truth; sport adapters normalize NFL and NBA records into the same screen-level shapes.
- Shared server actions authorize an explicit league ID, inspect `leagues.sport`, then delegate to the correct sport implementation.
- `league_settings` remains one row per league and gains/uses basketball-specific JSON only where the sport genuinely differs.
- Existing basketball source tables can remain temporarily as implementation storage, but no route or component may expose a second UI system.
- Future MLB, college football, and hockey support must plug into this same adapter contract rather than introducing another sport hub.
