# Multi-Sport LIVE ALERTS + Native Handoff

## Goal

Build one extensible live-alert system for NFL, college football, NBA, men’s and women’s college basketball, MLB, NHL, and fantasy matchups. Every alert is explicitly enabled by the user. Soccer remains out for now and can be added later through the same adapter contract.

The installed Median app will use OneSignal only. Browser VAPID, the Firebase web worker, and Median’s Firebase Messaging plugin will be removed. This phase also defines and emits the payloads the future iOS Live Activity/widget module needs, without pretending the web project can ship Swift code inside the native app bundle.

## User experience

### Scores

- Keep Scores as the existing fast sport switcher, with live, upcoming, and final games for the selected sport.
- Add an “Alert me” bell to each game card and game page. It is off until the user turns it on.
- Let each followed game choose score changes, period/inning/half changes, and final result.
- Keep team/player following separate from game alerts; selecting a favorite team does not silently enable live notifications.
- Men’s and women’s college basketball remain separate score sections and use the same opt-in alert controls.
- Unsupported future sports display “Coming soon” and are skipped safely by the worker.

### Fantasy

- Add the same “Alert me” control to the fantasy matchup page.
- Let the user choose lead changes, 3+ point swings, and final result.
- Use the existing matchup identity `(league, week, home team)` internally and deep-link to the exact matchup.

### Settings

- “Enable this device” uses `median.onesignal` in the installed app only.
- Keep the global “All notifications” switch.
- Add per-sport master switches for NFL, CFB, NBA, CBB, WCBB, MLB, and NHL.
- Add fantasy master and individual lead-change, 3+ swing, and final switches.
- Keep quiet hours.
- Make the test alert generic and send it through OneSignal.
- In a browser, explain that phone alerts are enabled from the installed app; do not offer web push registration.

## Data model

- Add a database enum for supported alert sports: `nfl`, `nba`, `mlb`, `nhl`, `ncaaf`, `ncaam`, `ncaaw`, `fantasy`. The adapter interface will still handle unknown/unavailable providers safely.
- Add a unified event-follow table with one target shape:
  - real game: `sport + external_event_id`
  - fantasy: `sport=fantasy + league_id + matchup_id`
  - alert flags: score, period, final, fantasy lead change, fantasy 3+ swing
- Add per-user sport and fantasy master preferences without disturbing existing chat, trade, waiver, draft, and news settings.
- Add latest-event snapshots and an alert-delivery log. Dedupe uniqueness will include user, sport, event, event type, and snapshot fingerprint.
- Preserve existing rows where practical by migrating current game follows into the unified model. Leave unrelated team/player follows intact.
- Keep the now-unused prior matchup-alert columns/table dormant rather than making a breaking schema deletion during a live deployment.
- Every new public table receives explicit grants, RLS, and user-scoped policies in the same migration.

## Alert engine

Create one `processLiveAlerts` pipeline with a provider registry, never sport-specific branching scattered through notification code.

```text
scheduled tick
  -> load opted-in follows for active/recent events
  -> group by sport
  -> adapter.read(event ids)
  -> normalize snapshot
  -> compare with stored snapshot
  -> create semantic events
  -> enforce user + sport + fantasy preferences
  -> claim dedupe key
  -> send OneSignal payload
  -> store latest snapshot/result
```

Normalized events:

- `score_change`
- `period_start`
- `final`
- `fantasy_lead_change`
- `fantasy_swing`

Adapters:

- NFL, CFB, NBA, CBB, WCBB, MLB, NHL read the existing `sport_games` collector, which already normalizes ESPN feeds for every supported sport.
- Fantasy reads current matchup totals from the existing league scoreboard and uses the existing win-probability/history data where useful.
- A missing adapter returns `coming_soon`; it never crashes the full worker.
- The generic worker and delivery code will not contain NFL-branded names or copy.

Detection rules:

- A score alert fires when either normalized score changes.
- A period alert fires when the period/quarter/half/inning identity advances.
- A final alert fires once when status changes to final.
- A fantasy lead alert fires when the projected/live matchup margin crosses from one side to the other.
- A fantasy swing alert fires when the projected margin changes by at least 3 points since the last stored snapshot.
- First observation establishes a baseline and sends nothing.

## OneSignal delivery

- Replace Firebase registration with `Median.onesignal.register`, `Median.onesignal.login(user id)`, `Median.onesignal.info`, foreground notification enablement, logout cleanup, and push-open handling.
- Identify users in OneSignal by their authenticated app user ID; server sends target that external ID rather than storing raw FCM tokens.
- Replace the Firebase connector sender with OneSignal’s REST API.
- Remove Firebase browser SDK usage, VAPID registration, and the Firebase messaging service worker.
- Preserve notification preference checks, quiet hours, and existing non-live notification callers behind the same provider-agnostic send function.
- OneSignal App ID and REST API key will be requested through secure project secrets after the code path is ready; they will never be committed.

Example copy:

- `LAL 112–108 BOS · Q4 2:04`
- `You 94.2, Opp 91.8 · lead change`

Deep links:

- Real games keep the app’s collision-free canonical route: `/live/:eventId?sport=:sport`. The notification payload also includes explicit `sport` and `eventId` fields for the native layer.
- Fantasy links to `/scores/:week/:homeTeamId`, with league context restored by the app.
- Push-open handling validates same-origin internal paths before navigating.

## Native Live Activity handoff

Produce a native handoff specification alongside the web implementation:

- One normalized payload contract for real games and fantasy matchups.
- Stable activity IDs, event types, timestamps, team labels/colors, score/totals, period/clock, win probability, and deep link.
- Start/update/end rules for ActivityKit and lock-screen presentation.
- OneSignal/Median bridge responsibilities versus the custom Swift extension responsibilities.
- Exact Xcode/Median capabilities required: ActivityKit, WidgetKit extension, app group if shared state is used, APNs Live Activity updates, and app-store rebuild/review.
- Failure behavior: ordinary OneSignal alert remains available if the Live Activity is unavailable.

## Validation

- Test each adapter with pregame, live score, period transition, and final snapshots.
- Test fantasy baseline, lead reversal, 3+ swing, and final transitions.
- Prove duplicate worker runs do not duplicate a user’s alert.
- Verify sport masters and fantasy toggles suppress only their intended alerts.
- Verify missing providers report “Coming soon” without stopping other sports.
- Verify Median OneSignal enable, account login/logout, generic test alert, push-open deep link, and browser no-op behavior.
- Check the Scores and fantasy matchup controls at phone width and confirm the app still builds cleanly.

## Delivery boundary

This build delivers the complete database, alert worker, OneSignal Median integration, settings, opt-in controls, deep links, and native payload/handoff specification. The actual Swift ActivityKit/WidgetKit target must be added in the Median/Xcode native project and requires a new iOS build and App Store submission.
