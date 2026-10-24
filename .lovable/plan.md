# Advanced receiving and rushing stats in Player Trends

## Where things stand
Routes run and the other advanced stats were never added. Last time I found which free sources exist and asked whether to build them, but we never decided. Player Trends currently shows snap %, target/carry/air-yard share, WOPR, red-zone and goal-line touches, aDOT, expected PPR, yards after catch, separation and rush yards over expected.

## What gets added (free, weekly, real data only)
From free nflverse charting and Pro Football Reference weekly advanced data, matched to players by ESPN ID:
- **Receivers/TEs:** drops, drop rate, catchable targets, contested targets and catches, yards before catch, broken tackles, targets on play-action.
- **RBs:** broken tackles, yards before/after contact, carries inside the 10.
- **QBs:** bad-throw %, pressures, sacks taken, blitzes faced, play-action rate, throws outside the pocket.

Each one becomes:
- A chart option on the player view (Usage / Efficiency tabs).
- A pickable stat on the landing leader boards, using the same L3/L5/L10/Season and snap filters.
- A row in the "What changed" comparison.

Missing weeks stay blank, never filled in.

## Routes run
No free source has current-season routes run (or route participation / yards per route run). I won't show a made-up estimate. If you want true routes, the paid options are PFF or FTN Data subscriptions. I can wire one in later once you have a key.

## Reminder saved
Yahoo-style tiered Fantasy NASCAR goes on the to-do list as a later item, so I can bring it back up when you're ready.

## Technical details
- Extend `src/lib/lab-usage-extra.server.ts` to also stream `ftn_charting_{season}.csv` and `pfr_advstats/advstats_week_{rec,rush,pass}_{season}.csv`, mapped through the existing gsis/pfr→ESPN maps. Cache stays in `lab_usage_extra` (JSON per player). No schema change.
- Add new `TrendKey`s plus labels/format in `src/lib/trends-board.ts`, and read them in `trendValue`. Add them to the per-position boards and the trends UI tabs.
- Tests in `tests/trends-board.test.ts`: a missing week gives null, and drop rate = drops / targets.
- Add a NASCAR (Yahoo tier mode) entry to `roadmap.md` as a deferred task.
