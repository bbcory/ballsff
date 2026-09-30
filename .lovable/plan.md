# Fantasy Scores screen: broadcast-desk upgrade

The league weekly scoreboard (`/scores`) currently shows plain matchup rows — logo, name, projection, points. This plan rebuilds it with broadcast-desk energy while keeping it compact and adding the three context sections you picked: pinned my matchup, top performers, and a standings snapshot. Cards stay slim by default and expand on tap.

## What the screen becomes (top to bottom)

```text
[ Week header — big week numeral, live pulse dot, date range ]
[ MY MATCHUP — pinned broadcast card, slightly richer than the rest ]
[ MATCHUPS — compact cards, chevron expands details ]
[ TOP PERFORMERS — top 5 scorers across the league this week ]
[ STANDINGS — mini snapshot, W-L and points, tap through to full standings ]
```

1. **Week header** — bold week numeral with an accent bar, live pulse dot when games are in progress, sync freshness from the existing `liveSyncedAt`. Week picker stays.
2. **My matchup, pinned** — pulled to the top with a fuller treatment: both team chips, margin (+/−), win bar, projected total, and top scorers. Tapping still opens the matchup detail page.
3. **Matchup cards** — compact broadcast rows: team logos, names, actual vs projected, live pulse when in progress, yet-to-play count. A chevron expands in place to reveal the win bar, projected margin, and each side's top 3 scorers (headshots, position, points). Tap anywhere else opens the detail screen.
4. **Top performers** — the week's top 5 scorers across the whole league: headshot, name, position, team chip, big points numeral, projected-vs-actual context.
5. **Standings snapshot** — mini standings table (record, points for, this week's score) with the top 4–6 rows and a "full standings" link.

## Server data

- New sport-aware server fn `weekTopPerformers(leagueId, week)`: NFL reads this week's starter slots across all teams and ranks by actual points; NBA uses the hoops equivalent. Returns name, position, team code, headshot, points, projected. Registered in `engine.functions.ts` with a query option in `engine-queries.ts`.
- `getScoreboard` (and the hoops scoreboard) gains per-side `topStarters` (top 3 by points with headshot) so expanded cards and the pinned matchup have leader data without a second call.
- No new tables; everything derives from existing lineups, slots, and player tables.

## Visual language

- Broadcast-desk tokens reused from the live-sports work: dark panels, accent color bars, tabular big numerals, live pulse dot. No new colors outside `src/styles.css` tokens.
- Compact first: an ordinary phone shows the header, my matchup, and the first matchups without scrolling; everything below scrolls.
- Partial loading skeletons per section — no splash screen.
- Works identically for NFL and NBA leagues through the existing sport adapters.

## Verification

- Fantasy tests, typecheck, build.
- Mobile-width browser check of the scoreboard with sections rendering, expand working, and no console errors (needs a signed-in session in the preview — if one isn't available to me, I'll verify layout via the code paths and report what I couldn't see).
