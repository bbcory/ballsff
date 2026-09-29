# Complete live scores rework and reliability fixes

## Direction locked in
- Keep BB Sports’ compact dark-blue identity; use the selected **Modern broadcast navy** direction for play cards.
- Scores opens as the **full day’s schedule**, grouped **Live / Upcoming / Final**.
- Score cards stay compact and open the game for deeper detail; no inline expansion.
- Live games receive stronger emphasis, while spacing and section rhythm improve across the page.
- The game screen leads with the **live situation**. Score, clock, possession, and sport-specific situation remain visible while scrolling.
- Pregame, live, and final games become distinct experiences.
- Follow, Alert me, and Live Activity move into one compact actions menu.
- No odds, betting, casino, or prediction content.

## 1. Rebuild the Scores schedule
- Replace the single mixed grid with clearly labeled Live, Upcoming, and Final groups.
- Keep chronological order inside each group and preserve favorite-team priority without hiding the day’s full schedule.
- Refine compact game cards around team identity, score/status, one key situation line, and one meaningful performer or recent event.
- Give live games a restrained pulse, stronger status treatment, and clearer current situation without making cards taller or busier.
- Improve the date rail, filters, loading states, empty states, and low-game-day transitions so the page has a deliberate visual rhythm.
- Preserve UFC cards, soccer competition separation, college filters, standings, stats, brackets, and quiet-day category leaders.

## 2. Make each game state purpose-built
### Pregame
- Lead with start time, venue/broadcast, likely starters, weather when relevant, injury availability, recent form, season series, and players to watch.
- Organize this into a concise matchup overview instead of a long stack of disconnected sections.

### Live
- Build a compact sticky game strip containing score, clock, possession, and the sport-specific situation.
- Keep the existing football field, basketball court, baseball tracker, hockey rink, soccer view, and UFC fight center, while making their hierarchy and controls consistent.
- Move secondary actions into one menu and remove duplicate status/refresh controls.

### Final
- Lead with a short recap: decisive moment, top performers, team comparison, momentum, and key plays.
- Make Every / Recent / Key meaningfully distinct for completed games.

## 3. Redesign the all-sports play feed
- Use the selected play-card structure: narrow game-context header, large result headline, player/team visual, supporting player detail, and a compact result/impact footer.
- Football cards prioritize yards/result, game time, score at the moment, down and distance, field position, first down/turnover/scoring result, and available impact data.
- Basketball prioritizes shot result and value, clock/score, shooter, assist, shot distance/location, and lead-change impact.
- Baseball prioritizes plate result, inning/count, runners/outs, pitcher/batter, exit or pitch detail when available, and runs added.
- Hockey prioritizes shot/goal/save, period/clock, strength state, shooter/goalie, shot location, and score impact.
- Soccer prioritizes goal/save/card/substitution, match minute, score state, player context, and match impact.
- UFC prioritizes round/clock, action or finish, fighter, method, and fight-state context when the feed supplies it.
- Major moments may open by default; routine events show a clean summary and expand for the complete source description.
- Insert small contextual insight cards only when justified: turning point, player trend, team-control comparison, or what each side needs next.

## 4. Fix weekly player rankings
- Add the missing Tuesday 6:00 AM New York scheduled run through the existing protected job system.
- Build the current week immediately so “This week” is populated now rather than waiting until Tuesday.
- Keep rest-of-season rankings unchanged and separately labeled.
- Show the ranked week and last update time; replace the misleading empty message with a useful unavailable/stale state if a future run fails.
- Verify the saved rows and the home-screen switch from end to end.

## 5. Repair game-specific notifications
- Replace the NFL-only alert dispatcher with one sport-aware path for NFL, college football, NBA, college basketball, MLB, NHL, and soccer while preserving competition separation.
- Evaluate alerts from the shared live-score/game-play data instead of the fantasy football week alone.
- Match each sport’s selectable events to actual feed events and preserve per-game choices.
- Do not mark an alert as delivered until a notification send succeeds; failed sends remain retryable without creating duplicates.
- Respect global notification settings and quiet hours, but make the game menu show when phone permission or device registration is missing.
- Add delivery telemetry for saved subscriptions, matched events, attempted recipients, sent notifications, and failures so missed alerts are diagnosable.
- Keep UFC alerts limited to event states the feed can reliably provide.

## 6. Verification
- Test the schedule and pregame/live/final screens with representative games from every sport.
- Test compact phone layouts, sticky content, long team/player names, and reduced motion.
- Verify Every / Recent / Key, game swiping, player/team links, score freshness, and no layout overlap.
- Run a controlled weekly-ranking rebuild and confirm rows render.
- Run alert matching for each sport plus one real push-delivery test to a registered device path; confirm retries and deduplication.
- Confirm the app builds cleanly and leaves all existing fantasy routes and sport-specific data isolation intact.

## Technical details
- Reuse the shared score/game queries and shared components; sport differences remain adapters/data rules, not duplicate pages.
- Scheduled work continues through `requireJobToken` + `runJob`; live-score fast paths remain single-pass with no wait loops.
- Database changes include explicit grants and row-level security where applicable.
- The uploaded screenshot is a design reference only and will not be embedded in the app.
