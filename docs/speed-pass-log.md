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
