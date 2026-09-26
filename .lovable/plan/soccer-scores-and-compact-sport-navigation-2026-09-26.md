# Soccer Scores and Compact Sport Navigation

## Goal
Add soccer as a complete Scores experience while making every sport easier to recognize and keeping all sport choices visible on one phone screen.

Soccer fantasy is not included in this build. The soccer foundation will stay compatible with adding it later.

## Official support URL
- Use the existing public Support page as the app’s official support destination.
- Add a stable, direct support URL anywhere the app or store listing needs a support link, and verify it opens without requiring sign-in.
- Keep the current support, privacy, terms, and account-deletion pages intact.

## Compact sport selector
- Replace the scrolling text row with a fixed 3-by-3 icon grid for NFL, CFB, NBA, CBB, WCBB, MLB, NHL, UFC, and Soccer.
- Give every sport a detailed, recognizable icon rather than a generic symbol. College variants will share the correct ball shape but carry a small college/men’s/women’s distinction.
- Keep labels beneath or beside the icons, clear selected/live states, accessible names, and full touch targets.
- Preserve personal ordering without exposing move arrows around every item: use a compact reorder mode with clear move controls.
- Verify the complete selector fits at 402×725 and common smaller phone widths without horizontal scrolling or clipped labels.

## Soccer competition experience
- Add one **Soccer** sport destination with a second compact competition selector inside it. Competitions will not crowd the main sport selector.
- Launch with these primary domestic leagues:
  - Premier League
  - La Liga
  - Bundesliga
  - Serie A
  - Ligue 1
  - MLS
- Add a clean **More** group for strong, reliable coverage such as Liga MX, NWSL, Eredivisie, Primeira Liga, Scottish Premiership, and English Championship.
- Surface major active competitions automatically in a seasonal **Featured now** group:
  - UEFA Champions League
  - UEFA Europa League
  - FIFA World Cup
  - major international tournaments with dependable schedules and match data
- Include NWSL and dependable major women’s international competitions without mixing them into the primary row or making the switcher visually noisy.
- Clearly display the selected competition’s name and crest so it is always obvious which table, schedule, or match list is open.
- Remember the user’s most recently selected soccer competition and allow favourite competitions to appear first.

## Fixtures, scores, and tables
- Extend the shared scores pipeline with a first-class competition identifier so every soccer match, table, favourite, alert, and cached response remains isolated to the correct competition.
- Import fixtures and results by day, including postponed, cancelled, extra-time, and penalty-shootout states.
- Handle soccer’s count-up clock, stoppage time, halves, extra time, aggregate scores, and penalties correctly.
- Show compact match cards with competition context when needed, club crests, form/record context, score, match minute, red cards, and upcoming broadcast details.
- Build soccer tables around position, played, wins, draws, losses, goal difference, and points. Support group-stage tables for cups and tournaments.
- Keep cup brackets/knockout views competition-aware rather than applying the current American postseason model.

## Full match center
- Reuse the existing shared game page, follow controls, live viewers, refresh behavior, favourites, and swipe-between-matches flow.
- Add a soccer-focused live match presentation:
  - compact pitch graphic with event locations when coordinates are available;
  - possession and match-pressure context;
  - shots, shots on target, expected goals when published, corners, fouls, offsides, saves, and cards;
  - formations and starting lineups, benches, substitutions, and player headshots;
  - venue, officials, attendance, broadcast, recent form, and head-to-head context.
- Make the pitch tap-to-expand and moderately animated, with clear goal, shot, save, card, substitution, VAR, penalty, and injury cues.
- Keep a useful compact fallback when the provider publishes commentary without event coordinates.

## Commentary, players, teams, and news
- Extend the shared play feed with soccer-specific icons, colors, labels, player photos, minute/stoppage-time labels, and expandable commentary.
- Add soccer-aware team pages with overview, squad by position, form, schedule, table position, statistics, injuries/suspensions, and news.
- Add player pages with position, club/national-team identity, appearances, starts, minutes, goals, assists, cards, goalkeeper stats, recent matches, and achievements when available.
- Keep deep links competition-aware so the same club or player does not open against the wrong league context.
- Pull relevant competition and match news into the existing Scores presentation without mixing unrelated fantasy-league content.

## Alerts, follows, predictions, and live extras
- Extend **Alert me** with soccer-specific choices: kickoff, goals, red cards, halftime, full time, extra time, penalties, lineup posted, and final result.
- Keep persistent live activity support for followed soccer matches using the existing server-side delivery flow.
- Add soccer predictions only where the current Scores prediction experience applies, including a proper three-way home/draw/away result and safe draw settlement.
- Keep all existing no-cash language and free points behavior unchanged.
- Extend favourites and follows to clubs, national teams, and competitions without leaking preferences between competitions.

## Soccer moments and visual celebrations
- Add server-authoritative soccer achievements to the shared live-moments system, including braces, hat tricks, goal/assist streaks, clean sheets, penalty saves, stoppage-time winners, comeback wins, unbeaten runs, milestone goals, and notable card/VAR events.
- Give soccer its own brief pitch-line/goal-net animation while reusing the same compact overlay, detail sheet, player page, match page, and Scores rail used by every sport.
- Deduplicate and correct moments when provider data changes; do not add push notifications specifically for achievements.

## Data and performance
- Add an additive competition field and competition-aware indexes to the existing public score, standings, and related soccer data paths, with explicit grants and row-level protections.
- Keep one `soccer` sport key and a competition registry instead of creating a separate app-level sport for every league.
- Refresh live competitions first, active seasonal competitions next, and inactive competitions less often so soccer coverage does not slow NFL/NBA/MLB/NHL/UFC updates.
- Backfill schedules in bounded batches and preserve the existing live-score priority.
- Make competition availability data-driven so inactive or unreliable tournaments can be hidden without an app update.

## Validation
- Test the complete 3-by-3 sport selector on phone widths with reordering, live counts, and accessibility labels.
- Verify at least one domestic league, one group-stage competition, one knockout tie, one women’s competition, and one international match.
- Test draws, stoppage time, postponements, extra time, aggregate ties, penalty shootouts, cards, substitutions, and stat corrections.
- Verify match cards, tables, lineups, commentary, box stats, pitch visuals, moments, team/player pages, favourites, follows, alerts, predictions, and live activities.
- Confirm soccer switching never mixes competitions and that existing sports continue refreshing and rendering normally.

## Technical details
- Add a shared soccer competition registry containing provider slug, label, short label, crest, region, type, gender, priority, season state, and supported features.
- Add nullable competition metadata to shared score/standings/play and preference paths where needed, then update query keys and unique indexes to include competition.
- Keep sport-specific parsing in shared adapters and catalogs, not duplicated route components.
- Record the competition-aware soccer architecture in the project’s technical decisions.
