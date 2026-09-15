# Finish push notifications + settings

## Already done
Firebase project `bb-sports-5b32d` is created and now linked through the secure connector, including web push. The app already has the messaging worker, token registration, a `push_device_tokens` table, and a push toggle on Profile.

## 1. Turn the credentials on
Restart the app so it picks up the newly linked Firebase values, then confirm the push toggle reports "ready" instead of "not configured". Inside the Lovable preview the browser blocks permission prompts, so the real check is opening the app in its own tab and accepting notifications — a device row should appear.

## 2. Notification events (the standard fantasy set)
Send an alert when:
- Someone posts in league chat, plus a stronger alert for direct messages and @mentions
- A trade is proposed to you, and when your trade is accepted, rejected, or vetoed
- A waiver claim of yours is awarded or lost
- Your player's injury/news status changes (out, questionable, etc.)
- A player on your roster or watchlist is dropped/added by someone else
- Your draft pick is coming up (on the clock, and one pick away)
- Weekly lineup reminder before the first game, if you have an empty slot, a bye-week starter, or an inactive starter
- Final score posted for your matchup
- Commissioner announcements

Each sends only to relevant users, never to the person who caused it, and respects the per-user settings below.

## 3. Notification settings screen
A dedicated screen where each of the categories above can be switched on or off individually, with:
- A master on/off for push
- Per-category toggles grouped as Chat, Trades, Waivers, Players, Draft, Matchups, League
- Quiet hours (no pushes between chosen times, still shown in-app)
- Device list showing where push is registered, with the ability to remove a device
Defaults: everything on except the chattiest one (general league chat), which defaults to mentions-only.

## 4. Full user settings screen
A proper Settings hub reachable from Profile, covering:
- Account: display name, email, password change, sign out, delete account request
- Profile: avatar, team name/logo for the active league
- Notifications: links to the screen above
- Preferences: default league, theme, score-format details, remember-me
- Legal: privacy, terms, support links, app version

## 5. What only you can do afterwards
Real phone alerts on iOS/Android are finished in Median: upload your Apple push key to Firebase, add the Firebase config files to Median, rebuild the apps. I'll give exact steps once the in-app side is live.

## Technical notes
- New tables: `notification_preferences` (per user, per category, quiet hours) and reuse of `push_device_tokens`.
- Sends go through the Firebase connector gateway from server code only; a shared `sendPush(userIds, payload)` helper fans out, filters by preference, and prunes dead tokens.
- Event hooks live in the existing chat, trade, waiver, draft, and scoring server modules — no new polling loops.
- No PWA, no extra service worker beyond the existing Firebase messaging one.
