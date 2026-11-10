# Live Play Feed — Speed Plan (Nov 2026) — SHIPPED 2026-11-07

All five steps below are in `main` (phone session, see docs/phone-session-changes.md). Notes on what landed differently are marked **Shipped:**.

Goal: plays on the game page (`/live/$gameId`) should feel as instant as Real Sports. Two tracks, done together:

1. **Actually faster** — cut the real waits out of opening a game and out of each new play.
2. **Looks instant** — every play gets its own arrival, one at a time, never a pile and never a merged "3 plays" card.

Plain-language rule for the whole plan: **data lands instantly, the screen reveals it one card at a time, fast.** The reveal is a presentation layer only — nothing about scoring, caches or the database changes.

---

## Where the time goes today (what I found in the code)

**A. Opening a game that nobody else is watching waits on ESPN.**
`getScoreGame` (sports-scores.functions.ts) reads stored plays, then if the game is live and the stored copy is older than 6 s (`gameNeedsPull` in score-freshness.ts) it **awaits** `pullGame` → ESPN summary + core plays → upsert → re-read, *before* answering. The header shows right away (seeded from the slate), but the feed sits on "Loading plays…" for the whole ESPN round trip. That is the "extra time to load" you're seeing. Watched games skip this (the heartbeat keeps them under 6 s), so it bites hardest on the first viewer — which is usually you.

**B. New plays arrive in bunches.**
A pull upserts every new play in one batch. Realtime then fires one INSERT event per row within a few ms, and `useGameFeedRealtime` applies each straight into the cache. If 4 plays came in since the last pull, 4 cards appear in the same frame and only the top one gets the arrival animation. That's the "pop-up" that feels slow and messy.

**C. Every new play re-renders the whole feed.**
`PlayRow` is not memoized, and the game page computes `footballPlayAthletes(...)`, a new `statFor` closure, chips and tags for all ~100 rows on every render. Each realtime event = 100 rows × regex-heavy work on a phone. Not visible as a spinner, but it's the stutter between the play landing and the card drawing.

**D. "Loading plays…" is a text line, not content.**
Even when the wait is short, a flat line reads as slow. Skeleton cards shaped like play rows read as "already here".

**E. Small gap at open.**
The realtime channel subscribes after the first read; plays that land in between wait for the 15 s fallback poll.

---

## Track 1 — Actually faster

### 1.1 Never block the first read on ESPN when plays exist
File: `src/lib/sports-scores.functions.ts` (`getScoreGame`), `src/lib/score-freshness.ts` (`gameNeedsPull`).

- If the game is live **and** stored plays exist → answer from storage immediately. Do not await `pullGame`.
- The page's heartbeat (`useLivePulse`, first ping at 0 ms) claims the refresh within ~1 s and realtime pushes anything new. Net effect: plays appear from storage in one DB read (~100–200 ms), and anything missed arrives within 1–2 s as a staged reveal instead of a blank wait.
- Keep awaiting the pull only when there are **zero** stored plays (first open of a game nobody has touched) or `force`.
- `gameNeedsPull` change: `if (game.status === "in") return !hasPlays && age > 6_000;` — plus a test in `score-freshness.test.ts` for "live with plays → false".

### 1.2 Invalidate once when realtime connects
File: `src/lib/live-realtime.ts`.
- On `.subscribe((status) => ...)` → when `SUBSCRIBED`, `invalidateQueries` the score-game key once. Closes gap E with one incremental read (only plays newer than the newest on screen travel).

### 1.3 Make the feed cheap to re-render
Files: `src/components/live/play-row.tsx`, `src/routes/live.$gameId.tsx`.
- Wrap `PlayRow` in `React.memo`.
- Precompute per-sequence maps once per data change with `useMemo` on the page: `athletesBySequence` (footballPlayAthletes), `statLineBySequence`, `logoFor` (stable `useCallback`). Pass plain values into rows, not fresh closures.
- Result: a new play re-renders 1–2 rows, not 100.

### 1.4 Skeleton rows instead of "Loading plays…"
File: `src/routes/live.$gameId.tsx` (+ `scoreboard-skeleton.tsx` pattern).
- 3 shimmer rows shaped like `PlayRow` (face circle, headline bar, meta bar) using existing `LoadingLine` tokens. Shown only when `loadingFeed && plays.length === 0`.

### 1.5 Tighten the lead pace where it's free
File: `src/lib/use-live-pulse.ts`, `pingScoreGame`.
- Leave `LEAD_MS` at 1 s (ESPN brake already handles 429s). No change to upstream cost. Listed so nobody tries to "fix" speed here — the server side is already at the floor.

---

## Track 2 — Looks instant (staged reveal)

### 2.1 New hook: `useStagedPlays`
File: `src/lib/use-staged-plays.ts` (pure helper `stagePlays` in `src/lib/staged-plays.ts`, tested).

Input: the real `plays` array from the query (already sorted newest first) + `live` + page visibility.
Output: `shownPlays` — the same array, but a new live arrival is held back and released **one card at a time**.

Rules (pure, tested):
- **First load / not live / tab was hidden:** show everything at once. Catch-up is never animated — a wall of staggering cards on open would look *slower*.
- **Live, 1 new play:** reveal immediately (0 ms). Most arrivals are singles; they should feel instant.
- **Live, 2–6 new plays in one tick:** reveal one every **380 ms**, newest last. Six plays finish in ~2 s. Each one is `latest` for its moment, so each gets the full arrival animation.
- **Live, 7+ new plays** (reconnect, long pull gap): reveal all but the newest 3 instantly, then stage the last 3. The feed never falls behind the game.
- **Pause when hidden, flush on return** (`visibilitychange`): no animation debt builds up in the background.
- **No merging, ever.** Every play is its own card. The queue is the only mechanism.
- Hoops free-throw grouping (`groupLivePlays`) still applies — that's an existing readability rule, not a merge of distinct plays. **Shipped:** staging runs on the raw feed before grouping, so the first free throw opens the trip card and the second updates it in place (no second pop).

Implementation notes:
- Staging is by `sequence`: keep `revealedThrough` (the highest sequence allowed to show). The hook schedules `setTimeout` steps that raise it. `shownPlays = plays.filter(p => p.sequence <= revealedThrough)`.
- Score header, win probability, situation panel and Moments are **not** held — they come from their own queries. The stage is ≤ 2 s, so the header never spoils anything by more than a beat (same as Real).
- Honors `prefers-reduced-motion`: stagger still applies (it's about pacing, not motion), arrival keyframes already turn off in styles.css.

### 2.2 Arrival animation per card
File: `src/styles.css`, `src/components/live/play-row.tsx`.
- Keep the per-sport `live-play-arrival-*` keyframes. Make the slot work for the staged reveal: `latest` is driven by `shownPlays[0]`, so each released card animates in turn.
- Add a 120 ms "push-down" on the row below (translateY from -8px) so the list visibly makes room instead of jumping. Pure CSS on `li[data-latest] + li`.
- Big plays (`playScore >= 7`) keep `big-play-headline` / `bigPlayGlow`; no change.

### 2.3 "Play in progress" shell (football + hoops)
Files: `src/lib/live-feed-details.ts` (`unresolvedPlay` already exists), `play-row.tsx`.
- ESPN's core feed often publishes the play before the full text. Today that shows as a pending card only for review text. Extend: when the newest play's `text` is empty/very short and the game is live, render the card frame with team rail, clock and a shimmer headline. The realtime UPDATE fills the text in place (same `sequence`, same card — no second pop).
- This is the single biggest "feels live" win: the card appears the instant ESPN knows a play happened, not when the sentence is ready.
- **Shipped:** `runPlaySync` used to drop any play with no text. For football feeds (sequence-numbered) while the game is in progress, a play with a type but no text is now stored; the text arrives on the same row with the next pull. Index-ordered sports and finished games still drop textless rows.

### 2.4 Feed chip / stat line timing
- Chips and stat lines (`feedChips`, `statFor`) depend on the box score query (15 s). They can land after the card. Fine — they fade in via existing `transition-colors`; don't block the card on them.

---

## Order of work (one PR each, phone-session friendly)

1. **1.1 + 1.2** — storage-first open, invalidate on subscribe. Smallest diff, biggest visible win on your own opens.
2. **1.3** — memo + precomputed maps. Pure refactor, no UI change, tests still pass.
3. **2.1 + 2.2** — `staged-plays.ts` (pure, tested) + hook + CSS. This is the one-at-a-time feel.
4. **1.4** — skeleton rows.
5. **2.3** — play-in-progress shell.

Each step passes `bunx vitest run` + `tsgo`. Add a `RECENT_HIGHLIGHTS` line after step 3 ships: `"Live feed: every play now lands one at a time, instantly | /live"`.

## Tests to add
- `score-freshness.test.ts`: live + stored plays → no pull; live + no plays → pull; post unchanged.
- `staged-plays.test.ts`: 1 new → immediate; 4 new → 3 steps at 380 ms; 9 new → 6 instant + 3 staged; hidden → paused, visible → flushed; not live → passthrough; grouped free throws stage as one.

## What this does NOT touch
- Server pull cadence, ESPN brake, heartbeat claims, refresh-gate hot set.
- `game_plays` schema, realtime channels, persist-cache allowlist (live stays denied).
- Scoring, BB Score, fantasy live, Moments.

## Numbers to expect
- Open a live game nobody's watching: plays visible in ~150–300 ms (was: full ESPN round trip, often 1–3 s).
- New single play: on screen within ~1–1.5 s of ESPN publishing (lead ping 1 s + realtime), drawn in one frame instead of a 100-row re-render.
- Bunch of 4: all four visible within ~1.2 s, each with its own arrival.


---

## Part 2 (2026-11-09): faster sources — SHIPPED

ESPN publishes plays ~30-45 s after they happen; the app already checked ESPN about once a second while a game is watched, so the wait was ESPN's, not ours.

- **NBA and NHL plays** now come from the leagues' own live feeds (the same files the NBA and NHL apps read), rewritten into the exact shape the app already uses. Details in docs/phone-session-changes.md part T.
- **MLB** was already on its league feed.
- **NFL / college football:** no free faster source exists (NFL's API needs a login token; its old public game feed is gone; mid-priced paid feeds quote 20-30 s behind the broadcast, no better than ESPN). Only Sportradar is truly faster, at enterprise pricing.
- **ESPN fresh-copy reads:** built and being tested side by side on live games; switch it on in Site Admin once the panel says the fresh copy is ahead.
- **Next:** the early "play in progress" card and streamed reveal (looks-faster polish), then a lag readout using the stored play time (`wallclock`) vs when the play reached the app.
