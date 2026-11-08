# Fantasy Hockey, Baseball & College Football — Parity Audit (Nov 2026)

Goal: hockey (NHL), baseball (MLB) and college football (CFB) fantasy should be as close as possible to football and basketball. Everything that can carry over, carries over; each sport also gets the features its fantasy format is known for.

How the app is built today: football has its own engine. Basketball, hockey, baseball and college all run on one shared "daily lineup" engine (`src/lib/hoops.server.ts` — named for basketball, but it serves all four). That's good news: most league features already reach every daily sport. The gaps are basketball-only switches (`sport === "nba"`) that were never opened up, plus a few real bugs.

Legend: ✅ already works · 🔧 built in this pass · 🐛 bug fixed in this pass · ⏭ not in this pass (see bottom)

---

## 1. Already at parity (no work needed)

All four daily sports already share these with basketball:

- Draft room (snake, timer, autopick, quick draft, rookie drafts for dynasty), mock drafts
- Daily lineups with per-game locks, IR/BN, matchups, standings, playoff bracket + projected bracket
- Waivers + FAAB, free agents, 2-team trades with picks, trade history (Then/Now), trade block
- Power rankings, playoff odds (same Monte Carlo), roster rankings by position room
- League History / lore / GOAT Ladder / Record Book, Superlatives, War Room, recaps, punishment, rivalries
- Win-probability bar and win-history sheet on the matchup (recorded when the scoreboard is opened)
- Weekly rankings with games/starts (hockey goalie starts, baseball probable starters), MLB closer report, college slate
- Dynasty rankings board (hockey/baseball use the generic age model)
- Keeper / dynasty formats, custom points scoring, H2H categories standings
- Lab sport page (Rankings, Pickups, Trade, Start/Sit, Trends, Leaders) for hockey and baseball

## 2. Gaps found — engine

| # | Gap | NBA | NHL | MLB | CFB | Fix |
|---|-----|-----|-----|-----|-----|-----|
| E1 | Adds aren't logged as transactions | ✅ | ❌ | ❌ | ❌ | 🐛 Superlatives "best pickup", recaps and weekly add limits only saw basketball adds. Now every daily sport logs adds. |
| E2 | Weekly add limit enforced | ✅ | ❌ | ❌ | ❌ | 🔧 All daily sports. |
| E3 | IR only for injured players; healthy player on IR blocks adds | ✅ | ❌ | ❌ | ❌ | 🔧 All daily sports. Injury reading also learns baseball's 7-Day IL and hockey's Long-Term IR. |
| E4 | "Start active" / Optimize uses the true best lineup (restrictive slots first, swaps) | ✅ | ❌ | ❌ | ❌ | 🔧 All daily sports, using each sport's projection for that day (probable pitchers, confirmed goalies). |
| E5 | Matchup projection assumes the best lineup on future days | ✅ | ❌ | ❌ | ❌ | 🔧 Other sports carried today's lineup forward, so bench players' future games never counted in the projection or win odds. |
| E6 | Week grid (start/bench any day of the week) | ✅ | ❌ | ❌ | n/a | 🔧 Hockey and baseball. College plays once a week, so its roster page keeps the single-day view. Grid projections now respect probable pitchers / goalie starts. |
| E7 | "Best streams this week" | ✅ | ❌ | ❌ | ❌ | 🔧 All daily sports (college = best add for this week's game). |
| E8 | "Tonight" card on league home (live line, score, period) | ✅ | ❌ | ❌ | ❌ | 🔧 All daily sports, with the right period wording (P2, Top 5th, Q3). |
| E9 | Commissioner weekly limits (adds, games played) | ✅ | ❌ | ❌ | ❌ | 🔧 Card shows for every daily sport. The games-played cap already scored for every sport, it just had no way to set it. |
| E10 | Full-season schedule (week grid, future weeks, fantasy-playoff schedules) | ✅ | ❌ | ❌ | n/a | 🔧 Hockey and baseball now load every team's season schedule nightly, not just the next 7 days. |
| E11 | Injury alerts (status change, late scratch) | ✅ | ❌ | ❌ | ❌ | 🔧 Detected on the roster sync for every sport. |
| E12 | Nightly win-odds history | ✅ | ✅ | ✅ | ❌ | 🔧 College added to the nightly job. |
| E13 | Best ball | n/a | ❌ | ❌ | ❌ | 🔧 Football had it; the toggle was hidden for every daily sport. Now each day's best scorers start automatically (real points once a game has a line, projection before). IR is the only spot a manager sets. |

## 3. Gaps found — categories leagues (the main hockey/baseball format)

| # | Gap | Fix |
|---|-----|-----|
| C1 | 🐛 **Baseball ERA and WHIP categories always tied.** They had no formula, so both sides read 0. | Real formulas: ERA = ER × 9 / IP, WHIP = (H + BB) / IP. |
| C2 | Live matchup showed fantasy points, not the category score, in categories leagues (all daily sports). | Matchup page now shows the category score (e.g. 6-3-1) and a category-by-category board. |
| C3 | Few category options | Baseball adds OBP, SLG, Holds, Saves+Holds, Quality Starts, K/9, Losses, Hitter K. Hockey adds SV%, GAA, PIM, Faceoffs won, Shots against. |

## 4. Gaps found — Lab

| # | Gap | Fix |
|---|-----|-----|
| L1 | Schedule (games by team, streamers, fantasy-playoff schedule) — basketball only | 🔧 Hockey and baseball. |
| L2 | Matchups (points allowed by position) — basketball only | 🔧 Hockey (forwards / defense / goalies) and baseball (hitters / starters / relievers). |
| L3 | Opportunity (teams missing regulars, who benefits, playing time going up) | 🔧 Hockey (ice time) and baseball (plate appearances / innings). |
| L4 | Buy low / Sell high | 🔧 Hockey and baseball. |
| L5 | Trade values against the waiver line (Lab trade tool, trade grades, lineup impact) | 🔧 Hockey and baseball. |

## 5. Sport-specific features (new)

Things these formats are known for that football/basketball fantasy don't have:

**Baseball**
- 🔧 **Pitcher starts limit** (commissioner setting, ESPN default is 7): starts past the weekly cap don't score. Stops managers from streaming 15 starters a week.
- 🔧 **Probable pitcher alerts**: "Your starter isn't pitching today" (he's in your lineup but not the probable) and "X is starting today but on your bench".
- 🔧 **Quality starts** tracked from box scores (6+ IP, 3 or fewer ER).

**Hockey**
- 🔧 **Goalie starts limit** (commissioner setting): goalie games past the weekly cap don't score.
- 🔧 **Goalie confirmation alerts**: your starting-lineup goalie isn't the confirmed starter tonight, or your benched goalie is.
- 🔧 Save %, GAA and faceoffs-won categories.

**College football** (already has its own rules: Team Offense slot, Power Four pool, championship and bowl weeks)
- 🔧 Injury alerts and win-odds history (above).

## 6. Second pass (Nov 8, 2026) — the rest of the list

- ✅ **3- and 4-team trades**: already worked. Daily leagues use the shared trade system (`transactions.server.ts` proposeMultiTrade, the "3–4 teams" builder on Trades), which moves `fantasy_rosters` and daily-sport picks. The two-team `proposeHoopsTrade` this audit flagged is an older path the UI no longer uses.
- 🔧 **Knockout / guillotine** for basketball, hockey and baseball: same rules and Chopping Block as football. The lowest score goes out once every game of the week is final (checked with each sport refresh, so Monday morning); the final is the season's last week. Eliminated teams can't set lineups or add players. College stays redraft/dynasty.
- 🔧 **College in the Lab**: Rankings, Matchups (points allowed to QB/RB/WR/TE by defense), Opportunity, Buy/Sell, Pickups ("rostered" = share of BB Sports college leagues, since ESPN has no college fantasy game), Trade, Start/Sit, Trends, Leaders.
- 🔧 **Hockey/baseball projection model** (`daily-projection.ts`, tested): last season as the prior (worth 20 games for skaters, 12 for goalies, 45 for hitters, 8 for pitchers), this season by games played, recent box scores on top (up to 30% hockey / 25% baseball). Pinch-hit, mop-up and relief-goalie games don't count as form. Opponent matchup factors (what each team allows to each position group over 30 days, shrunk on small samples, capped at ±15%) adjust every day value. Migration `0197` stores last season next to this season.
- 🔧 **Hockey hits/blocks/faceoffs**: the season feed leaves them blank, so the model takes them from box scores.
- 🔧 **Roto scoring** (basketball, hockey, baseball): new "Roto" format at league creation. Teams are ranked in every category on season totals (best = one point per team, ties split); standings show roto points with a tap-open category table; playoff seeds follow roto order and playoff rounds are decided head-to-head by categories. Playoff odds are off for roto. Migration `0196` allows the format.
- 🔧 **Weekly lineup lock**: "Lineups lock → Weekly" for basketball/hockey/baseball. One lineup for the week, locked at the week's first game; Best lineup ranks players by projected points for the whole week. Also fixed: the existing "First game of the day" option was saved but never enforced for daily sports — it is now.

Not built (no data source): a graded nightly hockey/baseball model like basketball's (basketball's is anchored to ESPN's fantasy projections; ESPN publishes none we can read for hockey/baseball in the same feed).

---

## Status (Nov 7, 2026)

Everything marked 🔧/🐛 above shipped together (phone session; see `docs/phone-session-changes.md`). One migration: `0195_daily_starts_limit` (adds `hoops_leagues.max_starts_week`). Until it's applied, the starts limit simply reads as "no limit" and saving it explains that the database update is needed.

Notes for whoever picks up the ⏭ list:
- Category stats added to box scores (`qs`, NHL `gmin`, `fow`) only exist on games synced after this change; earlier weeks show "—" for GAA and 0 for QS/FOW. ERA, WHIP, OBP, SLG, K/9, SV% use stats every stored game already has.
- Hockey/baseball trade values use season value per team game (`HoopsPlayer.value`), so a goalie's share of starts and a pitcher's rotation turns are priced in; basketball keeps the per-game projection.
- `dayValue()` in hoops.server.ts is the one place a player's value for a day comes from (optimizer, matchup projection, week grid, streams, Today card, best ball).
