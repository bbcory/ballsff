# Live Scores: smarter dates, full schedule, better looking

Three things: each sport gets its own dates (and always shows a game), a calendar to jump to any day this year, and a visual pass so the board looks sharp instead of plain.

## 1. Per-sport dates that always land on games

Today the date strip is always "2 days back → 2 days forward" from today, for every league. That's why NBA shows Sept 15/16/17 with nothing on them, and it's part of why NFL looks empty.

New behavior, per sport:

- Keep a stored index of which calendar days each league has games on, built from the league's public season schedule (pulled a month at a time and cached in our own tables, same as scores are cached now).
- The date strip is built from real game days for that league, not from raw calendar days. NFL shows its game days (Thu/Sun/Mon), NBA shows its next slate, and so on.
- Open a league with nothing scheduled today → it lands on the nearest day that has games (upcoming first; if the season hasn't started, opening night and the next 5-6 playing days).
- Season finished → it lands on the final game played (championship) and says so.
- Days keep friendly labels (Today / Yest / Tmrw) when they apply, otherwise weekday + date.

## 2. Missing NFL games for Sunday/Monday

The league feed does have Sunday's 13 games and Monday night's game for this week, but our database currently holds no NFL rows at all — only today's baseball. So the fetch-on-demand path for a past date isn't landing.

First step is to reproduce a date change on the NFL tab and read the server log to confirm the exact failure before changing anything. Whatever the cause, the date-index work above also makes this self-healing: days are filled from the schedule pull, not only from someone happening to open that day.

## 3. Calendar jump

- A small calendar button sits next to the date strip.
- Tapping it opens a month calendar for the current year for the selected league.
- Only days with games are selectable/highlighted; empty days are dimmed and not tappable.
- Picking a day loads that day's slate, and the date strip re-centers on it.
- Month arrows move through the year, pulling and caching any month not loaded yet.

## 4. Visual pass (clean, with more presence)

Scoreboard:
- Cards get real structure: team color accent on the winning/leading side, larger logos, stronger score typography, and clearer separation between status row, teams, and the odds/situation line.
- Live games get a distinct treatment — a subtle glow/edge and an animated LIVE pill — so they read instantly against finals and upcoming games.
- Finals dim slightly; upcoming games lean on start time, records, and spread.
- Red-zone and possession indicators get more obvious but stay small.
- League tabs become a sturdier segmented control with each league's mark, and a live-count badge when that league has games running.
- Header shows a compact summary (live count / how many games on this date).

Game center:
- Bigger scoreline header with both team colors, and the latest play highlighted as a hero card above the feed.
- Scoring and turnover plays get color-coded markers in the feed.

Constraints kept: mobile-first at 360-430px, no horizontal overflow, dark theme tokens only, no new sports, no fantasy scoring changes, no PWA.

## Technical notes

- New cached table for per-league scheduled game days plus a month-range collector using the existing public scoreboard feeds; `sport_games` stays the store for game rows.
- New public server functions: available game dates for a sport/year, and "resolve best date" used when a sport is opened with no date in the URL.
- Date resolution runs server-side so the first paint already has the right day.
- Components touched: `live.index.tsx`, `score-box.tsx`, `live-shell.tsx`, `live.$gameId.tsx`, `sports-config.ts`, sports scores server/query layers, plus a new calendar sheet component.

## 5. The Griffin / Jaidan trade

What the database actually shows right now:

- Trey McBride and Khalil Shakir are on **2 g!rls 1 kupp** (marked as acquired by trade).
- Garrett Wilson and Harold Fannin are on **Baby back Gibbs** (marked as acquired by trade).

So none of the four players were deleted — every one is still on a roster, and the trade is logged as executed. Two things to sort out:

- Confirm which of those two teams is Griffin's and which is Jaidan's. If Griffin is "2 g!rls 1 kupp", the swap went the wrong direction and needs reversing.
- Neither pair is in any starting lineup for this week, so they only appear in the bench/available section. Part of this fix is making traded-in players land in the receiving team's lineup view clearly (and flagging them as new arrivals) instead of quietly sitting outside the lineup.

Also spotted while looking: the "featured league" fallback ID in the code is off by one character from the real Big Balls league, so that join path points at a league that doesn't exist. Fixing that too.
