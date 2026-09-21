# BB Sports — Median iOS Live Activities handoff

## Delivery boundary

The web app owns opt-in follows, normalized score states, update deduplication, and OneSignal update requests. The Median iOS project must add an ActivityKit/WidgetKit extension before a persistent lock-screen banner can render.

## Native data model

Create `BBSportsActivityAttributes: ActivityAttributes` with immutable fields:

- `followId: String`
- `sport: String`
- `targetId: String`
- `homeName`, `homeCode`, `homeColor: String`
- `awayName`, `awayCode`, `awayColor: String`
- `deepLink: String`

Its `ContentState` mirrors the mutable server state:

- `homeScore`, `awayScore: Double`
- `homeProjected`, `awayProjected`, `homeWinPct: Double?`
- `period`, `clock`, `detail`, `status: String`
- `updatedAt: String`

Use `stale-date` and `dismissal-date` from the APNs/OneSignal update payload. End the activity when `status == "final"`.

## JavaScript bridge contract

Expose these methods under `window.Median.liveActivities`:

- `start({ followId, sport, targetId, deepLink })`
- `stop({ followId })`
- `status({ followId })`

The web app also emits `bb-live-activity-start` and `bb-live-activity-stop` DOM events with the same payloads, allowing a Median custom bridge script to subscribe without changing the UI.
After receiving an ActivityKit token, the bridge dispatches `bb-live-activity-token` with `{ followId, activityId, pushToken, expiresAt? }`; the signed-in web layer persists it securely.

Initialize OneSignal with `OneSignal.LiveActivities.setup(BBSportsActivityAttributes.self)`. After `Activity.request(...)`, observe `activity.pushTokenUpdates`. For every token, associate the unique per-user follow ID with OneSignal and register the same values with the app:

```swift
OneSignal.LiveActivities.enter(followId, withToken: token)
```

Then send the lowercase hexadecimal token to the authenticated server function `registerLiveActivity` with:

```json
{
  "followId": "database follow UUID",
  "activityId": "ActivityKit activity.id",
  "pushToken": "hex push-to-update token",
  "expiresAt": "optional ISO timestamp"
}
```

Never send the normal app/device push token here. This must be the ActivityKit push-to-update token for that specific activity.
The `activityId` sent to the app and to `OneSignal.LiveActivities.enter` must be the unique follow ID; never share one event-level ID across users.

## Widget layout

Lock screen: one compact horizontal score surface with away and home abbreviations, scores, current period/clock, and a small live indicator. Fantasy adds projected totals and the tracked user's win probability. Dynamic Island compact regions show both scores; expanded presentation adds period/clock or fantasy projection.

Use system background/tint APIs, Dynamic Type, and `activityBackgroundTint`; do not hardcode a light appearance. The deep link uses `widgetURL`.

## Xcode / Median checklist

1. Minimum iOS 16.1; use iOS 17.2+ if remote push-to-start is later added.
2. Add a Widget Extension with Live Activity support.
3. Add `NSSupportsLiveActivities = YES` to the app target Info.plist.
4. Enable Push Notifications for the app identifier and provisioning profile.
5. Add the OneSignal Notification Service Extension already required by the installed SDK, if absent.
6. Configure the OneSignal iOS app with the production APNs key/team/bundle IDs.
7. Add the custom Median bridge methods above to the main app target.
8. Test on a physical iPhone; Simulator and browser preview are not release verification.
9. Create a new Median iOS build, upload through App Store Connect, and submit the update.

Routine updates use OneSignal priority 5 so they do not exhaust Apple's high-priority update budget. Server updates call `POST /apps/{app_id}/live_activities/{activity_id}/notifications`; an `end` is terminal and is never retried after success.

## Update behavior

One followed event maps to one ActivityKit `activity.id`. Scores update that same activity. The app does not create a new user-visible notification per score. Duplicate normalized snapshots are discarded server-side. Final states end the activity with a delayed dismissal so the final remains briefly visible.

## Test sequence

1. Open a game or fantasy matchup and tap Alert me.
2. Confirm the server follow exists.
3. Confirm ActivityKit starts and its push-to-update token registers.
4. Change a test score; invoke the existing score refresh hook.
5. Confirm the same lock-screen banner updates, with no new notification stacked.
6. Mark final and confirm the activity ends and dismisses on schedule.
7. Repeat for football, basketball, baseball, hockey, and fantasy payloads.
