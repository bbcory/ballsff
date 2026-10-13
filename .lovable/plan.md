# Full ESPN-style waivers, with shorter waits and FAAB confirmed

## What's wrong today
Only players someone drops go on waivers. Everyone else (like the defense you grabbed) is an instant add, even after their game started. Also, if no player has cleared yet, the processor can settle pending claims early.

## How it will work
- **Free agent vs waivers:** every unrostered player is either a free agent (instant add) or on waivers (you place a claim). The card and Players list show which, with the clear time.
- **Dropped players:** sit on waivers for the league's waiver length. Commissioner picks 0, 1, 2 or 3 days (default 1).
- **Game-day lock (like ESPN):** once a player's game kicks off, every free agent from that game goes on waivers and stays there until Tuesday 6:00 AM New York, the same time rankings update after Monday Night Football.
- **Processing:** claims run daily at a time the commissioner sets (default 6:00 AM New York). A player is only awarded once his own waiver time has passed, so locked game-week players settle on the Tuesday run.
- **Priority:** rolling order. The best-placed team wins a contested claim and moves to the back.
- **FAAB (confirmed and tested):** highest bid wins and the budget is spent. Ties go to waiver order. $0 bids are allowed. Bids stay hidden until processing. Results show the winning bid and the losing bids.
- **Claims:** add a drop player, rank multiple claims in order, edit or cancel before processing. If a claim would overfill your roster or your drop player is already gone, it fails with a clear note.
- **No-waiver leagues:** everyone is an instant add except players whose game has started.
- **Commissioner controls:** waiver type, waiver length, daily process time, FAAB budget, reset budgets, reorder priority, process now, and force-add.
- All results go to the league transaction log and send a notification.

## Testing
- Automated tests for: rolling order, FAAB win, tie, and over-budget cases, $0 bids, game-lock timing with the Tuesday 6 AM clear, and drop-length timing.
- A private test league run: drop, claim, outbid, and process.

## Technical notes
- `transactions.server.ts` add path: block instant add when `isOnWaivers` OR the player's game has kicked off this week (from `nfl_games`/sport feed). Add a game-lock check per sport through the registry.
- Game lock is virtual (computed from kickoff, clearing at next Tue 06:00 America/New_York), so there is no mass insert. Drop waivers stay rows in `league_waiver_assets`.
- Fix `processWaivers`: remove the "no due players → process everything" fallback. Settle by player in priority/bid order, honor claim rank (new `claim_order` column), and spend FAAB atomically.
- Hide other teams' pending bids (already creator-private; results expose bids).
- Waiver settings: `waiver_days` clamp 0–3, new `process_time` (daily). Settings form updated.
- Scheduler: confirm the process-waivers hook runs hourly so each league's daily time and the Tuesday clear are respected.
- New `tests/waivers.test.ts` with pure ordering/clear-time helpers.
