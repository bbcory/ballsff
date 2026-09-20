# Lock Screen Scores — Two Tracks

Goal: your fantasy matchup score and live game scores visible on your iPhone lock screen. There is no pure-web way to draw a real lock screen widget — Apple requires native code in the app bundle. So there are two tracks, and they are not mutually exclusive: Track A ships soon and works everywhere; Track B is the "real" widget and requires native work in the Median app.

## Track A — Live lock screen score alerts (built here, no app rebuild)

Use the existing push system (device tokens, preference categories, quiet hours all exist) to keep a score notification living on the lock screen during games.

- **Matchup score alerts**: during live fantasy windows, send a notification when your matchup state meaningfully changes — you take the lead, lose it, win chance swings 15%+, a starter goes off or busts. Throttled (max ~1 per 10 min per user) so it informs without spamming. On iPhone these stack on the lock screen; tapping opens the matchup screen via the existing deep-link `path`.
- **Followed-game score alerts**: new `game_alerts` usage — quarter/half/period end and final score notifications for games/teams the user follows, reusing the follow system from the Scores section.
- **Settings**: two new toggles on the notifications settings page ("Matchup swings", "Followed game scores") with sensible defaults, respecting quiet hours like everything else.
- **Server work**: new `score-alerts.server.ts` that the existing live refresh and win-history cron ticks call after recomputing scores; compares against the last alerted state (small table or JSON column) to decide whether an alert is warranted.

**What you get**: lock screen shows your score and key swings while you watch games, on any iPhone/Android running the current app or even the website. **Limit**: iOS cannot update one notification in place without native code, so these arrive as a small stream of notifications rather than one always-current widget.

## Track B — True iOS lock screen widgets + Live Activities (native, via Median)

The real thing: a WidgetKit lock screen widget (score under the clock) and a Live Activity (the Dynamic Island / lock screen banner that updates in place during games). What it takes:

1. **Custom Median native plugin** — Median supports custom native development on top of their wrapper. A small Swift module is added to the iOS build: an ActivityKit Live Activity + a WidgetKit extension that reads a shared app group.
2. **Push-to-update plumbing** — Live Activities update via special APNs push tokens. Your existing FCM connector does not send these; the server needs an APNs (or Firebase Live Activity) channel for activity update pushes. A new table stores per-activity push tokens; the score cron tick sends updates when matchup/followed-game scores change.
3. **App store rebuild + review** — the widget ships inside the app, so it requires a new Median build, new App Store submission, and review (a few days typically).
4. **Content**: matchup widget (your score, their score, win chance bar, matching the in-app blue/red style) and a followed-games Live Activity.

**Effort/risk**: this is a native iOS project (days of Swift work plus the Median custom-plugin process and app review), not something I can fully build from this web codebase — I can build everything server-side (tokens, update triggers, payload formats) and hand a precise spec for the Swift side, but the Swift module itself is written in the Median/Xcode environment.

## Recommendation

Ship **Track A now** (entirely in this codebase), and treat **Track B** as a follow-up once you see whether the lock screen alerts scratch the itch. Track A's server plumbing (who to alert, when, throttling, preferences) is exactly what Track B's update pushes would reuse.

## Technical details (Track A scope)

- New: `src/lib/score-alerts.server.ts` (swing detection + throttling), `matchup_alert_state` table (league_id, week, team_id, last_win_pct, last_margin, last_alerted_at; RLS member-read, service-role write, GRANTs), two new `NotifyCategory` values with settings UI toggles, cron hook into the existing live refresh + win-history ticks.
- Reused: `sendPushToUsers`, `notification_preferences` + quiet hours, follow data, deep-link `path` payload, existing `game_alerts` category.
- iOS notification grouping via a thread-id so alerts stack neatly per matchup.
