# Lab: a new fantasy advice section

A fourth section in the top switcher, next to Fantasy, Scores and Stubs. It's for advice, not running a league. Anyone signed in can use it, with or without a league. It runs on your app leagues, Sleeper and ESPN leagues, or a quick manual roster. Football comes first. Every screen is built sport-aware, so basketball, college, baseball and hockey can be added later through adapters without rebuilding anything.

Your private Fantasy HQ stays separate and stays better. The public Lab uses the member trade values. Only your HQ uses the deeper private model: advanced stats, QB tiers, full-league sims and rival intel.

## Its own part of the app (between Stubs and Scores/Fantasy)
- **In the top switcher** as "Lab", placed after Fantasy and Scores and before Stubs. It uses the same-size button, with no extra badges or callouts.
- **Its own identity:** a Lab header with its own accent tint and icon, its own bottom tabs, and its own home screen. Inside it, the Fantasy bottom bar and League menu are replaced, so it feels like a separate place, the same way Scores does.
- **Lighter than Fantasy and Scores:** no live game pages, chat or league management. It links out to those instead.
- **Heavier than Stubs:** a full tab bar, setup, imports and 7 tools, compared with Stubs' single log.
- **Light entry points:** a small "Get advice in Lab" link on Trades, Players and My Team, without banners or pop-ups.

## Getting around (built for regular people)

```text
Home | Trade | Start/Sit | Waivers | Rankings | Playoffs | Ask
```
- **Bottom tabs on a phone** (5 main tabs, with "More" for the rest), and a side menu on wider screens.
- **Team picker at the top:** "Big Balls · My team", "Sleeper · Dynasty bros", "Manual team", or "+ Add a league".
- **First visit:** a 3-step setup (pick a sport, connect or enter a team, confirm scoring). Users can skip it and browse rankings.
- **Every screen follows one pattern:** a plain-English verdict first ("Accept, you win by a little"), then the reasons, then details you can open. Dense tables are hidden behind "See full numbers".
- **One color scale for grades** (A+ to F) everywhere, with a tap-to-explain "Why?" on every number.
- **Global player search** opens one shared player card from anywhere.
- No cash or betting language anywhere.

## 1. Home
- **This week's to-dos** for the selected team: empty or injured starters, bye weeks, waiver deadline, lineup lock times.
- **Top 3 moves:** the best trade idea, the best pickup and the best lineup change, each with the points it gains.
- **News on your players**, and **trending questions** that others are asking (anonymous).

## 2. Trade (the headline tool)
- **Calculator:** add players and picks on both sides. You get a verdict, a grade for each side, value bars and a fairness meter, plus a "make it fair" button that suggests what to add.
- **Fits your team:** your lineup before and after, the points shift for the rest of the season and the playoff weeks, and roster-spot math (2-for-1).
- **Trade finder:** pick a player you want or want to move. It shows realistic offers from each team in the league, checked so both sides would say yes.
- **Counter-offer helper**, **saved trades**, a **share card**, and an **"Ask friends"** poll.
- Works for app, Sleeper and ESPN leagues. With a manual team, it compares against league-average needs.

## 3. Start/Sit
- **Compare 2 to 4 players:** projection, floor and ceiling, matchup grade, kickoff time, injury and weather, ending in a clear "Start X".
- **Best lineup check** for the whole team, with a one-tap "show me the swaps".
- **Share card**, and an **"Ask friends to vote"** poll with live results.

## 4. Waivers
- **The best pickups for your roster**, ranked by how much they'd improve your lineup. Players who are out or on IR are left out by default, and kickers and defenses get their own streaming list.
- **Breakouts, handcuffs and stashes**, plus a **"who to drop"** suggestion.
- **FAAB bid range** using your league's budget, when the league uses FAAB.

## 5. Rankings
- **Weekly and rest-of-season rankings** with tiers by position, and the trend since last week.
- **Scoring presets** (PPR, half, standard, superflex, TE premium) or the user's real league scoring.
- **Compare up to 4 players** side by side.

## 6. Playoffs
- **Your players' matchups in fantasy playoff weeks**, with a grade and projection for each week.
- **Best playoff schedules** sorted by skill and schedule together (like your HQ), filterable by position and by mine / rostered / available.
- **Defenses and kickers to stream** in each playoff week.

## 7. Ask the Lab (free, no AI credits)
A search-style box that understands common fantasy questions and answers instantly from our numbers:
- "Jeanty or Hall this week?" opens Start/Sit.
- "Is Chase for Bijan and Pickens fair?" opens a Trade verdict.
- "Who should I pick up at RB?" opens the Waivers answer.
- "Should I drop X?" / "Rest-of-season value of X?" answer from the player card and value.
Each answer is written in a sentence using simple templates, with buttons to open the full tool. Suggested questions show while typing. If a question isn't understood, it offers the closest tools. It isn't open-ended chat.

## Importing leagues
- **Sleeper:** username, then pick leagues. Rosters, scoring, picks and FAAB come in from the public data.
- **ESPN:** paste a public league link or ID. Private ESPN leagues show a short guide to make the league public, since private ones need login cookies, which we won't ask for.
- **Manual:** type in players and pick a scoring preset.
- Imported leagues refresh when opened (at most every 15 minutes) and are private to the user who added them.

## Community
- **Share cards** for trades and start/sit picks (images made on the phone, like the box-score graphics).
- **Friend polls:** "Who do I start?" or "Accept this trade?" goes to your mutual friends. They vote from a notification or chat, and the poll closes at lock time.
- **Trending:** the most-searched players and most-checked trades this week, counted anonymously.

## What stays the same
Your Fantasy HQ, Trade Lab and Rank Gaps stay private in Site Admin. The member trade screens inside Fantasy stay where they are. They link over to the Lab for deeper help.

## Technical notes
- New top-level section `/lab/*` routes (index, trade, start-sit, waivers, rankings, playoffs, ask, setup), added to `WorldToggle` as "Lab". The existing admin route stays `/admin/trade-lab`.
- **Team source adapter:** `lab-sources.ts` normalizes app, Sleeper and ESPN leagues and manual teams into one shape `{ sport, scoring, roster slots, teams[], picks, faab }`. Players are matched by Sleeper/ESPN IDs to `nfl_players`, never by name.
- **Values:** public member values (`trade-value` / `player-value.server.ts` member path). The private `admin-trade-lab` model is never imported by `/lab` code, and a test asserts that.
- **Storage (RLS owner-only):** `lab_connections` (provider, external id, cached snapshot, refreshed_at), `lab_manual_teams`, `lab_saved_trades`. `lab_polls` and `lab_poll_votes` are readable by the owner and their mutual friends. `lab_trending` holds anonymous daily counters only (no user id) and is written by a server function.
- **Ask parser:** pure `lab-ask.ts` (intent + player-name resolution against the search index), unit-tested with many phrasings. No AI Gateway calls.
- **Sport registry:** each screen takes a sport adapter, and NFL ships first. The other sports start as "coming soon" in the picker.
- Mobile-first, sharing the existing player sheet, share-graphic canvas, and Friends/notifications for polls.

## Build order
1. Shell, nav, setup, team picker, manual teams and Sleeper import
2. Trade calculator, finder and share card
3. Start/Sit, lineup check and polls
4. Waivers, Rankings and Playoffs
5. ESPN import, Ask the Lab and trending
6. Phone-size pass and a signed-in end-to-end test with a Sleeper league
