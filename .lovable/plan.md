# Player Trends — immersive expansion

Goal: the page is alive before any search, the search feels premium, and picking a player opens a rich trends view. Uses only data Lab already loads (pool + intel usage/extra); missing values stay blank.

## 1. Landing (before a player is picked)
- Hero header with the stats stamp ("Stats through Week X").
- Position switcher: All / QB / RB / WR / TE (sticky chips).
- "Last game's biggest usage moves" strip: horizontal cards with headshot, the stat that moved (snap %, target share, carry share) and an up/down arrow with before → now numbers. Tap opens that player.
- Main-stat leader boards per position, each a compact card with top 5 and a tiny sparkline of their last 5 weeks:
  - QB: fantasy pts, rush share, aDOT
  - RB: snap %, carry share, red-zone touches, target share
  - WR/TE: target share, air-yard share, WOPR, snap %
- Stat switcher on each board (tap the stat name to cycle) instead of many separate cards.
- "Role watch": players whose snap % rose 3 games in a row, and ones trending down (byes/missed games/injury-tagged excluded, same rules as Risers).

## 2. Search
- Replace the dashed "Search any player" button with a real sticky search bar (same feel as Lab Search): big input, live results with headshot, position/team, last-game snap % and points.
- Typing a team code (DET) lists that team's skill players.
- Recent history: last 5 opened players saved on the device, shown as avatar chips under the bar when empty; clear button.
- Results respect the position switcher.

## 3. Player view (after picking)
- Hero card: big headshot, team, role (e.g. "WR1 · 92% snaps"), injury tag, next opponent, and 4 headline tiles (last game PPR, last-3 avg, season avg, trend arrow).
- "What changed" chips: each key stat as last game vs last 3 vs season with colored deltas.
- Tabbed charts instead of one long scroll: Usage (snap, target, carry, air), Scoring (actual vs expected PPR), Red zone (RZ, goal-line), Efficiency (aDOT, YAC, separation, RYOE). Range switch (Last game/3/5/Season) and tap-a-week detail stay.
- Week strip with game result chip per week (opponent, points), bye/missed shown as gaps.
- Compare: up to 2 players via the new search, overlaid in the charts with a color legend.
- Prev/next arrows to move through the current position board without re-searching.
- Footer links: player page, Buy/Sell, Breakouts, Start/Sit.

## Technical details
- Rework `src/routes/lab.trends.tsx` into small components under `src/components/lab/trends/` (landing, search bar, hero, metric tabs).
- New pure helpers in `src/lib/trends-board.ts` (position leaders, multi-week streaks, sparkline series) built from `LabIntel.usage` / `extra`; add tests in `tests/trends-board.test.ts` for leader ordering and streak exclusions (bye, injury).
- Recent history in localStorage key `bb-lab-trends-recent` (max 5, read in useEffect).
- Search params: add `pos` alongside `player`.
- No database or server changes; Lab Search/PlayerPicker elsewhere unchanged.
