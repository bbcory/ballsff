# Finish push notifications

## What's done
- Firebase project created and linked via the connector (project `bb-sports-5b32d`, web push included).
- Browser SDK, background message handler (`public/firebase-messaging-sw.js`), token registration flow (`src/lib/push.ts` + server functions), `push_device_tokens` table, and a Profile push toggle all exist.

## Plan

### 1. Get the connector credentials flowing into the app
- The four public web-push variables (`VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_*`) are synced by the connector but not yet present in the app environment. Restart the dev server so Vite picks them up, and confirm the Profile push toggle reports "configured" instead of "not configured".

### 2. Test token registration
- In the preview (which runs in an iframe) the browser blocks the permission prompt by design — confirm the app shows the "open in a new tab" message.
- Register a real token by opening the app in its own tab / published URL, accepting notifications, and confirming a row lands in `push_device_tokens`.

### 3. Wire automatic alerts (the unfinished part)
- Add server-side triggers so a notification is sent when:
  - Someone replies in a chat/DM you're in (mentions and DMs highlighted)
  - A trade proposal targets your team
  - A trade you proposed is accepted/rejected/vetoed
  - A waiver claim of yours is awarded or denied
- Sends go through the Firebase gateway from server code using the linked connection; respect each user's push-enabled flag and skip self-notifications.

### 4. Report what only you can do (no code)
- True phone push on iOS/Android is configured in Median with the same Firebase project: upload your APNs key to the Firebase console and add the Firebase iOS/Android config files in Median, then rebuild the native apps. I'll give exact click-by-click steps when we get there.

## Not in scope
- No PWA work, no service worker beyond the existing Firebase messaging worker.
