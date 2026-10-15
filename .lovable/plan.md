# Fantasy HQ: the Trade Lab grows into your private fantasy hub

The Trade Lab stays in Site Admin and only you can open it, checked on the server. It becomes a full hub built around Big Balls. It opens on your team by default, and any team can be picked from a switcher at the top.

## Layout
A top bar shows your team (with a switcher), your record, and your playoff odds. Below it are tabs that scroll sideways on a phone:

```text
My Team | Trade Machine | Playoff Matchups | Waiver Intel | League Intel | Rank Gaps
```

## 1. My Team (opens first)
- **Team report card:** an overall grade and a grade for each position (QB, RB, WR, TE, FLEX, K, DEF). Each grade compares your starters to the league average and the best team.
- **Strengths and holes**, explained in plain language. Example: "WR2 is 4.1 pts/wk below league average."
- **Player list:** every player with a value grade (1–99), rest-of-season projection, average points, recent trend, usage trend, injury, bye week and playoff schedule grade. Tap a player for a breakdown of his projection, including why it is up or down.
- **Buy / sell / hold calls for each player.** These compare our value with outside values: players others rate higher are sell-high, players they rate lower are buy-low.
- **Bye-week and injury-risk warnings** for the coming weeks.

## 2. Trade Machine (starts with your team)
- Your team is side A. You pick side B, and you can swap your team out if you want.
- Keeps everything the Lab already does: grades, ranges, playoff weighting, win and playoff odds, make-it-fair, counter-offers, trade finder, saved deals, share card and history.
- **New:** "Best trades for me" ranks realistic deals with every team that help your lineup and that the other team would also take.
- **New:** lineup before and after, plus the change in playoff-week points for each side.

## 3. Playoff Matchups (fantasy weeks 15–17, from league settings)
- **My players:** each player's opponent for each playoff week, a matchup grade (A–F, how that defense does against his position), a projection for each week, and his total playoff projection. A switch shows the rest of the league's players too.
- **Best playoff schedules:** players with the best matchups in weeks 15–17. Filter by position and by mine / rostered / free agents, and sort by playoff projection or schedule grade.
- **Defenses and kickers to stream** each playoff week.

## 4. Waiver Intel
- The best free agents for your team specifically. They are ranked by how much they would improve your starting lineup, not just raw points.
- Breakout watch (usage climbing), handcuffs for your running backs, a suggested FAAB bid range, and a "who to drop" pick from your bench.

## 5. League Intel
- Power rankings by true strength (projected lineup), playoff odds for every team, and remaining strength of schedule.
- Each team's needs and surplus, so you know who to trade with.
- A rival watch: your next opponent and your projected win chance this week.

## 6. Rank Gaps
The existing report moves here unchanged.

## User friendliness
- Each screen leads with one plain-language takeaway, such as "Sell Hurts now — market rates him 30% higher than we do."
- Grades are color-coded the same way everywhere, and players open the same detail sheet.
- Phone-first, compact rows.

## Technical notes
- Single server endpoint `getFantasyHq({ teamId })`, admin-checked via `has_role`, building on `buildLabBoard` in `admin-trade-lab.server.ts`. Default team = the admin's own team in the featured league.
- Playoff matchups: NFL schedule for `settings.schedule.playoff_weeks` from `nfl_games` (fall back to ESPN schedule if not yet synced), matchup grade from `getGradeTable` (DvP) with league scoring, weekly projection = ROS per-week projection × matchup factor.
- Team and position grades, waiver lineup-gain and buy/sell flags as pure helpers in `src/lib/trade-lab.ts` with tests in `tests/trade-lab.test.ts`.
- Route `admin_.trade-lab.tsx` becomes the tabbed hub; Rank Gaps page reused as a tab. No member-facing tools change.
