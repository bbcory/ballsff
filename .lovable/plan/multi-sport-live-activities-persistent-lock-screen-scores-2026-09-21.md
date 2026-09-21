# Multi-Sport Live Activities — Persistent Lock-Screen Scores

## Goal

Build the app-side and server-side foundation for one persistent lock-screen banner that updates in place as a real game or fantasy matchup changes. This is an iOS Live Activity, not a stream of score notifications.

Supported at launch: NFL, college football, NBA, men’s and women’s college basketball, MLB, NHL, and fantasy. Soccer is deferred. Every game or fantasy matchup is manually enabled with “Alert me”; favoriting a team does not automatically start anything.

## What this build delivers

- A shared multi-sport/fantasy Live Activity model and update pipeline.
- “Alert me” controls for score games and fantasy matchups.
- Device/activity registration endpoints for the Median native module.
- OneSignal Live Activity update requests, separate from ordinary push notifications.
- Deep links and payloads for sports and fantasy.
- A precise Median/Xcode handoff for the native ActivityKit + WidgetKit work the user will complete tomorrow.

This web project cannot itself add the Swift ActivityKit target to the installed iOS bundle. The native setup is required before the banner can appear on an actual lock screen.

## User experience

### Scores

- Keep the existing Scores sport switcher and its live/upcoming/final ordering.
- Add an “Alert me” control to every game card and game page.
- Tapping it starts one Live Activity for that game after the native module is installed.
- The banner updates its score, period/inning/half, game clock/status, and final state.
- Men’s and women’s college basketball remain separate and opt-in per game.
- Unsupported future sports show “Coming soon” and never crash processing.

### Fantasy

- Add the same “Alert me” control to the fantasy matchup page.
- The banner shows both team names, live totals, projected totals or win probability, and current leader.
- It updates from the app’s own matchup totals and ends when the matchup is final.

### Settings

- “Enable Live Activities on this device” uses the Median native bridge.
- Keep existing ordinary notification settings unchanged; this feature does not send a new alert for every score.
- Add sport and fantasy Live Activity master switches.
- Show active followed games/matchups with a stop control.
- In a browser, explain that Live Activities require the installed iPhone app.

## Shared data model

- Add an extensible activity sport enum: `nfl`, `nba`, `mlb`, `nhl`, `ncaaf`, `ncaam`, `ncaaw`, `fantasy`.
- Add user activity follows:
  - real game: `user_id + sport + external_event_id`
  - fantasy: `user_id + fantasy + league_id + matchup_id`
  - status, created/ended timestamps, and last activity state
- Add native Live Activity registrations containing the user, activity ID, push-to-update token, target kind, and expiry.
- Add an idempotent update log keyed by activity and snapshot fingerprint.
- Use explicit grants, RLS, and owner-scoped policies for every new table.
- Keep existing team/player favorites and ordinary notification follows separate.

## Update engine

Create one provider registry and one `processLiveActivities` pipeline. Adding a sport means adding an adapter and enum value, not another alert system.

```text
scheduled score refresh
  -> load active Live Activities
  -> group targets by sport
  -> adapter reads current state
  -> normalize state
  -> compare snapshot fingerprint
  -> send only changed states to OneSignal Live Activities
  -> record state and end completed activities
```

Adapters:

- NFL, CFB, NBA, CBB, WCBB, MLB, and NHL use the existing normalized `sport_games` data already populated from the score feeds.
- Fantasy uses the existing league scoreboard, live projections, and win-probability calculation.
- A missing provider returns `coming_soon` and processing continues for every other sport.
- No NFL-specific terminology appears in the generic worker.

Updates are triggered from the existing live score refresh cycle rather than adding another always-running poller. Fantasy updates join the existing fantasy live refresh/win-history cycle. Duplicate snapshots do not produce updates.

## Live Activity payload

Every update uses one normalized contract:

- activity ID and timestamp
- sport and event/matchup identity
- home/away or you/opponent names, abbreviations, and colors
- current scores/totals
- period/inning/half and clock/status
- fantasy projections and win probability when applicable
- state: `live`, `final`, `delayed`, or `unavailable`
- deep link
- stale date and dismissal date

Deep links:

- Real games: `/live/:eventId?sport=:sport`
- Fantasy: `/scores/:week/:homeTeamId`, restoring the saved league context

The native module starts, updates, and ends one activity using its stable activity ID. A score change modifies that same lock-screen banner rather than creating another notification.

## OneSignal and Median handoff

### Web/server work here

- Register and revoke Live Activity push tokens securely for the signed-in user.
- Send ActivityKit update/end payloads through OneSignal’s Live Activities API.
- Store OneSignal credentials only as secure runtime secrets.
- Validate ownership and activity identity before accepting native registrations.
- Keep ordinary push delivery independent; do not replace or duplicate existing score notifications in this scope.

### Native work tomorrow

Provide the exact implementation checklist and payload examples for:

- ActivityKit `ActivityAttributes` and `ContentState`
- WidgetKit lock-screen/Dynamic Island layouts
- push-to-update token capture and registration with this app
- Median custom native plugin bridge methods: start, stop, status, and token callback
- deep-link handling
- app capabilities, provisioning, testing, rebuild, and App Store submission

The banner cannot be tested on a real lock screen until that native module is included in a new Median iOS build.

## Validation

- Test normalized states for pregame, live, period change, score change, and final across every supported sport.
- Test fantasy baseline, lead change, projection change, and final.
- Prove repeated refreshes with the same snapshot send no update.
- Prove one followed event maps to one persistent activity.
- Prove stopping an activity prevents further updates.
- Verify a missing adapter reports “Coming soon” without affecting other sports.
- Verify all deep links open the exact game or fantasy matchup.
- Verify the app builds cleanly and the controls fit phone width.

## Required external setup

Before server updates can reach the native Live Activity, OneSignal must be configured with the app’s iOS credentials and the project needs its OneSignal App ID and REST API key stored securely. The native Median/Xcode build must also include the ActivityKit/WidgetKit module and required capabilities.
