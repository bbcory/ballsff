# Keep BB Sports online under live-score load

## Goal
Stop recurring Lovable Cloud freezes without sacrificing live scores, fantasy scoring, alerts, achievements, or completed-game grading.

## Plan
1. **Measure the actual pressure**
   - Capture database health, connection saturation, slow queries, failures, and request duration after recovery.
   - Review every active schedule in **More → Cloud → Jobs**, including its frequency and whether runs overlap.

2. **Make the one-minute live path small and bounded**
   - Keep only current scores and live play ingestion in the frequent refresh.
   - Remove the long internal repeat loop and cap each request to one short pass.
   - Skip inactive sports and dates before expensive reads or writes.
   - Prevent a second run from starting while the prior run is still active.

3. **Split slower work into staggered jobs**
   - Move predictions/prop grading, BB Score and Daily Five settlement, achievement detection, lineup/trade reminders, and lock-screen activity processing out of the score collector.
   - Give each workload its own short endpoint and schedule based on how fresh it truly needs to be.
   - Run completed-game and maintenance work less often, with hard item and time limits so it resumes safely on the next run.

4. **Reduce fantasy refresh overlap**
   - Remove its built-in 15-second repeat loop.
   - Refresh game state frequently only while relevant games are live; update projections and other weekly data on a slower schedule.

5. **Harden and observe**
   - Require a private job token on every scheduled write endpoint.
   - Record duration, skipped overlaps, processed counts, and failures per job.
   - Add only indexes proven necessary by slow-query evidence.

6. **Tune Cloud schedules and validate**
   - Disable obsolete or duplicate schedules in **More → Cloud → Jobs**.
   - Stagger remaining jobs so they do not all begin on the same minute.
   - Verify sign-in, league home, matchups, live scores, alerts, and grading while jobs run.
   - Re-check health under load. Increase the Database server size only if pressure remains after the workload fixes.

## Proposed cadence
- Live score/play pass: every minute, one bounded pass; no overlap.
- Fantasy game-state pass: every 2 minutes during live windows; no internal waiting loop.
- Live activity and game alerts: every 2–3 minutes during live windows.
- Grading and achievement detection: every 5 minutes.
- Lineup and trade reminders: every 15 minutes.
- Projection and maintenance refreshes: hourly or at sport-appropriate fixed times.
- Historical catch-up: remains off and manual-only.

## Technical details
- Keep the existing TanStack public job routes, but verify a shared secret before any work begins.
- Use a database-backed lease/advisory lock with a short expiry per job, so crashes recover automatically and overlapping requests exit quickly.
- Give each run a strict work budget and return partial progress rather than holding a request open near its timeout.
- Preserve the current shared sport-aware collectors and league isolation; this changes orchestration, not user-facing sports behavior.

## Success criteria
- Lovable Cloud remains healthy through a full live-game window.
- No scheduled request runs close to its timeout or overlaps itself.
- Opening the app and league home remains responsive while refreshes run.
- Live scores continue updating within the displayed freshness promise.
- Fantasy scoring, alerts, achievements, predictions, and Daily Five still settle correctly.