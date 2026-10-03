# Player identity, profiles, and reliable historical games

## Goal
Make every player in live scores feel connected and informative: names and faces open the correct profile, profiles show a Reference-style career record and compact accolades, and small sport-aware status marks add context without making rows crowded. Fix the historical NBA and FCS game paths in the same pass.

## Build

### 1. Make player rows open profiles
- Turn each box-score headshot and name into one accessible link to that athlete’s existing profile route.
- Apply the same behavior to team rosters and UFC fighter identity rows where a stable athlete ID exists.
- Preserve row actions, horizontal stat scrolling, compact spacing, and BB Score sorting.
- Do not create guessed links when the feed omits an athlete ID.

### 2. Replace “ST” with a compact starter mark
- Keep `starter` as structured row data instead of placing “ST” inside the position text.
- Show one restrained outlined circle beside the position with the sport’s starting-unit number: basketball 5, football and soccer 11, baseball 9, hockey 6; no starter mark for UFC.
- Give it a full accessible “Starter” label while keeping it visually small enough to add no row height.

### 3. Add current honor marks without clutter
- Build one shared, compact honor-mark treatment for box scores, player-profile headers, and UFC fighter identity areas.
- Show at most two marks beside a player, prioritized as: current UFC champion, reigning MVP/equivalent, reigning defensive-player award, current-season All-Star, current/reigning all-league selection.
- Use subtle symbols with full labels on interaction: crown, trophy, shield, star, and medal. Reuse the app’s existing dark surfaces, border weight, accent color, typography, and compact spacing.
- Resolve honors by stable athlete ID, sport, award, and season. Missing or ambiguous data shows nothing; never infer honors from news, names, fantasy achievements, or league championships.
- Treat “current” precisely: UFC’s active divisional champion, a current-season selection only after announcement, or the reigning winner until the next award is announced.

### 4. Upgrade player profiles
- Add a compact accolades strip beneath the profile identity, using the structured award history already exposed by the player feed. Group repeated awards with counts and expose seasons without oversized cards.
- Add a Career Stats view with one row per season, team, regular-season/postseason context, and sport-specific columns similar to Basketball/Football/Baseball Reference.
- Keep the most important columns frozen/readable on phones and allow only the stat table to scroll horizontally.
- Include a career-total row when supplied. Load career data and accolades independently so the existing profile, news, and game log remain usable if either feed is delayed.
- Reuse this data for the small current-honor marks only when its season meaning is reliable.

### 5. Fix historical game loading
- Make historical game details fall back directly to the event summary when the game is not in the recent local score cache. The tested historical NBA summary still returns complete box-score players, so old games should not wait forever on a recent-game lookup.
- Add bounded request timeouts and a clear unavailable/retry state instead of an endless loading screen.
- Preserve the selected college-football division through team profile data, cache keys, schedule links, game links, and summary reads. ETSU links must carry FCS from the team screen just as they already do from Scores.
- Continue routing all college division values through the existing shared competition helpers so FBS remains backward-compatible and soccer scoping stays isolated.

## Data and technical details
- Extend box-score rows with `starter: boolean`; retain stable `athleteId` as the only profile-link key.
- Extend player profile responses with normalized `careerStats`, `careerColumns`, and `accolades`; cache by sport and athlete.
- Extend team-profile queries and links with normalized `competition`; include it in query keys and server input.
- Keep the game route’s sport, date, and competition search context intact through retries and tabs.
- No new database tables or bulk historical game imports: old games remain fetched on demand.

## Verification
- Confirm a box-score name and face both open the same player profile on phone and desktop.
- Confirm starter circles, honor limits, tooltips/labels, and BB Score badges fit without overlap or horizontal page overflow.
- Verify at least one NBA, NFL, MLB, NHL, soccer, college, and UFC profile path; absent data must degrade cleanly.
- Verify a multi-season NBA player renders season rows and compact accolades.
- Re-test the 2019 OKC–Hawks game box score and an ETSU game opened from the FCS team profile.
- Run focused tests for starter marks, honor priority/current-season rules, career-row normalization, historical fallback, and competition propagation; then run the full test suite, type check, mobile/desktop browser checks, and final build-health check.
