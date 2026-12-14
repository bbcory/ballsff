# Moving the phone apps from Median to Capacitor — plan

Written Dec 14, 2026 as part of the speed pass (Phase 6). **This is a plan only. Nothing in the app was changed for it.** Plain words first; the technical notes are for whoever builds it.

## The short version

Today the iPhone and Android apps are a Median shell: a native app whose one job is to open bbsports.app in a web view. Every launch downloads the page from the server, and on the iPhone the shell cannot run the app worker, so it leans on the phone's ordinary web cache for the code files.

Capacitor is the same idea (a native shell around the web app) with one big difference: **the app's code can ship inside the app itself.** A launch then reads the code from the phone's storage with no network at all, and only the data comes over the air. That is the single biggest speed gain still on the table after this pass, and it is the reason to consider the move.

It is a real project, not a switch. Rough size: 3 to 5 weeks of focused work, most of it in three places: making the app start without the server drawing the first page, moving push notifications, and getting through App Store review again under a new build. My recommendation is at the bottom.

## What changes for people using the app

- Launch: the splash and first screen come from the phone. On weak signal the app still opens at full speed and shows the saved screens (this pass's "keep saved screens" work is what makes that useful), then fills in fresh data.
- Offline: the app opens and shows the last saved screens instead of a blank page.
- Everything else looks and works the same. Same screens, same account, same leagues.

## What changes for you

- **Publishing.** Today: Publish in Lovable and every phone has it on the next launch. With Capacitor there are two kinds of change:
  - Web-layer changes (almost everything we do: screens, scoring, fixes). These go out with an over-the-air update service, the same day, no App Store review. See "Updates without review" below.
  - Native changes (a new plugin, a new permission, a new app icon, a Capacitor upgrade). These need a new build uploaded to the App Store and Play Store and a review, like now with Median when the shell itself changes.
- **Accounts and cost.** You keep your Apple Developer and Google Play accounts. Median's subscription goes away. An over-the-air update service costs money (Capgo and Capawesome Cloud both have paid plans; pricing has to be checked at the time). Building the iPhone app needs a Mac or a cloud build service.
- **The website keeps working exactly as it does now.** bbsports.app stays on Lovable. The phone apps become a second way the same code is delivered.

## The hard part: the app is server-drawn today

BB Sports is built on TanStack Start. When a phone asks for a page, the server (a Cloudflare Worker) draws the HTML and sends it. A Capacitor app that carries its code on the phone has no server to draw that first page; it needs a plain `index.html` plus the JavaScript files, and the app draws itself on the phone.

Good news found during this pass: **the server draws almost nothing.** It does not know who is signed in (the login lives on the phone), so it sends the splash and no data. The app already does all real work on the phone. So the job is "produce a build with a static start page", not "rewrite the app".

What that involves:

1. **A second build output for the phone ("SPA mode").** TanStack Start can build a client-only shell: a static `index.html` that loads the same JavaScript. The website keeps its normal server build. Both come from the same source.
2. **Server functions must be called by full address.** Every data call in the app goes through `createServerFn`, which today posts to the same site the page came from. Inside Capacitor the page comes from `capacitor://localhost` (iPhone) or `https://localhost` (Android), so those calls must be pointed at `https://bbsports.app`. That is one setting plus:
   - **CORS on the server**: the Worker must accept requests from the two Capacitor origins (and only those, plus the site itself).
   - **Login headers**: the app already sends the Supabase login as a header on server calls (the auth attacher), not as a cookie, which is what makes this workable. Anything that still relies on a same-site cookie has to be found and moved. The ESPN-link flow and the invite/referral capture need a check.
3. **Supabase from the phone origin.** Add the Capacitor origins to the allowed redirect list. Email links (confirm, reset password, magic link) must open the app: they go to bbsports.app and Universal Links / App Links hand them to the app (the `apple-app-site-association` file is already in place).
4. **Things that assume "the page came from bbsports.app".** Share links, the canvas image exports (CORS-safe image cache), `location.origin` used to build links, the stale-build check (it fetches `/` and compares script names: in Capacitor that job belongs to the update service instead), the app worker (not used inside Capacitor at all: the code is already on the phone).
5. **Public pages and search engines** are not affected: the website keeps server-drawing.

Risk here: medium. The unknown is how cleanly the current TanStack Start version (a beta Nitro build, per the project notes) produces the client-only shell. That gets tested first, before anything else is built (see the order of work).

## Updates without review

Apple and Google both allow an app to download new JavaScript, HTML and CSS for its web view, as long as the update does not change what the app is for and does not download native code. That is how every Capacitor live-update service works, and it is the same rule that lets a Median app show a changed website today.

How it works: the app ships with a copy of the web build. On launch it asks the update service "is there a newer bundle?", downloads it in the background, and uses it on the next launch (or right away, by choice). A bad bundle can be rolled back from the service's dashboard, and the plugins fall back to the last good bundle on their own if a new one fails to start.

Options:

| Option | What it is | Notes |
|---|---|---|
| **Capgo** (`@capgo/capacitor-updater`) | Hosted update service, open-source plugin | Channels (e.g. "admin first", then everyone), rollback, can be self-hosted later. My pick. |
| **Capawesome Cloud** live updates | Hosted update service | Similar feature set; code signing of bundles. |
| Loading bbsports.app directly (`server.url`) | The Capacitor shell just opens the website, like Median does | No speed gain at all, and Capacitor's own docs say it is not meant for production. Not worth migrating for. |

Fit with how you work: "Publish in Lovable" stays the way the website updates. The phone bundle would be pushed by a GitHub job on the same commit, first to an **admin-only channel** (the same idea as this pass's admin-only switches), then promoted to everyone. That keeps "test it on my phone first" as a built-in step.

What must NOT go out over the air: anything that needs a new native plugin or permission, and anything that changes what Points or Cards can do in a way App Review would see as a different app. Those go through a store build.

## Median features in use today, and what replaces each

Found by reading the code (`src/lib/median-native.ts`, `src/lib/push.ts`, `src/lib/haptics.ts`, `src/components/median-native.tsx`):

| Today (Median) | What the app uses it for | Capacitor replacement | Effort |
|---|---|---|---|
| `median.statusbar.set({ overlay })`, Android full screen | Edge-to-edge screen, content under the notch | `@capacitor/status-bar` + the safe-area CSS the app already has | Small |
| Detecting "am I in the app" (`isNativeApp`, `html.median-native` class) | Layout tweaks, tab haptics, hiding the get-the-app banner | `Capacitor.isNativePlatform()`; keep one helper so the rest of the code doesn't care which shell it is in | Small |
| `median.haptics` | Taps on tabs, packs, lineup moves, trades | `@capacitor/haptics` behind the same `haptic()` helper | Small |
| Save image to Photos | Card images, trade cards, wrapped story | `@capacitor/filesystem` + a media plugin, or the share sheet | Small to medium |
| Native share | Share buttons | `@capacitor/share` | Small |
| Firebase Messaging bridge (push token, permission) | All push notifications | `@capacitor-firebase/messaging` (or `@capacitor/push-notifications`) | **Medium, see below** |
| Keyboard / form screen mode switching | Stops the layout jumping when typing | `@capacitor/keyboard` | Small |
| Universal Links (`apple-app-site-association`) | Links open the app | Same file, new app ID inside it if the bundle ID changes; `@capacitor/app` for the open-URL event | Small |
| Swipe back | Our own code (`SwipeBackNavigator`) | No change | None |
| Live Activities (planned, see `median-live-activities-handoff.md`) | Lock-screen scores | Native Swift extension either way; the JavaScript bridge is a small custom Capacitor plugin instead of a Median one | Same work as under Median |
| In-app sign-in | Email + password in the web view | No change | None |

Nothing in use today lacks a Capacitor equivalent.

## Push notifications: the part people would notice if it went wrong

Today a phone registers with Firebase through Median's bridge and the app saves that token (`registerPushToken`). After the move:

- **Android**: same Firebase project, same sender. If the app keeps the same package name and signing key, it installs as an update and tokens are simply re-registered on first launch.
- **iPhone**: the token type depends on the plugin setup. Using Firebase Messaging on both platforms keeps the server code (`push.server.ts`) unchanged: it keeps sending to FCM tokens. The APNs key is already uploaded to Firebase for the current app; it stays valid as long as the bundle ID stays the same.
- **Keep the same bundle ID and package name** so the Capacitor build ships as an update to the existing app, not a new listing. People keep the app, their login (stored in the web view's storage; this needs a test, see risks) and their notification permission.
- On first launch of the new build the app re-registers the token and replaces the old one for that device. Old tokens that stop working are already cleaned up by the server when FCM rejects them.
- The notification settings screen, categories and the `notify()` path do not change.

## App Store and Play Store side

- Same listing, same bundle ID, new build. App Review looks at it like any update. Apple's "minimum functionality" rule (4.2) is about apps that are only a website; BB Sports already passes that as a Median app, and shipping the code inside the app with native push, haptics and Live Activities is a stronger position, not a weaker one.
- Privacy labels and the privacy manifest need a fresh pass because the list of bundled SDKs changes (Median's out, Capacitor plugins and the update plugin in). If an update service is added, it is a new place data goes (device ID, app version): `privacy.tsx`, `terms.tsx` and the dates in `app-config.ts` get updated, per the project rule.
- Review notes should say plainly that the app updates its web layer over the air and does not change its purpose that way.
- Android: Play requires the current target API level; Capacitor's current major handles that. Keep the existing signing key (Play App Signing makes this straightforward).
- Median currently builds and signs the apps. You would need the signing certificates and keys exported from, or re-created outside, Median. **Ask Median for these before cancelling anything.**

## Risks

| Risk | How likely | What limits it |
|---|---|---|
| TanStack Start's client-only build has gaps on this version | Medium | Step 1 of the work is a two-day spike that answers this before any other time is spent |
| People get signed out by the update (web view storage does not carry over between Median's web view and Capacitor's) | Medium on iPhone. The storage is tied to the origin, and the origin changes from bbsports.app to capacitor://localhost | Test on a real phone early. If it does not carry over, the first launch of the new build shows the sign-in screen once. Tell people ahead of time; never auto-sign-out otherwise |
| A bad over-the-air bundle | Low | Admin-only channel first, automatic rollback, dashboard rollback |
| Two delivery paths drifting apart (website vs phone bundle) | Medium | One GitHub job builds both from the same commit; the admin readout shows the bundle version |
| Review delay or rejection on the first Capacitor build | Low to medium | Keep the Median build live until the new one is approved; nothing is switched off first |
| Server calls blocked by CORS in some corner (image export, uploads) | Medium | A checklist run of every server function family from the phone origin during the spike |
| Saved screens and saved login are per-origin, so they start empty once | Certain, one time | Expected; fills back in on first use |

## Order of work

1. **Spike (2 days).** Build the client-only shell, load it in a bare Capacitor iOS project, point server functions at bbsports.app with CORS open for that origin on a test deployment, sign in, open My Team and Live. Answer: does it work, and does the login survive? Stop here if the answer is no.
2. **Shell and plugins (about a week).** Status bar, safe areas, keyboard, haptics, share, save image, deep links. One `native.ts` helper that hides whether the shell is Median or Capacitor, so both keep working during the change-over.
3. **Push (about a week, including real-device testing on both platforms).**
4. **Update service (2 to 3 days).** Admin-only channel, rollback tested on purpose.
5. **GitHub build job** that makes the website build and the phone bundle from the same commit.
6. **TestFlight / internal testing track** with you and a few league mates for at least a full NFL week, including a Sunday.
7. **Store submission**, Median build still live. Switch over when approved. Keep Median for one more billing period as the fallback.
8. Live Activities afterwards, as its own piece of native work.

Total: 3 to 5 weeks of work, plus review time. None of it should overlap the fantasy playoffs or draft season.

## A longer-term note: React Native / Expo

Capacitor keeps the app as a web app in a native wrapper. React Native (with Expo) is a different thing: the screens are drawn with native components, which is where the last bit of "this is a real app" feel comes from (scrolling, gestures, transitions, lists with thousands of rows).

It is also a rewrite of every screen. The data layer, the pure maths in `src/lib` and the server would carry over; the 700-odd screen and component files would not. For BB Sports that is many months, and you would then have two apps to keep in step (web and native) for every feature.

Where it could make sense later: one or two screens where the web view is the limit, such as the live game screen or the draft room, built natively and embedded, with everything else staying web. Expo supports that kind of mixed app. I would not start there. Capacitor first; measure; only then decide whether any single screen is worth building natively.

## Recommendation

Do it, but not now. The changes in this speed pass (smaller startup code, opening from the saved sign-in, saved screens that survive a Publish) should be measured on your phone first: they may get launch to where it feels instant on good signal. What they cannot fix is the network trip for the page and code on weak signal, and that is exactly what Capacitor removes. If weak-signal launches are still the complaint after this pass is switched on for everyone, run the two-day spike in the offseason (after the Super Bowl, before draft prep) and decide from its result.
