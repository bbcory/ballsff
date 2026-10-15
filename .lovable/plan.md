# Fantasy HQ: the Trade Lab becomes your private fantasy guru

The Trade Lab stays in Site Admin and only you can open it, checked on the server. It becomes a full hub built around Big Balls. It opens on your team, and any team can be picked from a switcher at the top.

## Navigation (easy to get around)
- **Sticky top bar:** your team (with a switcher), record, seed, playoff odds, and a "This week" headline.
- **Sideways tab strip on a phone, side menu on wider screens:**

```text
Briefing | My Team | Trade Machine | Playoffs | Waivers | Matchup | League | Players | Rank Gaps
```
- **Global search** for any player. It opens one shared player sheet from every tab.
- Every screen follows the same pattern: **one plain-language takeaway at the top**, a summary, then the details.
- The same color-coded grade chips (A+ to F, and 1–99) appear everywhere. Every table can be sorted and filtered, and your choices are remembered on this device.
- Pull to refresh, with an "updated X min ago" stamp.

## 1. Briefing (home)
- **To-dos for this week:** lineup problems, injured or bye starters, and players stuck on IR who could come back.
- **Your top 3 moves**, the best trade, pickup and lineup change, each with the points it's expected to gain.
- **Key news** for your players. Your start/sit decisions for this week.
- **What changed since last visit:** projection jumps, injuries, and value risers and fallers.

## 2. My Team
- **Team report card:** an overall grade and a grade for each position. Each compares your starters to the league average and the best team. Starter, depth and playoff-schedule grades are shown separately.
- **Strengths and holes**, explained in plain language.
- **Player list:** value grade, rest-of-season projection, average points, floor and ceiling, how consistent he is (boom/bust rate), trend, usage (snaps, targets, carries, red-zone), injury, bye, and playoff grade.
- **Buy / sell / hold calls for each player**, based on how our value compares with the market.
- **Bye and injury warnings**, roster spots you're wasting, and handcuffs you're missing.
- **Best lineup check:** whether your current starters match our recommended lineup.

## 3. Trade Machine (starts with your team)
- Keeps everything the Lab already does: grades, ranges, playoff weighting, win and playoff odds, make-it-fair, counter-offers, finder, saved deals, share card and history.
- **Best trades for me:** realistic deals with every team, checked so the other side would also say yes.
- **Lineup before and after**, how points shift across the rest of the season and the playoff weeks, and how the change moves your playoff and title odds.
- **Draft picks** included in trades, plus 2-for-1 and 3-for-2 roster-spot math.
- **Partner fit:** what each team needs and how much they have to spare.
- **Trade deadline countdown.**

## 4. Playoffs (fantasy weeks 15–17)
- **My players:** opponent, matchup grade and projection for each playoff week, plus the total. A switch shows the rest of the league's players too.
- **Best playoff schedules:** filter by position and by mine / rostered / free agents.
- **Defenses and kickers to stream** for each week, and a plan to pick them up ahead of time.
- **Weather and dome flags** for late-season outdoor games, once the forecast is available.
- **Your likely playoff path:** your projected seed and likely opponents.
- **Championship odds** for every team.

## 5. Waivers
- **The best free agents for you**, ranked by how much they would improve your lineup.
- **Breakouts** (usage rising), **handcuffs**, players to grab early before their matchups, and a "who to drop" suggestion.
- **FAAB help:** a suggested bid range, what other teams have left to spend, and your budget plan.
- **Waiver priority view** and a list of players who are game-locked right now.

## 6. Matchup (this week)
- Your projected score against your opponent, with win odds and floor/ceiling ranges.
- **Start/sit calls** at each slot, and players who could swing the result.
- **Kickoff times** for every player on both sides.

## 7. League
- **Power rankings** by true strength, **playoff and title odds**, and remaining **strength of schedule**.
- **Each team:** needs, surplus, how active they are in trades, FAAB left, and their best and worst rated assets.
- **Rival watch**, and the **league's trade and transaction history**.

## 8. Players (the whole player pool)
- A full board, sortable by value, rest-of-season projection, playoff projection, average points, trend, usage or market gap.
- **Compare up to 4 players** side by side.
- **Tiers by position** for the rest of the season.

## 9. Rank Gaps
The existing report, moved to a tab.

## Technical notes
- One server endpoint, `getFantasyHq({ teamId })`, plus lazy loaders for each tab so the first screen loads fast. All admin-checked with `has_role` and built on `buildLabBoard`. The default team is the admin's own team in the featured league.
- Playoff and weekly matchups come from `nfl_games` for `schedule.playoff_weeks`, with the ESPN schedule as a fallback. Matchup grade uses `getGradeTable` (opponent strength against each position) with league scoring. Weekly projection = rest-of-season per-week projection × matchup factor.
- Win, playoff and title odds come from a Monte Carlo simulation over the remaining schedule, using projection ranges.
- Grades, lineup gain, buy/sell flags, consistency and tiers are pure helpers in `src/lib/trade-lab.ts` (split into a `fantasy-hq/` folder if it grows), tested in `tests/trade-lab.test.ts`.
- "Since last visit" uses a device-cached snapshot; nothing new is stored on the server.
- `admin_.trade-lab.tsx` becomes the tabbed hub. No member-facing tools change.
