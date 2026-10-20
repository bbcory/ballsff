# Lab home redesign — clear hierarchy, even layout

Today every tool is the same small tile, groups have uneven counts (3 / 7 / 4 / 6) and Player Trends sits as an odd extra bar. New layout, top to bottom:

## 1. Top (unchanged in purpose, tidier)
- Sport chips and search bar stay; search becomes the clear first action.
- "This week" card stays (your projected total, lineup gain, top pickup, to-dos) but shorter and cleaner.

## 2. Key features — big 2x2 cards
Four large, equal cards with icon, name, one live line from real data and a subtle glow:
- **Trade** — "Grade any deal"
- **Start/Sit** — lineup gain if available, else "Who plays this week"
- **Waivers** — "Add X" when known
- **Player Trends** — biggest usage mover from last game ("Smith snaps 54% → 78%")

## 3. Spotlight strip
One swipeable row of 3–4 quick insight cards from existing boards: top breakout, top buy-low, top riser, highest implied total. Each opens its tool.

## 4. More tools — even, organized
- Remaining 16 tools in 4 equal groups of 4, shown as compact rows (icon, name, live preview line, arrow) inside one card per group:
  - **Find players:** Breakouts, Risers, Buy / Sell, Handcuffs
  - **Rankings:** Weekly, Rest of season, Leaders, Boom/Bust
  - **Matchups:** Defenses, Totals, Weather, Range
  - **Schedule:** Playoffs, Schedule, Byes, Over/Under
- Same height rows, same spacing everywhere — no lone tiles.

## 5. Bottom
Trending and Rising projections stay, side by side on wider screens.

## Technical details
- Add a `featured` flag and regroup in `src/components/lab/lab-tools.ts` (groups become Find players / Rankings / Matchups / Schedule; Decide removed). Search and Tools sheet keep working from the same list.
- New `FeaturedTools` and compact `ToolList` in `lab-ui.tsx`; `ToolGrid` (used by the Tools sheet) adopts the new groups.
- Rewrite `src/routes/lab.index.tsx` layout; add missing og:type/twitter:card to its head. Previews only from existing data; blank lines fall back to the blurb.
- No data or backend changes.
