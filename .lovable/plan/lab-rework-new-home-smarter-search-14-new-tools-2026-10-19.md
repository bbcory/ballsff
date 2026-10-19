# Lab rework: new home, smarter search, 14 new tools

Everything that's already in the Lab stays: the trade calculator, start/sit, waivers, rankings, playoffs, polls, leagues and Ask. This adds a new home, better search and new tools. The rest of the app's look stays the same.

## 1. New Lab home (a dashboard, not a list)
- **Top:** a big search bar and a "This week" strip with 3 large numbers: your projected points, how many points your best lineup swap gains, and your top pickup's value.
- **Feature grid:** large cards grouped under clear headers. Each card shows an icon, a short name, and one live number or player as a preview.
  - **Decide:** Trade, Start/Sit, Range of outcomes
  - **Find players:** Waivers, Waiver risers, Handcuffs, Trade targets, Over/understarted
  - **Rankings:** Weekly, Rest of season, Boom/Bust, Target leaders
  - **Schedule:** Playoffs, Strength of schedule, Bye planner, Points allowed, Implied totals, Weather/script
- Below the grid: your to-dos, then trending questions and polls, kept compact.
- The bottom tabs become Home, Trade, Start/Sit, Search and Tools. Tools opens the full grid.
- Colors: the dark theme and the app's blue lead, with Lab teal kept only as a small accent. Every page uses the same card, header and spacing pattern.

## 2. Search rework
- Suggestions show up as you type: players (with headshot, position, team, this week's projection), tools ("handcuff", "bye"), and teams.
- It forgives typos and short names: "jsn", "amon ra", "cmc", last name only, missing apostrophes.
- Better question understanding: "who should I start", "X or Y", "trade X for Y", "pickups at RB", "Bijan handcuff", "who's on bye week 9", "Chase rest of season", "X floor/ceiling".
- Tapping a player opens a player card: projection range, matchup, role, rest-of-season rank, and buttons for Trade, Start/Sit and Range.
- Recent searches are saved on your device. If nothing matches, it says so and suggests what to try.

## 3. New tools
Every tool page has a title, a one-line explanation, filter chips (position, and Week or Season where it fits), and big-number cards. Missing stats show a dash, and nothing is made up. Empty pages explain what will show up once data is available.

1. **Handcuffs:** each team's lead RB, with the backup and a third RB if he has a real role. Shows the backup's carry/target share, his projected points if the starter sits, the starter's injury status, and a one-line reason. Sorted by points if the starter sits. Backups come from how carries are actually split, since we don't have depth charts.
2. **Start/Sit:** each player gets a projection, matchup rank, last-3-week usage and a one-sentence reason. Side by side for 2–4 players. The current view stays.
3. **Waiver risers:** players whose target or carry share jumped last week, sorted by the size of the jump, with a FAAB range. Snap share shows a dash because the feed doesn't have it.
4. **Boom/Bust:** highest floors and ceilings this week, plus the steadiest and most up-and-down players over the last 4 weeks.
5. **Points allowed:** every defense ranked by points allowed to QB, RB, WR and TE, for the full season and the last 3 games.
6. **Implied totals:** each team's expected points from the game lines, with the top ones flagged and a quick stack note where it's obvious (QB plus his top target).
7. **Rest-of-season rankings:** a separate tab next to weekly, with ▲/▼ movement since last week. It starts saving a weekly snapshot now, so movement shows up from next week.
8. **Trade targets:** buy-low players (usage up, value lagging) and sell-high players (points running ahead of usage). The trade calculator doesn't change.
9. **Bye planner:** each upcoming week shows who's on bye (your players highlighted) and the best available replacements at those positions.
10. **Strength of schedule:** how hard each team's remaining schedule is by position, with a playoff-weeks toggle.
11. **Over/understarted:** widely rostered players who keep finishing outside the top 12, and low-owned players who keep finishing high. This uses roster % because start % isn't available.
12. **Range of outcomes:** floor, median and ceiling bars for key players and your own roster.
13. **Weather and game script:** one line per game when there's wind of 15 mph or more, a 50% or higher chance of rain, or a spread of 7 or more.
14. **Target and touch leaders:** targets, air-yard share and carries for the week and the season. Red-zone and goal-line touches show a dash for now because the feed doesn't have them.

## Technical details
- Data sources: nfl_advanced_weekly (target/air/carry share, last 4–6 weeks), nfl_player_weeks (points history), nfl_dvp, game_odds (implied totals and spreads), game_weather, nfl_games (byes and schedule), and the existing Lab pool (projections, values, roster %).
- Add a `getLabIntel` server function that builds all of the new boards in one go, cached per scoring setup for about 10 minutes like the pool. Board logic goes in a client-safe `src/lib/lab-boards.ts` with unit tests (handcuff order, riser jump, flag thresholds, dashes for missing data).
- One new table, `lab_ros_snapshots` (week, player, rank), filled when the board is built so movement can be shown. It's public read-only reference data.
- Search: fuzzy matching and a nickname list in `lab-ask.ts`, a new `/lab/search` route with a typeahead, and more question patterns. Existing parser tests stay, and new ones are added.
- New routes are thin pages using a shared `LabToolPage` layout and stat-card pieces. The home becomes a grid driven by a tool registry so the cards and the Tools menu stay in sync.
- The rule that the Lab never uses the private Fantasy HQ model stays in place.
