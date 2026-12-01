/** Pure helpers for What's New notes (tested). */

/**
 * Key user-facing changes waiting for a note, newest first. Add a line here
 * whenever a notable feature ships (skip small bug fixes). "Text | /path"
 * gives the bullet a "Take me there" link.
 */
export const RECENT_HIGHLIGHTS: string[] = [
  "New Fantasy home: your matchup up top, small tiles for the playoff race, the Race to the 1.01, projection moves and your free pack, and one block with tabs for Standings, Activity, News and More. A lot less scrolling | /",
  "Depth Charts (Lab): every NFL team's order at QB, RB, WR and TE from who has actually been playing — snaps, carries and targets over each player's last three games. See who moved up or down after the latest week, and where your own players stand | /lab/depth-charts",
  "League Snapshot: one tap copies your whole league — rules, standings, every roster with values and stats, picks, the draft, trades and adds — as one block of text to paste into any AI chat and ask about your league | /snapshot",
  "Race to the 1.01 (dynasty football): see who leads the race for next year's first rookie pick under your league's own rule, with every team listed. It counts this week's scores as they come in, shows the gap to the leader and who moved, and tells you where each playoff team would pick if it dropped out | /dynasty?tab=rookies",
  "Taxi squad on My Team (dynasty football): it now sits right under your bench with a Taxi button up top. Every stashed player gets a Taxi Grade for how good a stash he is (upside, time left, and whether he'd already start for you). Tap any player in your lineup to send him to the taxi squad or swap him with someone on it, and open any other team to see theirs | /roster",
  "Make room in one move (football): when you add or claim a player, drop players, move injured players to IR and stash young players on the taxi squad all at once, and send a rookie straight to your taxi squad. The app checks your roster as it ends up, not each step | /players",
  "Matchups now fit every starter on the first screen, and player cards open faster with a new game log (chart, stat lines, results) and a fuller schedule | /scores",
  "Tanking safeguards: in dynasty rookie draft order, starting a player who's out or leaving a position empty can't move a team up. Commissioners get a Lineup watch showing every week a team did it | /commish",
  "Halftime you can see: the scoreboard shows a gold Halftime badge with a countdown to the second half, turns amber when it's about to start, and says when the second half is underway. The feed marks the break with a gold band | /live",
  "Cleaner live feed: a slimmer scoreboard with each sport's live details in one strip, smaller play cards so more plays fit on screen, and dots on players in your leagues (gold yours, red your opponent). Tap a card for the full play and which team has him | /live",
  "Projection moves: every Monday at 12 AM, see how each of your players' projections for next week moved after Sunday's games and tap anyone for why: his usage, injuries, teammates and matchup. Monday night players fill in at the Tuesday rollover | /?moves=1",
  "What you need to win: once games start, football matchups show how many points the trailing team needs and from whom. Tap it for each player's target, how often he's hit it this season and realistic stat lines that get there under your league's scoring | /scores",
  "Faster fantasy: matchups, My Team and league scores open with current numbers right away, and points update on open screens as soon as they come in, for football and the daily sports | /scores",
  "Live feed, clearer: touchdowns show how long the play was and get louder the longer it is, field goals get a smaller strip so they never look like a touchdown, interceptions and lost fumbles get a red banner of their own, and coming back to a game shows what you missed at once | /live",
  "Smarter back and switching: every section (Fantasy, Scores, Cards, Games, Lab, Status, Stubs) and bottom tab remembers the screen you had open, so you can flip to Scores and come back to the same trade. Back stays inside the section you are in, and an unsent trade offer is kept when you leave the screen | /",
  "The Lab, rebuilt: a new data-desk look, Big Baller right at the top, one Find box for any player, stat or tool, tools sorted by what you're deciding (This week, Pickups, Trades, Long term, Matchups, Stats), and a full page for every player with his game log, range, schedule and dynasty value | /lab",
  "Status got smarter: every injury has a plain-English read, an expected return window with a progress bar, doctor terms explained, and your own injury report on your league home | /status",
  "Faster injury news: players ruled out or put on IR update within about a minute, you get a push right away if he's on your team (and whether he's in your lineup), and tags are clearer: OUT red, Doubtful orange, Questionable yellow | /status",
  "Dynasty 5-Year Outlook: see where your team ranks each season for the next five years, with a best and worst case, your weak spots, who rises and falls, and what to do each year | /dynasty?tab=outlook",
  "Stat Showdown: a new 1v1 card game in Versus. Five real player-seasons each, lay one face down, call a stat, higher number takes the round. Live 1v1 races are now best of three, and every daily game can be played head to head | /games/play",
  "Trivia night: a live sports trivia show every night at 8:00 PM Eastern. 10 questions, 10 seconds each, one miss and you're out. Everyone who gets all 10 splits 10,000 BB Points | /games/trivia",
  "Games has a new look and a new front door: Versus. One screen for every 1v1, Play now always gets you a match, and wins move you up a ladder from Bronze to Eclipse | /games/play",
  "See any team exactly like your own: use the arrows on My Team (or tap a team in Standings) to flip through every roster, lineup and score in the same view | /roster",
  "BB Mock Draft: our own mock of the next NFL, NBA, NHL and MLB draft, new every month, with a value tag on every pick, a grade for each team's haul, who moved since last month and a rating of the class | /mock-draft-monthly",
  "Scouting for dynasty leagues: a new BB mock draft every month for the NFL, NBA, NHL and MLB, a rating of the incoming class against recent ones, deeper prospect pages with college numbers, and a read on your own team (your picks, thin spots, and whether a worse finish helps this year) | /scouting",
  "Draft Night: the real NFL, NBA, NHL, MLB and WNBA drafts pick by pick, with who's most likely to go next, the fantasy read on every landing spot, and a Draft Desk for dynasty leagues that lines the class up with your rookie picks and your roster | /draft-night",
  "Basketball, hockey and baseball dynasty now match football: taxi squads and contracts in My Squad, Now vs Future team rankings with a weekly dynasty report (plus a Monday push), dynasty notes in power rankings, dynasty mock drafts off each sport's dynasty rankings, and expansion drafts after the playoffs | /dynasty",
  "Dynasty HQ for basketball, hockey and baseball leagues: team windows with buy/sell plans, every rookie pick with its value and projected slot, the rookie order and class, and a rookie draft the commissioner starts after the playoffs | /dynasty",
  "Team needs in the trade block: pick QB, RB, WR or TE and see who's weakest there, with every team's other position ranks and a fit line when your strength matches their hole | /trades?tab=needs",
  "Faster pickups and a League wire: adds and drops go through in about a second, a full roster opens your team so you can pick who to drop (or cancel), every pickup in your league shows at the top of Players and pops up in the app, and you can turn on a push for league pickups in Notifications | /players?wire=1",
  "Dynasty HQ upgrade: Now vs Future rankings with each team's window and why, an age and value profile for every roster, a weekly dynasty report (value risers and fallers, sell-window players, taxi players worth promoting), live rookie pick values with the projected draft order, and a dynasty read on every trade (who wins now, who wins later) | /dynasty",
  "Spin Draft in Games: a random NFL team and season every round, draft a fantasy team with the stats hidden, then the reveal shows who really scored. Solo, 1v1 or rooms up to 8 | /games/spin",
  "Multiplayer Games: head-to-head Mystery Player, Higher or Lower and Grid (same puzzle, at the same time), quick match, rematch and a 1v1 record on your profile | /games/play",
  "Player Cards now earn BB Points: every card you own earns from each of its player's real games, and its tier multiplies it, from Bronze 1x up to Eclipse 5x. Emerald and up get better odds in that player's Player packs, and Diamond and Eclipse unlock a ring and title. Player Cards have their own tab with what each card earned, the cards themselves got a sharper, richer look, and everyone gets a second free Player Card | /cards?view=locker",
  "Cards 3.0: a new Cards section with Home, Players, Packs, Binder and Trades tabs, all-new card designs and finishes (Chrome, Prism, Etch, Gold, Apex…) with real card edges and shine, and packs and boxes that open in 3D on a dark table with LED lights. Rip the pack, read the edges, and watch the big ones light up | /cards",
  "League History → Drafts now shows each team's original drafted roster, this season included. Tap any player for his points per game with that team and since he was traded, every trade or drop along the way, and where he finished | /history?tab=drafts",
  "Gift boxes: you might get a box from the admin with juiced odds and a note. Pick NBA or NFL and open it right from the pop-up | /cards",
  "Draft time now brings everyone to the right room: when your league's draft time comes or the draft starts, the app takes you straight into that league's draft room from any screen, and draft alerts always open the right league",
  "Two-speed draft clock: commissioners can give the early rounds more time and speed up the later ones, like 45 seconds for rounds 1–10 and 30 seconds after. League settings → Draft",
  "Hobby boxes: buy 10 or 20 packs at once for less BB per pack, with one guaranteed big hit inside. Tear the wrap, open the lid and pull packs out one at a time. Packs also look and rip better: shinier film, real crinkles, a silver torn edge | /cards",
  "Draft time: commissioners set the draft date and time on the Draft screen. Everyone gets a notification right away, reminders 24 hours, 1 hour and 10 minutes before, and a pop-up in the app with a countdown. Football drafts can start automatically at that time | /",
  "Export your draft board: tap the download button at the top of the draft room to share your league's full board as a spreadsheet (CSV) or copy it as a numbered list. Same order the draft room and autopick use, with position ranks, ages, dynasty values and who's been drafted | /draft",
  "Mock drafts now run in the real draft room: the same board grid, player cards, queue, Team tab and pick clock as draft day, full screen. Every mock saves on your phone, so leaving the app or swiping back never loses it; reopen it from Mock drafts and keep going. Redraft and dynasty, your league or a custom setup | /mock-draft",
  "League rules image: League settings now makes phone-sized pictures of your whole setup (league type, roster, scoring, draft, dynasty and taxi rules, playoffs, waivers, trades and every team's manager) to send to your league in one tap | /league-settings",
  "Dynasty mock draft: mock a startup off the live dynasty rankings with your league's scoring, lineup and size (or set your own, 1QB or superflex). AI managers draft to win now, balanced or young, and every team gets a grade at the end | /dynasty-mock",
  "League settings redone: grouped Roster, Scoring, Draft, Dynasty & taxi, Season and Waivers sections with a jump bar, a tap-to-pick draft clock (30s up to 8h, or your own), draft rounds that follow your roster size, and new dynasty rookie draft orders: reverse max potential points, reverse total points with a full lineup rule, or a toilet bowl winner taking the 1.01 | /league-settings",
  "Trade draft picks in any league before (and during) its first draft: tap Trade draft picks on My Team or the Draft screen, pick a team and swap any picks 1 for 1, 2 for 2 and so on, rounds don't have to match. Works for redraft, keeper and dynasty, football and basketball, hockey and baseball | /my-team",
  "Close a pack mid-opening and nothing is lost: it waits on the Packs page under Finish opening with the exact same cards, so you can reopen it any time (great for screen recording the whole rip). Gift packs from BB Sports now show up on the Packs page too | /cards?view=packs",
  "Pack opening rebuilt: the tear follows your finger with foil shards flying, cards rise out of the wrapper, and your best card comes last in a slow roll. The summary shows what the pack did for your Player Cards. Plus free packs for 7-day streaks, matchup wins, Live Picks runs and sweeping the daily Games | /cards?view=packs",
  "Team and Player packs: open a pack of just one team (3 a day per sport) or just one player (2 a day), and Regular packs go to 5 a day. Your Binder can now be searched, sorted, and viewed by player to see whose Player Card is worth getting | /cards?view=packs",
  "Dynasty: trade startup draft picks before and during the draft (every team gets back as many players and picks as it sends, so nobody drafts too many), a rookie scouting board, projected slots on rookie picks, buy/sell advice for your team's window, a taxi stash deadline and recruiting posts for open teams | /dynasty",
  "Card trading: swap Set Cards and Moments with anyone in the new Trades tab — offers and counters, a trade block, a wishlist with matches, and an open trade board. Duplicates are now kept as spares to trade or recycle | /cards?view=trades",
  "Dynasty leagues got a full tune-up: rankings now weigh games missed over the last three seasons and scoring above a waiver-level starter (tap a player for the reasons), startup drafts can run on slow clocks that pause overnight, taxi squads no longer use a roster spot, and the offseason runs step by step — last season saved to History, rookie order, rookie draft, new schedule | /dynasty",
  "Lineups keep their history: a player you trade or drop after he played still counts for that week, and past weeks' box scores no longer change when rosters do | /scores",
  "My Team before your draft: change your team name, logo and slogan, see your draft slot and every pick you have, and line up your draft queue (drag to reorder, add top players) without opening the draft room | /roster",
  "Trade grades are fairer: if you flip a player you just got, that first trade now counts what you got for him, grades use your league's own scoring and waiver level, and a player you cut stops counting toward the rest of the season. Trade HQ → History is also simpler to read | /trades?tab=history",
  "Power rankings, rebuilt: teams are ranked on how good they really are from here (scoring, form and the lineup you actually start), the record with luck taken out, and the schedule behind and ahead. Each team shows its expected score, luck, schedule so far and rest-of-season schedule, and the write-ups explain the spot without blaming injuries to bench players | /rankings",
  "League History → Trades now has all-time trade stats: most traded players, the best players anyone traded for, every manager's trade standing, favorite partners and the most lopsided deals | /history",
  "Ask a question on stream: bbsports.app/ask now shows when the stream is live, your place in line, and the call (with the take) the moment it's answered — plus the recent calls from the stream | /ask",
  "Compare in the Lab: put up to four players on one screen for every stat we track, or pick quarterbacks and see how each player did with each one — like Jefferson, Addison and Hockenson with Cousins vs Wentz. Lab pages also have a full-screen button now for clean screenshots | /lab/compare",
  "Becoming a Baller, deeper: scouts grade your potential on draft night (the real grade shows after three seasons), training is safe or push-it with breakthroughs and setbacks, injuries can cost games or skill for good, every summer can bring an event to decide, you can get traded or ask out, free-agent offers differ (contender, max, fair deal) with bonuses and counters, and each season tells its story — MVP races against that year's real players, big games, milestones and legends you pass | /games/career",
  "Projections follow QB changes: when a team gets a new starting quarterback — a trade, a signing or a starter back from injury — his receivers' projections now move by how they actually played with that QB, and each one shows why on his projection | /lab/qb-splits",
  "BB Sports on a computer: bbsports.app now has a real desktop layout — sections in a left sidebar, Fantasy home in two columns, scores two to four games across, the box score beside the live play feed, the trade calculator side by side, and wider Cards and Games. Phones and the app look exactly the same as before",
  "Becoming a Baller: build your player from real players' attributes on the wheel, get drafted by a real team based on how good you made him, play out each season against the real league, pick a new team when your contract runs out, and get your Hall of Fame verdict. NBA, WNBA, NFL, MLB and NHL | /games/career",
  "Scores you can't miss: touchdowns, field goals, goals and runs now land with a gold banner across the play card — what scored, the points and the team — and review stoppages say Play under review or Video review with the result | /live",
  "Faster live plays: NBA and NHL games now take their play-by-play straight from the leagues' own live feeds, so plays land seconds after they happen instead of half a minute later | /live",
  "Send anything to a chat: tap the paper plane on a live play, a game (the score stays live in the chat), a box score, your matchup or team, a trade, a card you pulled, a Moment, a player, a Games result, your bracket, standings, power rankings or a Stub. Pick one or more chats, add a message, and it lands as its own card — tap it to open the real thing. New cards, level-ups, badges and titles get a Send button too | /chat",
  "Chats, rebuilt: opening a chat now takes the whole screen and lands on the newest message, with the typing box pinned above the keyboard. Messages stack by person, times show only after a pause, your last message says Seen, and the header shows when someone is online. One + button holds photos, GIFs, players and polls. The Chats list puts your leagues on top, marks unread chats, and has a new-message button; People has its own screen. Mute any chat from its ⋯ menu | /chat",
  "Games is current: MLB now runs through the 2026 World Series (with player photos), and this season's NFL, college football, NBA and NHL players are in — guess today's players and rookies in every guessing game while drafts stick to finished seasons | /games",
  "Games now covers MLB (every season since 1901 — chase 162-0), the NHL (82-0-0), college football (12-0, with every school's defense as a draft pick), and men's and women's college basketball (32-0, then March). Every game works in every sport: Perfect Season, Build a Slugger, Ace, Skater, QB, Back or Wideout, 1v1, Mystery Player, Grid, Career Path, Chain, Higher or Lower, Stat Match and Blind Rank | /games",
  "Games got smarter: new player ratings that rank seasons the way you'd expect (a 37-minute star over a bench guard), the playoffs now play out after any season good enough to get in, the 2025-26 NBA season is in, and every guessing game plus Build-a-Player starts with today's players, with an All-time switch | /games",
  "Games is here — its own section with 82-0, 17-0 and 44-0 (spin a team and season, draft, play the year), Build-a-Player and 1v1 against friends, plus daily Mystery Player, Grid, Career Path, Teammate Chain, Higher or Lower, Stat Match and Blind Rank across NBA, NFL and WNBA. Every player since the early 2000s is in the pool, dailies pay BB Points and build a streak, and your level unlocks new modes | /games",
  "Season Wrapped and Awards Night: when your league crowns a champion, Awards Night reveals every award one at a time with its own trophy (laughs first, the title last), then your Season Wrapped tells your season as a story — record and finish, MVP, best and worst weeks, bench regrets, your best pickup, luck, your rival, your trophies and your manager type — every slide ready to share. In December you also get your year on BB Sports | /wrapped",
  "Playoffs that feel like the playoffs: a real bracket with \"winner of\" slots, a playoff screen on your league home with what's on the line this week (win and you're in the final), alerts when each round is set or your run ends, a moment when you advance or win it all, and a consolation ladder for everyone else | /playoffs",
  "Bracket challenges: fill out a bracket before the NFL, NBA, NHL, MLB or College Football Playoff starts, or the big one, March Madness. Picks lock at the first game, every right pick scores (later rounds count more), and you're ranked against everyone and your leagues. Plus bowl pick'em every December | /brackets",
  "More to do: invite friends with your own link (you both get 500 BB Points), find an open league to join, mock the real NFL, NBA, NHL or MLB draft, plan your keepers, and league chat gets pins, polls, edits, search and a typing line. Add a photo to any game in Stubs | /brackets",
  "Season stakes: every fantasy matchup now shows what it means for the season — your playoff odds if you win and if you lose, which other games matter to you and who to root for, and a What-if on the Playoffs screen where you pick winners and watch everyone's odds move. It matters most late in the season | /playoffs",
  "How it works: a Rules button on Scores explains every sport like a friend would, with drawings, tap-through demos (downs, the count, tennis scoring, offside) and real players as examples — Wemby for blocks, McDavid for speed through the neutral zone. Pre-game screens link to it too | /live",
  "Smoother everyday app: chat catches up after you lose signal and shows Reconnecting, invites have a QR code and let you pick an open team, sign-up checks your username as you type, notifications respect quiet hours in your own time zone and stop repeating, injuries match players by ID, and feedback can get a reply from the team. Locked out? There's a help form on Support | /support",
  "The Lab, tuned up: it follows your league's playoff weeks instead of assuming 15–17, adds MyFantasyLeague and private ESPN leagues, and lets you edit a typed-in team. In a BB league, Start/Sit, Waivers and Trade ideas now take you straight to your lineup, the player or Trade Build with the deal filled in. New Lab alerts tell you when a starter on a Sleeper, ESPN or MFL team is ruled out, plus Tuesday's best waiver riser in that league. The basketball Lab knows your roster and your league's free agents, and Start/Sit counts every game left this week. Friend polls get their own notification switch, and screens show a Try again button instead of spinning when data doesn't load | /lab",
  "Live scores, upgraded: your fantasy players are marked on score cards, box scores and plays (gold edge + Yours tag), with a strip of your players on each game. Games get a sticky score bar, Scoring / Key plays filters, period breaks, a recap card at the final and Add to calendar before kickoff. Live Picks and Chat have their own spots instead of sitting under the feed. Scores remembers your last sport, Back returns to Scores, swipe left or right to change days, and a More button holds Stats, Graphs, Leaders and the rest. Team and player pages keep their tab, show your next game, and players on your fantasy team say so | /live",
  "Fantasy, tightened up: a new Standings screen with streaks, last-five form, the playoff line and playoff odds. Waiver players show a W tag in Players and + opens a real claim (pick who to drop, bid only in FAAB leagues). Players has position chips up top and swipe right to add, left to watch. Your lineup edits no longer get undone while games are live, and finished weeks show the points you left on your bench. Trade HQ adds Counter, a confirm before you accept, headshots and Value Grades on every offer, and a message button on the trade block. The player card now works in basketball, hockey, baseball and college leagues, and you get an alert when someone drops a player you're watching | /standings",
  "Ask the Big Baller: a fantasy helper that knows your roster, your league's scoring and this week's matchup. Ask who to start, who to pick up or how to beat your opponent and get the call with the reasons. Quick answers or a deep breakdown, and he can set the lineup change for you when you tap to confirm. Tap the gold orb at the top of the app | /baller",
  "My Day, My Week and Live Picks: My Day puts your teams' games, your matchups with live win odds, your BB Level and today's challenges on one screen. My Week recaps your week across every league — results, your teams, points, best pull and games you went to — with a card to save. Live Picks lets you make free calls on live games (who wins, who scores next, who scores more the rest of the way) for BB Points and streak bonuses. Rivalries add a rivalry score and a Rivalry of the Week, and Stubs now work for races, tournaments and Grands Prix | /today",
  "Category leagues: the win bar now reads your category odds, not points. Basketball, hockey, baseball and college league screens load much faster. The Lab adds Strength of schedule and a Backups tab (backup goalies, next-in-line closers), and Projection Accuracy now grades every sport | /lab",
  "More for hockey, baseball and college fantasy: knockout leagues for basketball, hockey and baseball; a new Roto format (season-long category standings); weekly lineups that lock at the week's first game; smarter hockey and baseball projections that blend last season, this season, recent form and tonight's opponent; and College Football in the Lab | /lab",
  "Hockey, baseball and college fantasy caught up to basketball: the week grid, best streams, Today card, true best-lineup optimizer, weekly add and games limits, and injury alerts now work in every daily sport. Baseball adds a pitcher starts limit and probable-pitcher alerts; hockey adds a goalie starts limit and starting-goalie alerts. Category leagues show the category score and a category-by-category board on the matchup, ERA and WHIP finally count, and there are new categories (OBP, SLG, QS, K/9, SV+HLD, SV%, GAA, faceoffs). Best ball now works for every sport. The Lab's Schedule, Matchups, Opportunity and Buy/Sell tabs open for hockey and baseball | /roster",
  "Live scores for soccer, UFC, F1, NASCAR, golf and tennis, rebuilt: soccer opens on every league's matches for the day, with goal scorers and red cards on every score, a goal timeline, full player stats and the starting XIs on a pitch. UFC cards show the real main card, prelims and early prelims with start times, where to watch and a countdown, and fights get a round-by-round feed plus a tab for each fighter. F1 adds the gap to the car ahead, colored tyres and who went out in Q1/Q2/Q3; NASCAR adds the gap to the car ahead, laps down, pit road, a stage countdown and stage points in the live standings. Golf fits your screen with the leader in the header and each event's real cut rule; tennis keeps finished tournaments and shows the champion. NASCAR, F1, golf and tennis now show live badges, and you can turn on alerts for green flags, lead changes, cautions, stage and round ends and the winner | /live",
  "Live feed, faster: a game opens straight to its plays instead of waiting on the feed, and every new play now lands one card at a time with its own arrival — no more piles. Football plays show up the moment they happen and fill in their words a beat later | /live",
  "BB Points 2.0: earn about 10x more. A daily check-in streak (up to 40 a day, +150 at 7 days, +600 every 30), 3 new challenges every day, points for following live games and for your Player Cards' big games, and bigger fantasy rewards (75 a win, 150 a playoff win, 1,000 for a title). New BB Level: 30 levels worth over 55,000 BB Points, 43 bonus packs and 26 Vault packs with a guaranteed best card (up to an Apex and a Black 1/1 at Level 30), 25 level-only frames, banners, titles, chat bubbles and taunts, Set Points, and up to 3 extra free packs every day. Packs now 250 (Defense 175), Player Cards 400, Moments 1,000–3,000. Everyone gets a 1,000-point relaunch gift | /points",
  "Binder rankings: every binder now has a Binder Value (rarer finishes, inserts and low serials count more) and a new Rankings tab in Cards ranks everyone. Tap anyone to flip through their binder | /cards?view=rankings",
  "BB Score 2.0: every score is now graded against players at the same position and calibrated from real games, so a monster defensive game counts as much as a big QB day and an 88 means the same rarity in every sport. It also counts catch rate, clutch scoring late in close games, overtime and the strength of the defense. Past games, cards, Moments and Pick 5 totals were re-graded to match | /live",
  "Cards expansion: four new finishes — Stained Glass (/150), Nebula (/99) with shooting stars and a rare UFO, Molten (/25) with a dripping lava number, and the Black 1/1 with a diamond border (one copy per game, ever). Six new inserts can land in any pack in any finish: City Lights, Boom, Milestone, Rookie, Duo (counts for both players) and Holiday. Each rare card has its own reveal, and Top pulls today shows the biggest pulls in the app (turn on Hide my pulls to stay off it) | /cards",
  "Packs now pull from the whole NBA and NFL season so far, not just the last two weeks, so opening night can show up as easily as last night. Tap \"How rare is each?\" on the Packs page (or a card's finish) to see every finish, how often it drops and how many are printed | /cards",
  "New box scores: a cleaner line score with team tiles, a Game leaders face-off, team stats with bars in each team's colors, and team tabs with summary chips, team-color headshot rings and each team high lit in gold | /live",
  "Cards 2.1: Player Cards are now cut from real materials that climb with the tier — Bronze, Silver, Gold, Emerald, Sapphire, Amethyst, Diamond and Eclipse — and catch the light as you tilt your phone, with flashes, an engraved number and a full crack-and-recrystallize reveal when a card levels up. Set Cards come in six foil finishes (Base, Chrome, Prism, Etch, Gold, Apex) printed over the player's city, with the game line on the back. Pin your best three to the new Showcase on your profile | /cards",
  "Card packs are here: a free pack every day with 3 Set Cards from real games and a Multiplier Card. Set Cards level up your Player Cards, Multipliers boost a stat for a player's next game, and a new set with its own design drops every two weeks. Player Cards got a new Signature design that looks better every tier | /cards",
  "Basketball: week grid (start or bench anyone any day), Optimize today / week, games-left counter and a week-by-day planner on matchups, a streaming planner, a Tonight board with blowout warnings, late-scratch and injury alerts, minutes-change alerts, fantasy-playoff schedules in the Lab, weekly add / games-played limits for commissioners, and new basketball badges | /roster",
  "Basketball Lab: pick your league's scoring, a trade calculator on the same value engine as football, and a Buy low / Sell high board | /lab/sport/nba",
  "Basketball overhaul: real fantasy positions (PG/SG/SF/PF/C from ESPN), projections built on ESPN season projections plus this season and the last 10 games, lineup-first roster rankings, basketball-sized win odds, today's points per player on the matchup page, and a bigger Basketball Lab (schedule, matchups, opportunity) | /lab/sport/nba",
  "New Lab stats: deep target rate, deep catches and yards, end-zone targets, air yards not caught, third-down targets, high-value touches for backs, and QB deep-throw rate and scrambles — in Leaders (new Deep & scoring tab), Player Trends and Graphs | /lab/leaders",
  "QB splits: see any receiver or back's numbers with every quarterback he's played with over five seasons — tap his backup to see what happens if the starter goes down, with an outlook for a QB he's never played with. Also on every player card | /lab/qb-splits",
  "Touchdown luck: every player's touchdowns against what his carries and targets should have scored — who's due and who's running hot | /lab/td-luck",
  "D/ST streams rebuilt: a full defense box-score forecast — sacks, takeaways, return TDs, points and yards allowed — from the opposing QB, the betting line and the weather, scored with your league's rules | /lab/defenses",
  "Weather: each outdoor game now shows what the forecast should do to passing, receiving, rushing and kickers | /lab/weather",
  "Handcuffs: ranked by each backup's expected points the rest of the way, counting the games the lead back should miss | /lab/handcuffs",
  "Kicker streams rebuilt: rank kickers this week, next week, the next 3 or 5, or the playoffs — from team scoring chances, how often drives stall in field-goal range, domes, altitude, cold and wind | /lab/kickers",
  "Lab track record: every Tuesday the Breakout, Buy low and Sell high calls are saved and graded against what actually happened — each board shows its hit rate this season | /lab/breakouts",
  "Smarter alerts: a push when a player on your roster loses a big chunk of his projection before kickoff, and a waiver pick the night before waivers with a FAAB bid range and who to drop",
  "Faster app: team logos and headshots load at the size they're shown",
  "Premium feel: page transitions, rolling scores, haptic taps, pull to refresh, frosted bars, bottom sheets, a celebration screen for new cards, Moments, level-ups and badges, a welcome flow for new accounts, and the real logo on every loading screen | /live",
  "Creator Studio: black-and-gold graphics built for TikTok (safe areas, bigger type, stat tiles), a new TikTok cover, a Ranked list layout for Top 5 posts, a Sit 'em template, Quick create, and always-visible desk tabs | /admin/creator",
  "Scores and game pages redesigned: the biggest live game up top, one game per row, a full-field drive tracker with win chance, play cards, and box scores split into Offense, Defense, Kicking and Returns | /live",
  "New look: BB Sports goes black and gold — deeper surfaces, metal accents and framed headshots everywhere. Pick Gold, Platinum, Rose Gold, Emerald or Sapphire in Appearance, or switch back to Classic there anytime | /profile-appearance",
  "Player Cards: collect any NFL or NBA player (your first is free). Cards level up from real games through 8 tiers, all-time, with a new design every season — plus 5-copy Moments from the biggest games, open for 24 hours | /cards",
  "BB Points: tap your balance in the top bar for this week's goals, what you've earned and the shop — plus a daily Scores check-in | /shop",
  "Stubs: a stadium passport for every NFL, NBA, MLB and NHL building you've been to, On This Day memories, and \"Were you there?\" on every game page | /stubs",
  "Body map: injuries light up on the hurt side (left or right), hockey's upper/lower body listings show the whole area, and Front/Back/Side now turn smoothly | /status/body",
  "Status: search the injury report by player, team or injury, injuries now name the side and type (e.g. Left Knee Sprain), and the report loads instantly | /status",
  "Sharper projections: D/STs now project points and yards allowed from the opponent's Vegas total, yardage bonuses count by their real chance, and live win odds firm up as the clock runs down | /scores",
  "Off-season home: when football's done, your league home points to your basketball, hockey or baseball leagues, live scores for what's on, dynasty prep, summer mock drafts and Stubs | /",
  "Storylines: every matchup now shows its history — the last meeting, the biggest beatdown, playoff and championship rematches, and first-ever meetings | /war-room",
  "Trade check-ins: four weeks after a deal, and again at season end, both teams hear who's actually winning it — and whether it flipped since the day it happened | /trades?tab=history",
  "Last Place: your commissioner sets the punishment, everyone watches the danger zone, and the loser posts photo proof to the league's Hall of Shame | /punishment",
  "Best ball leagues: draft, then never set a lineup — each week your highest scorers start automatically. Commissioners turn it on in League settings | /league-settings",
  "Auction drafts for football leagues: every team gets the same budget, takes turns nominating, and the high bid when the clock runs out wins | /draft",
  "Rule votes: anyone in your league can propose a rule change and everyone votes. Passed rules go straight into the rulebook with the final tally | /rules",
  "Co-managers: share a team with a friend or partner in your league. Both of you can set lineups, make moves, trade and draft — add them from Edit team | /roster",
  "Record Watch: during games, get alerted when your league's all-time high score, your personal best or a long rivalry streak is about to fall | /war-room",
  "Forgot your password? Make a recovery code in Password & security, then use it from the sign-in screen to set a new one | /profile-security",
  "Waivers: rank your claims. Your top claim settles first, so a lower one never spends your budget or your drop before it | /waivers",
  "Scoring: optional first downs, 100/200-yard and 300/400-yard bonuses, return yards and TDs, missed extra points and all fumbles | /league-settings",
  "Drafts keep moving when nobody has the room open — expired picks are autopicked by the server every minute",
  "Stat corrections: last week's results lock Friday morning, and you're notified if a correction flipped your matchup | /scores",
  "Lab: connected discovery, schedule, streaming, matchup, outcome and ranking workspaces; research briefs and Creator model-pick-to-post drafts | /lab",
  "Lab and Creator model picks now consider measured teammate workload and receiver-specific quarterback changes, with named context, sample sizes and honest coverage gaps | /lab/trade-targets",
  "Lab Breakouts and Buy / Sell now run on the new prediction model — usage trends, efficiency, role, game script and schedule, with evidence for and against | /lab/breakouts",
  "Creator Studio: refined Broadcast Pro workspace, compact phone navigation and a research explorer with source-backed metric tables, sample counts and CSV exports | /admin/creator",
  "Creator Center: private personal rankings, tiers and analyst notes; administrator-approved boards and live expert consensus, with export-ready rankings graphics | /admin/creator",
  "Creator Studio: four focused hubs, creator-only collaborator access, trade-grade posts, panic meters, waiver and lineup tiers, stat spotlights and multi-sport game graphics | /admin/creator",
  "Knockout leagues: no head-to-head — the lowest score each week is knocked out and its roster hits waivers. Live Chopping Block with a projected cut line, the Graveyard, the Loot Drop and a first-open guide | /knockout",
  "Live projections now drop a player's remaining points when the game feed says he's hurt or ruled out",
  "ESPN basketball history sync: league-specific seasons, results, box scores and drafts feed the shared Record Book, rivalries and GOAT Ladder | /admin/league-history",
  "Scores game screens: connected play cards, score/time/down headers, passer and receiver stat lines, compact basketball fouls and game-backed streaks; team box scores scroll together with player names pinned",
  "Top Performers graphics: in Creator Studio’s Graphics Desk, rank the week’s highest scorers with full cards and carousel slides; or open any game’s box score and share its top 3–5 players by PPR or BB Score — perfect for TNF and MNF | /admin/creator",
  "Creator Studio Graphics Desk: weekly booms/duds, waiver targets, trade radar, rankings and playoff posts with player intel, custom takes, BB Sports branding and square/story exports | /admin/creator",
  "Creator Studio: interactive presentations, clean view, replayable verdict reveals, player details and live chart controls across content, reviews and Intel | /admin/creator",
  "Ask Cory: submit Start/Sit decisions, trades and your lineup for a BB Sports stream review | /ask",
  "Try BB Sports before joining: public welcome, guest Start/Sit and trade checks, shareable results, and home-screen support | /explore",
  "Trade Block upgrade: Best fits for you, asking positions on every listing, New and interest tags, sorting, plus alerts when a player you target hits the block | /trades?tab=market",
  "Trade HQ: one home for every deal — 3- and 4-team trades, a Trade Finder that matches your depth with other teams' needs, and alerts for every team at every step | /trades",
  "Scores Analytics: explore published sport statistics with interactive graphs, ranked bars, player profiles and clear source coverage — no fantasy scoring | /live/analytics/nfl",
  "Basketball Court Intelligence: interactive graphs, recent-week filters, player spotlights, position percentiles and game trends from recorded box scores | /lab/sport/nba?tab=analytics",
  "Draft boards now follow current remaining-season value in your league's scoring; dynasty startups rank long-term value and show age outlook | /draft",
  "Fantasy Graphs: explore targets, air yards, separation, expected points and more with touch selection, player cards and clear source notes | /lab/graphs",
  "Live draft lottery: commissioners draw the draft order and the whole league watches an envelope-by-envelope reveal | /draft-order",
  "Dynasty league expansion: add new franchises, protect your core, and run a real expansion draft — each team loses at most one player | /dynasty",
  "Invite friends to your league right in the app — they get a pop-up to join, and a new Inbox holds invites and friend requests | /leagues",
  "Dynasty guide: a quick walkthrough of how dynasty works, shown when you first open a dynasty league and anytime from Dynasty HQ | /dynasty",
  "Dynasty leagues: gold crown badge, full startup draft, commissioner dynasty settings, picks counted in trade grades, and a taxi squad on My Team | /dynasty",
  "History lists now expand: Record Book, steals/busts, head-to-head and trades can all show beyond the top few | /history",
  "GOAT Ladder: an all-time ranking of every manager, with the full scoring formula shown | /history?tab=goat",
  "League History hub: Record Book, Trophy Room, Seasons, Managers, Head-to-Head, Drafts, Trades and Superlatives | /history",
  "Season recap pages and manager career pages, including former members | /history?tab=seasons",
  "Past box scores: open any old matchup to see every player on both teams | /history?tab=h2h",
  "Record with no trades: see how each team would have finished without their deals | /history?tab=trades",
  "Reigning champion banner on the league home page | /",
  "All-time rivalry records going back through past seasons | /rivalries",
  "Game Day War Room: live matchup context and rivalry history | /war-room",
  "Basketball, hockey, baseball and college leagues: War Room, trade grades, position-aware trade values and new weekly ranking tools | /war-room",
  "Send feedback right from the app",
  "What's New archive: every past update in one place | /whats-new",
  "GOAT Ladder now rewards longevity and has a full-screen view for screenshots | /history?tab=goat",
  "Superlatives: 44 season and weekly awards, with BB Points and badges for winners | /superlatives",
  "Matchup talk: chat with your league right on any matchup screen | /matchups",
  "Share a weekly recap card with Matchup of the Week, Bad Beat and MVP",
  "Trade Calculator now lives inside Trade Hub | /trades",
  "Show your Stubs on your profile (off by default, in Privacy)",
  "Playoff odds on Standings, Rankings and My Team",
  "Scores: pin games, favorite teams and a new My games group | /scores",
  "Lab: weekly checklist, clearer Start/Sit verdicts and trade grades | /lab",
];

/** Split "Text | /path" into its words and optional in-app link. */
/** Drops Big Baller lines while he's switched off, so posts and notes never advertise him. */
export function visibleHighlights(lines: string[], ballerOn: boolean): string[] {
  return ballerOn ? lines : lines.filter((l) => !/big baller/i.test(l));
}

export function parseBullet(raw: string): { text: string; to: string | null } {
  const m = raw.match(/^(.*) \| (\/\S*)$/);
  return m && m[1] !== undefined && m[2] !== undefined ? { text: m[1], to: m[2] } : { text: raw, to: null };
}

export function joinBullet(text: string, to: string | null | undefined): string {
  const l = (to ?? "").trim();
  return l && text.trim() ? `${text} | ${l.startsWith("/") ? l : "/" + l}` : text;
}

const norm = (s: string) => parseBullet(s.trim()).text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Drop blanks, duplicates, and anything already shipped in a published note. */
export function freshBullets(candidates: string[], published: string[][]): string[] {
  const seen = new Set(published.flat().map(norm));
  const out: string[] = [];
  for (const raw of candidates) {
    const b = raw.trim();
    const k = norm(b);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(b);
  }
  return out;
}

export type UpdateNote = { id: string; title: string; bullets: string[]; status: string; published_at: string | null };

/** Only the newest published note, and only when the user hasn't seen it. */
export function noteToShow(notes: UpdateNote[], seenIds: Set<string>): UpdateNote | null {
  const latest = notes
    .filter((n) => n.status === "published" && n.published_at)
    .sort((a, b) => (b.published_at! > a.published_at! ? 1 : -1))[0];
  return latest && !seenIds.has(latest.id) ? latest : null;
}
