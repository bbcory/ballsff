# Badges, Weekly Awards & Trophy Room

A permanent achievement layer for the league: weekly awards that rotate every week, season and playoff awards at year end, and a small set of rare badges that show up next to team names.

## Weekly awards (auto from ESPN, 4 per week)

Computed from the week's real scores, so they settle themselves every week:

- **Crown** — highest score of the week
- **Hammer** — biggest blowout (largest margin of victory)
- **Toilet** — lowest score of the week
- **Photo Finish** — winner of the closest matchup

Plus one optional **Commissioner's Pick** you can write in each week (title + who + a line of text) for the funny, subjective stuff.

Weekly awards are recognition, not badges — they are the currency that badges are built from. Once a week's games are final the results are saved permanently, so in December you can still pull up "Week 4 biggest blowout."

## Badges (rare and permanent)

Badges only come from big things or from stacking weekly awards. Target: most people have 0–1, a strong season gets you 2–3.

Legacy / one-off (you grant these by hand):
- **Champion ring** — one per title, shows the year. Starting set: Cory (Buck-ees) 2023.
- Room to hand-grant any custom badge you invent later (name, icon, color, year, reason).

Season-end, awarded automatically when you close the season:
- **Champion** — playoff winner
- **Points Crown** — most total points scored on the year
- **Regular Season Banner** — best regular-season record

Earned from weekly awards (the "locked in" tier):
- **Scoreboard King** — 3+ weekly Crowns in one season
- **Sledgehammer** — 3+ weekly Hammers in one season
- **Toilet Seat** — 3+ weekly Toilets in one season (a badge you don't want)

Each badge is a small icon with a color and a tooltip saying what it is and when it was earned. They intentionally stay scarce; the catalog is editable so you can add or retire badges without new code.

## Where they show up

- **Matchup screens** — small badge row under each team name, on the home-screen matchup and the full matchup page.
- **Home screen** — a "This Week's Awards" card with the 4 winners (and your Commissioner's Pick), placed under your matchup.
- **Trophy Room** — a new tab: every team's badge case, plus the full award history browsable by week and season, and a leaderboard of who has won what most.
- **Standings / rosters** — badges beside team names where they fit without clutter.

## Commissioner controls

A new **Awards** tab in the commissioner area:
- See the auto-computed winners for any week; override any of them if ESPN gets weird.
- Write the weekly Commissioner's Pick.
- Grant or remove any badge from any team, with a year and a note.
- Edit the badge catalog (name, icon, color, description, rarity).
- "Close season" button that runs the season-end and streak badge awards.

## Technical notes

New tables (with grants, RLS, public read, commissioner writes through server functions):
- `badge_definitions` — slug, name, description, icon key, color, tier, active flag.
- `team_badges` — team_id, badge slug, season, note, awarded_at, source (manual vs auto). Unique per team/badge/season.
- `weekly_awards` — season, week, award kind, espn_team_id, value (score or margin), opponent, note, is_override. Unique per season/week/kind.

Logic:
- `src/lib/awards.ts` — pure functions computing the four weekly winners from the existing `EspnMatchup` data already loaded by `espnLeagueQuery`, plus season totals.
- `src/lib/awards.functions.ts` — server functions: read awards/badges, persist a finalized week, commissioner override, grant/revoke badge, run season close.
- Finalization: when a week's matchups are all final and no row exists yet, that week's results are written once and never recomputed. Streak badges are evaluated on write.
- `src/components/league/badge-row.tsx` — the small badge chips, reused on matchups, standings, trophy room.
- `src/routes/_league/trophy-room.tsx` — new route, added to the nav group with League.
- Existing check-in / my-team highlighting is reused for "you" styling.

First data load seeds the badge catalog and Cory's 2023 ring.
