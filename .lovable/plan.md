# Player popup everywhere + free agents you can actually add

Two things: one player card that opens from any player name or photo in the app, and a real ESPN-style free agent / waiver system behind its "Add" button.

## 1. One player card, built on our own data

Today the slide-up card only works on the old ESPN screens. It gets rebuilt on our own player IDs so it opens from anywhere.

What's inside the card:
- Photo, name, position, NFL team, overall and position rank, injury designation.
- Live line for this week: current points, live projection, opponent, and game state (pregame / in progress with quarter and clock / final).
- Week-by-week fantasy point log for the season, from our own scoring.
- Remaining schedule for that player's NFL team.
- Latest news headlines for that player, pulled from a free public NFL news feed and cached on our side so the card stays fast and still works if the feed is down. If no news exists, the card says so instead of showing a blank space.
- Rostered-by line: which team owns them, or "Free agent".
- Action button at the bottom: Add, Drop, or nothing, depending on the situation (details below).

Where it opens: Players list, Roster, Scores and the matchup detail, standings, trades and trade calculator, draft and draft board, and the player cards in chat. Every player name, photo and row becomes tappable.

## 2. Free agents on the Players tab

- A clear Free agents / All / Rostered switch at the top, with the position filters and search that already exist.
- Free agent rows are sorted by rank so the best available is first, and each row shows rank, position, team, injury and this week's projection.
- Tapping any row opens the player card.

## 3. Adding a player, ESPN-style waivers

Matching how ESPN handles it:

- Every unrostered player is either a **free agent** (add goes through immediately) or **on waivers** (you place a claim that processes later).
- A player who gets dropped goes on waivers for the league's waiver period, then becomes a free agent automatically if nobody claims them.
- Claims process at the league's waiver day and time (already in league settings; default Wednesday 3:00 AM).
- Rolling priority: teams have a waiver order, the team highest in the order wins a contested claim, and a winning team drops to the bottom of the order. For leagues set to FAAB, the highest bid wins and the budget is spent; ties break on waiver order.
- Leagues set to "no waivers" skip all of this and every unrostered player is an instant add.
- Players are locked once their NFL game kicks off, as in ESPN.
- Pending claims are visible and cancellable, and every completed add, drop and claim is written to the league transaction log.

**Roster full:** the card tells you your roster is full and points you to the Roster screen to drop someone first, then come back and add. (Your choice.)

## 4. Commissioner and admin

Commissioners and the site admin keep their existing ability to force a move and can also process waivers early or reorder the waiver priority list.

## Technical notes

- New tables: `waiver_claims` (league, team, player, drop player, bid, priority, status, processed timestamp) and a `waiver_until` timestamp plus waiver order column on teams; new `player_news` cache table.
- Player card becomes `PlayerQuickViewV2`, driven by a `playerDetail` server function returning profile, live line, weekly log, team schedule (from cached `nfl_games`) and cached news. The provider moves from numeric ESPN IDs to our player UUIDs; the old ESPN screens keep their own card until those screens are retired.
- News fetched server-side on a short cache window, stored in `player_news`, never called from the browser.
- Waiver processing lives in `src/lib/waivers.server.ts` with a scheduled job hitting a public API route at the league's process time, plus a commissioner "process now" action; add/drop still routes through the existing `addDropPlayer` so the transaction log and roster limits stay in one place.
- Game-time lock uses the cached `nfl_games` kickoff times already synced for live scoring.
