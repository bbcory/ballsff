# Make UFC a real fight-fan experience

## What's possible (checked against the public ESPN feed)
- **Rankings:** available — men's and women's pound-for-pound, champions, and every division's top 15, with trend arrows, title defenses, records and nicknames.
- **Headshots:** available for most UFC fighters (country flags as fallback).
- **Fight history:** available per fighter — past opponents, results, method, round, event.
- **Live updates:** the feed gives live round, clock, and the result/method as soon as it ends. It does **not** give strike-by-strike action, so there's no true play-by-play. We'll make the live state feel alive (round tracker, clock, "LIVE" card state, instant result reveal) without making anything up.

## What you'll see

**1. Fight cards on Scores (UFC tab)**
- Grouped by event and card section: Main Event, Main Card, Prelims, Early Prelims.
- Each bout: both headshots facing off, rank badge (C / #3 / P4P #5), record, flag, weight class, rounds (3 or 5), title-fight tag.
- Live bout glows with current round + clock; finished bouts show the winner highlighted with method (KO/TKO, SUB, DEC) and round/time.

**2. Fight page (tap a bout)**
- Big tale-of-the-tape header: headshots, names, nicknames, ranks, records, streaks.
- Round tracker (R1–R5 dots, current round pulsing) instead of the football-style visual.
- Tale of the tape: age, height, reach, stance, country, weight class (where the feed has it).
- Recent form: last 5 fights for each fighter as W/L chips with opponent, method, round.
- Result card with method, round and time when done.
- Existing achievements and alerts keep working.

**3. Rankings (new UFC Rankings view)**
- Switcher: P4P (Men / Women) and each division, cleanly grouped men / women.
- Champion card on top, then #1–#15 rows with headshot, record, trend arrow, defenses.
- Tap a fighter to open their page.

**4. Fighter page**
- Headshot, nickname, record, current rank(s), win/loss streak, full fight history with methods, next scheduled fight.

**5. Win streaks & records everywhere**
- Streak badge (e.g. "W5") calculated from fight history, shown on cards, fight page and rankings.

**6. Filler on quiet days**
- The space under a thin UFC slate shows P4P top 5 and the next upcoming event instead of empty room.

## Not included
- Strike-by-strike live stats (not in the feed; would require a paid data provider).
- Any odds or betting content.

## Technical details
- New server helpers in the scores module: `getUfcRankings()` (site `mma/ufc/rankings`), `getUfcFighter(id)` (core athlete + `eventlog`, resolving the last ~10 competitions), cached with short TTLs (rankings ~6h, fighter ~1h, live card uses existing refresh).
- Extend `ufcEventRows` to store fighter IDs for headshots (`a.espncdn.com/i/headshots/mma/players/full/{id}.png`), card-section order, rounds and title flag; fill `*_rank` from cached rankings.
- Improve `syncUfcFightNotes` to add round-start / round-end / result rows from status changes only (real data, no invention).
- Route additions: `live.ufc.rankings.tsx` and reuse `live.player.$sport.$playerId.tsx` for fighter pages with a UFC branch; UFC branch in `live.$gameId.tsx` replaces the current fight-state block.
- Presentation follows the existing BB Sports look; no job-schedule changes, no Predict content.
