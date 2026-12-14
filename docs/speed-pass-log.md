# Speed & native-feel pass — log

Started Dec 14, 2026. One section per phase, with before/after numbers. Plain words; the code notes live in `src/lib/AGENTS.md`.

How numbers here were taken: the "Bundle report" job on GitHub builds the app exactly like a Publish and runs `scripts/bundle-report.mjs`. There is no phone or browser in this build session, so there are **no Lighthouse numbers**; real-phone numbers come from the Site Admin speed readout (see the end of this file).

## Baseline (before any change)

Cory's iPhone, iOS app, 1–2 bars: launch 2.07 s, 2.12 s, 0.57 s, 1.88 s. "Launch" there meant "the app's code is running", not "you can see your screen".

Build (commit f7b3fb51):

| What | Files | Raw | Gzipped |
|---|---|---|---|
| All JavaScript | 794 | 9,701 KB | 3,082 KB |
| All CSS (one file) | 1 | 537 KB | 77 KB |
| **Startup code** (the entry file plus everything it pulls in before it can run) | **270** | **2,959 KB** | **927 KB** |
| The entry file alone | 1 | 786 KB | 221 KB |

Biggest things inside the startup code that the first screen does not need:

| Size (raw) | What | Why it loads at launch |
|---|---|---|
| 355 KB + 38 KB | Charts library (recharts) | the Lab Trends screen's address check imports a list from a file that also draws charts |
| 264 KB + 81 KB + 53 KB + 19 KB | Player Cards art, sounds, pack and box opening, shop | the launch pop-up, gift-box pop-up and share sheet are mounted on every screen and import them directly |
| 125 KB + 39 KB + 21 KB | Lab screens (player sheet, boards, injury detail) | same chain as the charts |
| 64 KB + 43 KB | Prospects screen and drag-and-drop library | the Trades screen's address check imports a list from the scouting hub file |
| 38 KB | Site Admin shell and admin search list | the admin "find" box is mounted on every screen |
| 50 KB of source | The whole What's New history | the What's New pop-up is mounted on every screen |

Chunks over 50 KB (raw / gzip), `[S]` = in the startup code: index 786/221 [S] · three.module 720/181 · generateCategoricalChart 355/94 [S] · body-3d 321/101 · store 288/101 · card-sound3 264/82 [S] · rebuild._slot 210/52 · client (Supabase) 207/53 [S] · live._gameId 178/50 · cards 159/40 · room-textures 126/39 · lab-ui 125/35 [S] · graphic-builder 107/32 · trades 107/28 · admin_.trade-lab 105/28 · roster 91/24 · _league 86/23 · box-opening 81/25 [S] · content-calendar 70/22 · admin 68/19 · live.index 65/17 · prospects-screen 64/17 [S] · dynasty 62/15 · play-row 60/19 · app-top-bar 56/16 [S] · types (zod) 56/13 [S] · top-pulls 54/14 [S] · commish 50/12.

15 heaviest libraries (original source size): three 2,130 KB (Cards rooms, body map: not in startup) · @react-three/fiber 706 (not in startup) · recharts 659 (**in startup**) · react-dom 533 (startup, needed) · @supabase/auth-js 413 (startup, needed) · three-stdlib 254 · @tanstack/router-core 162 (needed) · lucide-react 158 · lodash 151 (**in startup**, comes with recharts) · zod 146 (startup) · @supabase/storage-js 107 · seroval 106 · @supabase/postgrest-js 104 · tailwind-merge 103 · @dnd-kit/core 102 (**in startup**).

three.js, firebase, Games and Rebuild code are already out of the startup code. recharts, card rendering and drag-and-drop are not.

What loads before the first screen can show (from reading the code):

1. The page itself. The server only draws the splash: it does not know who is signed in (the login lives on the phone), so it reads no data.
2. One CSS file (537 KB raw / 77 KB gzipped) and the Google Fonts stylesheet from another site (5 families), both blocking the first paint.
3. 270 JavaScript files (above).
4. Then, with the app already running and the splash still up: restore the saved login (can be a network call when the token needs renewing), then **two database reads (profile and roles) that the splash waits for** (capped at 6 s).
5. Only then do screens mount and ask for their data: my leagues, the active league, my matchup, plus about ten always-on checks (gift box, launch pop-up, what's new, draft watchers, finale, bracket promo, notification banner, design mode, fantasy pulse).

## Phase 0 — a readout that can be trusted

Findings:

- **The "0/249 code on phone" reading was wrong.** The readout only counted a file as "from the phone" when the browser reported `transferSize === 0` with a body size. Chrome reports that; the iPhone web view does not reliably fill those sizes in, so every file read as "not from the phone". The count also stopped near 250 because browsers only remember timings for 250 files unless asked, and the app loads about that many.
- **The old "launch" number stopped too early.** It was taken when the app's code started running. The splash stays up after that until the saved login and the profile read come back, and the first screen's data comes after that. So the real wait to a usable screen was longer than 2 s.
- **The server does very little** for the first page (no sign-in, no data). What it costs is the network trip plus the Worker starting. The page now carries a `Server-Timing` header so the readout can show how much of the "server" wait was the server itself.

Changes:

- `src/lib/launch-speed.ts` (pure, tested): where a code file came from (sizes when the browser gives them, timing when it doesn't, "unknown" when neither settles it), cold start vs reload vs back, launch steps, last-10 history and median.
- The readout (`components/app-worker.tsx`) now shows: cold start or reload · server → code → paint → app → signed in → data · code on phone at launch · the biggest wait · the middle of the last 10 launches. Tap it for the list. Still admin-only and device-only.
- The timing memory is raised to 3,000 files before anything loads.
- `src/server.ts` adds `Server-Timing: render, boot` to pages.

### Plan changes after Phase 0

The order is now **1 → 2 → 3 → 5 → 4 → 6**, and Phase 2 is the main event:

- Phase 2 moved up in weight. The startup code is 270 files and 927 KB gzipped, a third of it for screens nobody has opened, and even when every file comes from the phone's own cache the phone still has to read and run all of it. On top of that the splash waits on two network reads that a saved copy of the profile can replace.
- Phase 4 (app worker) moved behind Phase 5. `/assets/*` is already served "keep for a year", so the phone's normal cache should already be holding the code; the new readout will confirm that on the real phone. The worker cannot run in the iOS app as it is configured today (see Phase 4), so it only helps the websites.

## Phase 1 — saved screens survive a Publish

Before: every saved screen was tied to the exact build that saved it. Each Publish threw all of them away, so the first open after any Publish was loading screens for everyone.

After (with the switch on):

- A saved screen is kept across a Publish and only dropped when **the shape of its data** changed. Each family of saved screens (`engine`, `lab`, `cards`) has a version number in `SHAPE_VERSIONS` in `src/lib/persist-cache.ts`. The one rule, written at the top of that file and in `src/lib/AGENTS.md`: *if you change what a saved query returns, bump that family's number.*
- Safety net for a missed bump: every restored copy is marked "unconfirmed" until the server has answered for it. If a screen crashes while it is showing an unconfirmed copy, the error screen drops those copies and loads fresh, on its own, once (`recoverFromSavedCopy`, wired in `components/app-error.tsx`).
- Restored entries are checked before use (a real key, a real time, real data). Anything half-written is skipped.
- Kept exactly as before: the owner check (never another account's data), the 3-day maximum age, the never-save list (live, draft, chat, waivers, trades, admin and the rest), the IndexedDB store for big entries, and "restored copies count as old, so the screen always re-checks with the server".
- The restore now runs before the first screen draws instead of just after, so the saved copy is what the first paint shows.
- Allowlist review: added the free-pack badge and breaking news (both on the first screen). Left out on purpose: league membership/roles and the Points balance, which must never show an old value.

Switch: **Speed: keep saved screens after a Publish** (starts admin-only). Off = exactly the old behavior.

No bundle-size change from this phase. Its effect is on the phone: after a Publish, My Team and League Home show at once instead of a loading screen. That needs the phone test.

## Phase 2 — a lighter startup

What moved out of the code a phone has to download, read and run before anything can show:

| What | Raw size | How |
|---|---|---|
| Charts library + Lab screens + prospects + drag-and-drop | about 700 KB | three route address checks imported a small list from a file that also drew charts; the lists now live in tiny files of their own |
| Player Cards art, sounds, binder, pack/box opening, shop, trade screens | about 420 KB | the /cards address check imported its list of views from the Cards shell; the launch, gift-box and share pop-ups no longer import card code until they actually open |
| Pop-ups and watchers (gift box, launch, what's new, notification banner, draft watchers, finale, bracket, celebrations, share sheet, admin find, get-app banner, screen warmer, activity tracker) | not measured on its own | one lazy group (`components/root-late.tsx`) that mounts after the first screen has painted |
| Site Admin menu and its search list | 40 KB | loads the first time the menu is opened |
| Injury guide, graph maths, Lab scoring presets | about 50 KB | same "small list in its own file" fix |

And on the first league screen:

| What | Raw size | How |
|---|---|---|
| The player card (game log, charts, injury detail, QB splits) | about 480 KB with the chart library | fetched in the background right after the screen is up, instead of before it |
| Win-history chart sheet | 22 KB + chart library | loads when opened |
| Card artwork on League Home | about 310 KB | the "free pack ready" tile is text only and now lives in its own file |

Other startup work:

- **Splash wait.** The splash used to wait for the saved login to be restored and then for two database reads (profile and roles). With the switch on, the app opens straight from the login and profile it saved last time, and checks both with the server in the background. If the check says the login is no longer good, the normal sign-in flow takes over. It never signs anyone out by itself.
- **One request instead of several.** The gift-box, launch pop-up, draft, draft-pulse, cards-intro and speed-switch checks are fetched together in one "launch state" request after the first paint. Each component behaves as before; it just finds its answer already there.
- **Events are not lost.** A celebration, share, launch or admin-find request that fires before the late group has mounted is held and replayed (`lib/late-events.ts`).
- **Screen warming waits its turn.** WarmScreens starts only after the first screen's own requests have settled.
- **The server** already does almost nothing for the first page (no sign-in, no data), so there was nothing to cut there.

Confirmed by the bundle report: the startup code contains **no** three.js, recharts, card rendering, drag-and-drop, Rebuild or Jump In screens, and no Games screens. Firebase's library is not in it either; only our own 7 KB push helper is. One small Games file remains (8 KB, the list of game names the Games routes check their address against), along with each route's title and address check, which the router needs up front.

What is left in the startup code and why: React (525 KB of source), the Supabase client (login), the router and data layer, the top bar and tab shell, and the route table. Those are needed to draw anything.

Switches: **Speed: open from the saved sign-in** and **Speed: start pop-ups and watchers after the first screen** (both start admin-only). The file-splitting itself is not behind a switch: it does not change what runs, only which file the code sits in.

## Phase 3 — fonts

- All five font families are now served by the app itself from `/fonts` (20 small woff2 files, 336 KB in total, only the weights the app uses; a phone downloads only the ones a screen actually uses).
- The Google Fonts stylesheet is gone. That was a request to another site that blocked the first paint, followed by font downloads from a third site.
- The two fonts the first screen uses (Barlow regular and Bebas Neue) are preloaded; everything uses `font-display: swap`, so text shows immediately and the font drops in.
- Font files are served "keep for a year" (`public/_headers`).
- Canvas image exports (Creator graphics) now embed the same local font files instead of fetching Google's stylesheet, so exports keep their fonts.
- `styles.css` (543 KB raw / 78 KB gzipped) was **left as it is**. It is one file because Tailwind builds it that way; cutting section-specific rules out by hand risks a screen losing its look, and the gzipped size is modest. Noted as a possible later job: move the Creator Studio and Rebuild rule blocks into files loaded with those sections.

Not behind a switch (a font file is the same wherever it is served from). Check on the phone that headings, numbers and the Creator exports look the same.

## Phase 5 — native feel

Already in place before this pass (checked, left alone): no tap highlight, no page rubber-band, no pinch or double-tap zoom, scroll position restored on back, a splash-to-screen hand-off, press feedback on buttons and rounded links, haptics on lineup moves, adds/drops, claims, draft picks, pull-to-refresh and Cards.

Added:

- Taps answer at once: `touch-action: manipulation` on the page, which removes the wait browsers add to check for a double-tap.
- Holding a finger on a button, tab or menu row no longer starts a text selection or the iOS link preview. Real text stays selectable.
- A small dim while pressed for rows that act like buttons but are not buttons.
- A light haptic tap on bottom tab presses (native app only, not for the tab that is already open) and a success tap when a trade offer or card-trade offer is sent.

Looked at and left alone:

- **Long lists.** The player list already renders in pages; turning it into a virtual list would change how search-in-page, scroll restore and the sticky headers behave. Not safe to do blind.
- **Re-renders.** The live game screen and matchup screen re-render on every score tick by design. Narrowing that needs a profiler on a real phone, which this session does not have.

## Phase 4 — code on the phone (app worker)

What went wrong on Nov 5: the worker saved pages (HTML). A phone on a slow connection was handed the page from the previous Publish. That page asked for code files and server functions that no longer matched, the app failed to start, and the automatic reload was answered with the same saved page.

What the reworked worker does (`public/sw.js`):

- **Pages are never saved and never answered from the phone.** There is no page cache at all. A page always comes from the network. The only extra is the fixed "you're offline" page when the network cannot be reached.
- Only files under `/assets/` and `/fonts/` (plus brand images) are kept. Their names change with every Publish, so a kept copy can never be an old version of a file.
- A reply is only kept if it really is the file: status 200, from our own site, and not an HTML page arriving under a code-file address.
- Room for 1,400 files, more than a phone loads from one build, so an app left open across a Publish still finds what its old page asks for.
- If a screen fails to load its code, the page tells the worker to drop everything it kept and then reloads (`purgeAppCache` in `stale-build.ts`).
- It does nothing at all until the page says "on". A phone that never hears "on" has a worker that only carries notifications, exactly like today.
- Three ways off: the admin switch; `KILL = true` in `sw.js` + Publish; `APP_CACHE_ENABLED = false` in `app-worker.ts` + Publish.
- Push is untouched: same worker address, same handlers.

`tests/app-worker-sw.test.ts` runs the real worker file in a fake worker and checks each rule above, including "a page changes between two Publishes and the second request gets the new one".

**Does it run in the iOS app? No.** iOS only lets a web view run a service worker when the app is built with "App-Bound Domains", and Median's docs say that is not on by default and needs custom work. That is why the readout said "worker off". The readout now says `worker n/a` when the app cannot run one at all. On the iPhone app, code is kept by the phone's ordinary web cache instead: `/assets/*` is served "keep for a year, never changes", and the fixed readout will show whether that is working ("code on phone 240/249" on a second launch means yes).

So this switch helps the website on phones and computers and the Android app. It does nothing for the iPhone app. Whether to ask Median for App-Bound Domains is in the decisions list.

Switch: **Speed: keep app code on the phone (app worker)** (starts admin-only).

## Phase 6 — Capacitor plan

`docs/capacitor-migration-plan.md`. Plan only, no code.

## Final numbers

Build measurements (GitHub "Bundle report", same method throughout):

| What | Before | After | Change |
|---|---|---|---|
| Startup code, files | 270 | 154 | -43% |
| Startup code, raw | 2,959 KB | 1,334 KB | -55% |
| **Startup code, gzipped** | **927 KB** | **423 KB** | **-54%** |
| Entry file, gzipped | 221 KB | 166 KB | -25% |
| League Home on top of the startup code, gzipped | 322 KB (first measured mid-pass) | 157 KB | -51% |
| Outside requests before first paint | 1 stylesheet from Google + fonts from a third site | none | |
| All JavaScript, gzipped (the whole app) | 3,082 KB | 3,116 KB | +1% (more, smaller files; nothing was removed) |
| CSS, gzipped | 77 KB | 78 KB | font rules moved in |

Not measured here, and why:

- **Launch time on the phone.** There is no phone or browser in this session. The before numbers are Cory's (2.07 s / 2.12 s / 0.57 s / 1.88 s on weak LTE); the after numbers have to come from the readout on his phone. Note the old and new readouts do not measure the same thing: the old "launch" stopped when the code started; the new one runs through "signed in" and "data".
- **Lighthouse.** Needs a browser. Not run.
- **Server time.** Cannot be timed from here; the page now sends a `Server-Timing` header and the readout shows it.

Every phase passed tests and typecheck on GitHub before the next one started.

---

# Follow-up pass (Dec 14, 2026): the whole app, not just launch

## Phase 7 — measure the whole app

The readout used to show "last screen 0.01s". That was only the route switch: the address changed, but the screen could still be waiting on its data. Nothing timed going back, tabs, sheets or saves at all.

What the readout measures now (only while the Site Admin speed readout is on, on that device; nothing is sent anywhere):

| What | Clock starts | Clock stops |
|---|---|---|
| Opening a screen | the tap (or the navigation, if there was no tap) | the screen's real content is showing: nothing on screen is still on its first load and no loading line or bar is visible, for two frames in a row |
| Going back | the back gesture or button | same |
| Bottom tabs, and switching between Fantasy / Live / Lab / Cards and the other areas | the tap | same |
| Sheets, dialogs, drawers, menus | the tap | the sheet is on screen with its content |
| Saves | the tap | the server answered (and whether it said yes) |

Saves timed by name: Lineup save, Drop player, Add player, Waiver claim, Trade offer, Chat send, Pack open, Gift pack open. Every other save in the app that goes through the standard save helper is timed too, under its own name or "save".

How to read it:

- The box's new line shows the last thing you did, e.g. `back /roster 0.04s (from memory)` or `open /scores/:n/:id 1.23s (route 0.02s)`. "from memory" means the content was there at once.
- Under it: the middle time for each kind (open, back, tab, section, sheet, save) over the last 40 things you did.
- Tap the box to step through: last launches → **slowest 20** → recent 40 → closed.
- **Slowest 20** keeps one row per screen or action with its worst time, slowest first, so 20 rows are 20 different slow spots. Anything that never settled within 15 s or a save the server refused is shown in red. "Clear this list" starts over (do this after a Publish to compare).
- Ids are folded out of addresses (`/scores/:n/:id`) so the same screen groups together.

Code: `src/lib/interaction-speed.ts` (pure rules, tested in `tests/interaction-speed.test.ts`), `src/components/speed-interactions.tsx` (the watcher; loaded only when the readout is on), `src/lib/speed-marks.ts` (`timeSave`, does nothing unless the readout is on).

No before/after numbers for this phase: it is the tool that produces them. This session has no phone or browser, so the before-times for Phase 8 are read from the code (what each screen waits on) and the after-times have to come from this log on Cory's phone.

## Phase 8 — whole-app speed

### How the audit was done, and what "before / after" means here

There is no phone or browser in this build session, so nobody could tap through the app with a stopwatch. The audit below was done by reading what each screen asks for before it can show, and where a tap has to wait. The **wait** columns say what the person waits on, not a number of seconds. The seconds come from Phase 7's log on Cory's phone: clear the list, use the app with the new switches off, note the slowest 20, turn the switches on, relaunch, and compare. The checklist is at the end of this section.

What was already true before this phase (confirmed, not changed):

- Screens already visited come back from memory for 30 minutes (`gcTime`), with their scroll position (`scrollRestoration` plus the app's own scroll keys). Going back does not reload.
- Almost every route's loader is "fire and don't wait": the screen switches at once and shows what it has. Only three screens wait inside the route (Live analytics, the live game page's first read, the rankings archive).
- A link's code and loader already start on touch (`defaultPreload: "intent"`), 30 ms after the finger lands.
- Loading states are in-place lines inside the shell. The only full-screen splashes left are before sign-in is known and while a brand-new account is sent to "create or join a league". Both are correct.
- The screens saved on the phone in Phase 1 (league, team, matchup, standings, players, Lab, Cards and more) show at once on the next open.

### Screen by screen

| Screen | What you waited on before | What changed | Wait now |
|---|---|---|---|
| Start | nothing but its own small file | nothing needed | same |
| Fantasy home | matchup data; plus 322 KB of code that included the chart library and card artwork | code cut to 157 KB (Phase 2); data fetched ahead from other tabs (`warmTabs`) | saved copy at once; fresh numbers behind it |
| Matchup | both teams' weeks + scoreboard, started on touch | fetched ahead when you are on another tab (`warmTabs`); rows no longer all redraw on each live update (Phase 9) | at once when warmed |
| My Team | one "open my team" request, started on touch; device copy shown first | fetched ahead (`warmTabs`) | at once |
| Lineup save | the server: 5 checks, 4 reads, the write, then 3 follow-up writes **one after another**, then the answer. A dropped connection = "didn't save" with no second try | the 3 follow-up writes now run together; a save that never reached the server is re-sent by itself, twice at most; with `quickSaves` the bar clears the moment you tap Save and comes back with your changes if the server says no | tap → done on screen; server confirms behind it |
| Drop / add player | the server, with a spinner on the row | with `quickSaves` an added player shows as yours at once and is put back with the reason if refused | tap → done on screen |
| Players | the 800-player pool, started on touch | fetched ahead (`warmTabs`); watchlist star flips at once (was: wait for the server, then re-read the list) | at once when warmed |
| Waivers | **nothing started until the screen had mounted** | loader added: the claims list starts on touch | starts ~100-300 ms earlier |
| Trades | offers and the hub, started on touch (never saved on the phone, by rule) | fetched ahead (`warmTabs`); sending an offer is timed | at once when warmed |
| Standings | standings + schedule, started on touch; saved copy | nothing needed | same |
| League menu | nothing: it is part of the shell | nothing needed | instant |
| Dynasty HQ | **nothing started until the screen had mounted**; then two reads | loader added: both reads start on touch, and the right one for the league's sport | starts earlier; saved copy shows first |
| Scouting | hub data, saved copy | nothing needed | same |
| Scores list | slate, started on touch; the stored slate shows first, fresh one swaps in | nothing needed | same |
| Live game / box score | first read (seeded from the slate so the header is instant) | nothing in this phase (see Phase 9) | same |
| Cards home / Players / Binder / Packs | **nothing started until the screen had mounted** | loader added: the opened view's main read starts on touch | starts earlier |
| Pack opening | the server deals the pack | timed by name; not made "instant" on purpose: the pack's contents come from the server and must not be guessed | same |
| Games | **nothing started until mounted** | loader added | starts earlier |
| My Day | **nothing started until mounted** | loader added | starts earlier |
| Lab and trade calculator | the Lab pool (saved copy); reads depend on the league and scoring picked inside the Lab | left as is: the reads can't be known from the address | same |
| Status | board, started on touch; saved copy | nothing needed | same |
| Stubs | list (saved copy) | left as is: its query lives in a large file that must not join the launch code | same |
| Chats | messages; your own message already appeared at once, but **the text box stayed full and locked until the server answered** | with `quickSaves` the box clears at once; a failed message goes back in the box | tap → ready for the next message |
| Profile | nothing heavy | nothing needed | same |
| Site Admin | admin data is never saved on the phone (by rule); the menu's code loads on first open | nothing more | same |
| Player card (opens from everywhere) | its code, on the first tap of a session | fetched in the background after the first screen (Phase 2) | at once after the first few seconds |

### The patterns, app-wide

- **Data ahead of time.** Five more screens now start their data on touch (Waivers, Dynasty HQ, Cards, Games, My Day). New switch `warmTabs`: once the screen you are on has finished loading, the other bottom tabs' data is fetched one at a time through each tab's own loader, so the first tap finds it there. Limits: nothing on 2G or when the phone asks to save data, two tabs on 3G, each tab at most once per league per 10 minutes, never while the app is in the background (`src/lib/warm-tabs.ts`, tested).
- **Back is instant.** Confirmed as above; nothing needed changing.
- **Saves feel instant** (switch `quickSaves`): lineup save, add player, chat send. The watchlist star is instant for everyone (low risk). Each rolls back with a plain message if the server refuses.
- **Lineup save reliability.** Two real causes of "it didn't save" were found in the code. (1) A request that never reached the server showed an error and stopped; it now retries by itself after 0.6 s and 1.5 s (`src/lib/save-retry.ts`, tested; only for network failures, never for a refusal like "his game has started"). (2) The earlier fix that stops an older copy of the team snapping the screen back after a save is still in place and now also covers the instant path.
- **Images.** About 60 images that loaded eagerly now load when they come near the screen, and about 150 decode off the main thread. Images that are drawn into picture exports (share cards, Creator graphics, box-score share, stub photos, invite card, Lab cards) were left eager on purpose: a lazy image can be missing when the picture is taken. Sizes were already reserved by fixed width and height classes on the avatar and logo components.
- **Sheets.** Open at once already (they are part of the page or load on first open with a background warm-up). Phase 7 now times every one, so any that isn't will show in the slowest 20.
- **Heavy screens.** Read through Players, Lab home, Dynasty HQ, Standings, the trade calculator: their heavy lists are already memoized or paged (Players filters 800 rows per keystroke, which is a few milliseconds). Nothing was changed blind. Commissioner "set everyone's lineup" was already reworked on Dec 3. If one of these shows in the slowest 20, that is the one to open up.
- **Slow server calls.** Without database access from this session, query times can't be measured here. What could be done from the code: the lineup save's follow-up writes (above). The per-screen server timings are already recorded by the app's own Speed panel (`recordPerf`); the slowest 20 on the phone plus that panel point to the next ones.

### Phone checklist for before / after

1. Site Admin, search "speed": set **load the other tabs' data**, **saves show at once** and **faster live updates** to Off. Fully close and reopen the app twice.
2. Turn on the speed readout. Tap it to "slowest 20" and press Clear.
3. Do this loop once: Home → My Team → move a player → Save → Scores → your matchup → back → Players → star someone → add a free agent → Trades → Waivers → league menu → Dynasty HQ → Cards → Packs → Games → Lab → Chats → send a message → back to Home.
4. Screenshot the slowest 20 and the "middle" line. That is the **before**.
5. Set the three switches to Admin only. Fully close and reopen twice. Clear the list. Repeat the loop. Screenshot. That is the **after**.

## Phase 9 — live updates

### Where a live update's time goes (read from the code)

**Scores and plays (Live section).** Already near the floor, from the Nov 7 live-feed work, confirmed here:

| Step | Time |
|---|---|
| A game someone is watching is pulled from the source | every 1 s (the game page's heartbeat) |
| The slate (every game's score) is refreshed when a stored copy is older than | 5 s |
| New play or score lands in our database → pushed to open screens | realtime push, no polling wait |
| Fallback if the push is down | 8 s (slate), 10 s (game) |
| New plays drawn | one card at a time, only the new row redraws |

Nothing here was changed. Pulling the source more often than once a second would be hammering it.

**Fantasy points and matchup totals.** This was the "slower separate cycle":

| Step | Before | After (with `fastLive`) |
|---|---|---|
| 1. The app pings the server; the first ping after the 6 s window starts a stats pull | a ping every 8-9 s → a pull every 8.5 s on average for a lone viewer | on fantasy screens, a ping every 6-7 s → a pull every 6.5 s |
| 2. Pull box scores, work out whose stats changed, rebuild the matchups that show those players | not measurable from here | unchanged |
| 3. Server signals the league's open screens | after the **first** copy is rebuilt | when on for everyone: once, after **all** of that league's copies are rebuilt |
| 4. The screen waits before re-reading (so the rest of the copies can finish) | 1.5 s | 0.4 s |
| 5. Re-read (a ready-made copy: two small lookups) | unchanged | unchanged |
| 6. Draw | every player cell on the matchup and every row on My Team redrew on each re-read | only the cells whose numbers changed redraw |

From the intervals alone: the average wait at step 1 drops by about 1 s and the worst case by about 2 s; step 4 drops by 1.1 s. **About 2 s sooner on average, about 3 s in the worst case**, plus a cheaper redraw. The stats pull and rebuild in step 2, and the source's own delay before a stat appears in its box score at all, are now the largest parts; neither can be seen from this session.

Why the ping is 6 s and not faster: the server starts at most one pull per 6 s for the whole app, whatever the number of pings. A lone viewer pinging every 5 s would land inside that window every other time and get a pull only every 10-11 s, which is slower than before. `PULSE_PING_FAST_MS` must never go below the server's `PULSE_MS`. The source is asked exactly as often as before per window; no extra load on it.

Database cost: one extra light ping per viewer on a fantasy screen roughly every 28 s (6.5 s instead of 8.5 s spacing), only while games are on and the app is on screen. With the switch on for everyone, the once-per-league signal means each open screen re-reads once per update instead of risking a second read when it caught the copies half-rebuilt.

### Measuring it on the phone

The readout has a new line during games, for example:

`live: plays 6.2s behind (ours 0.4s, worst 14.0s, 23 seen) · scores 0.6s behind (…) · fantasy pts 1.9s behind (…)`

- **plays**: from the play's own clock time at the source to it showing on this screen. "ours" is the part after it landed in our database. The rest is the source's delay plus the pull.
- **scores**: from the score landing in our database to showing (the source gives no time for a score change).
- **fantasy pts**: from the server saying "new numbers are ready" to those numbers being on screen (steps 4-5). The steps before the signal can't be timed on the phone.

Before/after: watch a game with `fastLive` Off for a quarter, screenshot the line, set it to Admin only, relaunch twice, press "Clear this list", watch another quarter. The fantasy number should drop by about a second (1.5 s wait → 0.4 s). The ping change shows up as points moving sooner after a play, which the line can't show directly.

### What was changed

- `src/lib/fantasy-push.ts`: `signalWaitMs` (1.5 s → 0.4 s) and `pulsePingMs` (8 s → 6 s on fantasy screens), both only with the switch. Tested.
- `src/lib/fantasy-prebuild.server.ts` + `fantasy-copy.server.ts`: when the switch is on **for everyone**, a batch rebuild signals each league once at the end. With the switch Off or Admin only the server behaves exactly as before, so nobody else's experience moves while Cory tests.
- Matchup `PlayerCell` and My Team `LineupRow` are memoized (for everyone: it changes no behavior, only skips redraws of unchanged rows).
- `noteLiveLag` in the realtime handlers; shown in the readout.

Switch: **Speed: faster live updates during games** (starts admin-only).

## Follow-up pass: numbers

| What | After phases 0-6 | After phases 7-9 |
|---|---|---|
| Startup code, gzipped | 423 KB (154 files) | 430 KB (156 files) |
| League Home on top of it, gzipped | 157 KB | 156 KB |

The 7 KB is the new loaders (five screens' "start loading on touch" code has to be in the launch file to work) and the readout's timing hooks. No chart, card, three.js or drag-and-drop code came back into the launch code.

Everything else in this pass is a time on the phone, not a size, and has not been measured: there is no phone or browser in the build session. The Phase 8 and Phase 9 sections each end with the steps to take the before and after readings. Tests and typecheck passed on GitHub after each phase (two type errors were caught there and fixed in follow-up commits: the Phase 7 watcher and the Phase 8 Dynasty loader).

New switches from this pass, all starting Admin only: `warmTabs`, `quickSaves`, `fastLive`.
