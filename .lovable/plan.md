# Player card: season schedule tab

Add a second tab inside the player pop-up card so you can flip between the current
"Overview" (stats, news, status) and a new "Schedule" view showing every week of the
player's season.

## What you'll see

Tapping a player anywhere still slides up their card. At the top there are now two tabs:

- **Overview** — exactly what is there today.
- **Schedule** — one row per week, week 1 through the end of the regular season:
  - Week number and the opponent (vs DAL / @ KC), bye weeks marked clearly
  - A matchup rating from 1 to 10, color coded easy (green) to brutal (red), same
    look as the strength-of-schedule ratings already used in Matchups
  - The projection for that week
  - For weeks already played, the actual points scored instead of a projection,
    so the schedule doubles as a game log

The same Schedule tab appears on the full player details page.

## About the projection and the grade

Two honesty notes, because ESPN limits what is public:

- ESPN only publishes a real projection for the current week (and weeks already
  scored). For future weeks there is no ESPN number to show, so those rows show an
  estimate built from the player's own season projection spread over their remaining
  games, nudged up or down by the matchup rating. Rows carry a small "est." marker so
  it's obvious which are ESPN's and which are ours. As each week becomes current, the
  real ESPN projection replaces the estimate automatically.
- ESPN also does not publish a matchup grade. The rating is computed here from how
  strong each opponent's defense is, so a player facing a top defense gets a hard
  rating and a player facing a weak one gets an easy rating. Same 1-10 scale already
  used elsewhere in the app, so it reads consistently.

## Technical notes

- `src/lib/espn-players.server.ts`
  - New `fetchFullProSchedule()`: one call to `?view=proTeamSchedules_wl` returns
    `proGamesByScoringPeriod` for every pro team, giving opponent + home/away for all
    18 weeks plus `byeWeek`. Replaces the current per-week loop (which fires one fetch
    per week) with a single cached fetch.
  - New `buildDefenseStrength()`: derive a per-pro-team defensive strength index from
    the D/ST entries already present in the catalog (season points / rank), normalized
    to a 1-10 difficulty rating.
  - Extend `EspnPlayerDetail` with `schedule: EspnPlayerGame[]`
    (`week`, `opponent`, `home`, `bye`, `rating` 1-10, `ratingLabel`,
    `projection`, `projectionIsEstimate`, `actual | null`, `played`).
  - Build schedule rows in `fetchEspnPlayerDetail()` by merging: full pro schedule,
    the weekly actuals already parsed there, ESPN's `statSourceId === 1` rows where
    present, and the estimate fallback for remaining weeks.
- `src/components/league/player-quick-view.tsx` — wrap the body in shadcn `Tabs`
  (Overview / Schedule); Schedule reads `espnPlayerDetailQuery(playerId, week)` so the
  sheet lazily loads detail only when that tab is opened. Keep the sheet height capped
  and the schedule list scrollable inside it.
- `src/lib/player-sheet.tsx` — pass `playerId` through so the sheet can run the detail
  query.
- `src/routes/_league/players.$playerId.tsx` — add the same Schedule section using the
  shared row component, reusing the existing weekly-results data.
- New shared `ScheduleRow` / rating pill component under `src/components/league/` so
  sheet and detail page stay identical.
