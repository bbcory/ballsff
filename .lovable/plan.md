# BB Fantasy — mobile cleanup pass

Goal: clean premium sportsbook feel, less clutter, and your live score first.
No features removed, no backend changes. Work happens in small passes.

## Pass 1 — Home screen rebuild

Home becomes a short, ordered screen instead of a long stack of same-looking boxes:

1. **Your matchup, big.** Both team names/logos, live scores in large type, projected
   finish with the up/down arrow, win probability-style bar showing who's ahead, and
   a "Full box score" tap target. This is the first thing on screen, above the fold.
2. **Rest of the league.** Compact one-line rows for the other games (team, score,
   team, score) so you can scan the whole week without switching tabs.
3. **Weekly recap** — the existing hero, moved below the scores, collapsed to a
   headline + short body with a "Read recap" expand.
4. **Standings + power rankings** as one compact card with a small toggle between
   the two, instead of two full sections.
5. **Awards, roster grades, top-5 by position, league news, announcements** stay,
   but each collapses to a compact card with the top item visible and the rest one
   tap away.

Removed from home: the full-screen "BB FANTASY 2026" banner (the header already
says it), and the duplicate recap/awards blocks that currently appear twice.

## Pass 2 — Navigation

Bottom tabs become: **Home · Scores · Chat · Players · League**.

- "Scores" is the current Matchups screen (scoreboard + standings + strength of
  schedule lower down), since your own matchup now lives on Home.
- League stays the slide-up menu; commissioner links get their own clearly marked
  group at the bottom of that menu so member and commish tools stop blending.
- Profile stays as the top-right icon.

## Pass 3 — Visual system

- Tighter type scale: bump the smallest 9–10px labels up to readable sizes, reserve
  the condensed display face for scores and headings only.
- One card style with three weights: hero (your matchup), standard, and quiet.
  Right now everything is the same weight, which is why nothing stands out.
- Numbers get a consistent tabular treatment so scores line up.
- Minimum 44px tap targets on refresh buttons, week pickers, and inline links.
- Keep safe-area padding for notch and home indicator; no horizontal scroll at 360px.

## Pass 4 — Screen cleanups

- **Scores:** matchup cards get a clearer winner/leader treatment; strength of
  schedule collapses by default.
- **Matchup detail:** keep the side-by-side lineup, tighten spacing and label sizes.
- **Players:** sticky search + filter chips so they don't scroll away; lighter rows.
- **Chat:** unchanged behavior, tightened bubbles and input spacing for one-handed use.

## Technical notes

- Home (`src/routes/_league/index.tsx`) is split into small components under
  `src/components/league/home/` — hero matchup, league scoreboard, collapsible
  section card — so the route file stops being a 770-line page.
- New shared `SectionCard` (collapsible, three visual weights) replaces the repeated
  inline `<section className="panel …">` blocks.
- Tab change in `src/routes/_league/route.tsx`: Matchups tab label/icon becomes
  Scores, still routing to `/matchups`; the route path stays so existing links and
  published URLs keep working.
- Typography/spacing/tap-target tokens added in `src/styles.css`; no hardcoded
  colors in components.
- No changes to ESPN fetching, auth, chat, or database schema.
