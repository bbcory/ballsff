# Big multi-area build

Everything below ships in one build. The AI companion is written up as an explanation only.

## 1. Basketball home screen = football's
- **Matchup missing even though the schedule exists.** Likely cause, still to confirm: basketball saves its schedule in a separate basketball table, but the home matchup card only looks at football's schedule. First step is to check the real rows. Then the home card, scoreboard and matchup page all read the basketball schedule through the shared matchup lookup.
- Drop the separate basketball home screen. Basketball gets the same one football uses, with the same panels: matchup, News, League Pulse, Roster Rankings, Player Rankings, My Team injury news, standings, recent transactions, awards and the rest.
- Each panel gets a basketball data source for news, injuries, rankings and roster strength. Panels that are football-only, like weather or bye weeks, get a basketball version where one makes sense (back-to-backs, games tonight). Otherwise they're hidden.

## 2. Predictions: compact matchup cards
- Replace the stacked list with a 2-column grid of small cards: team logos, start time or live score, and how many lines are open.
- Tapping a card opens a slide-up sheet with every line for that game.

## 3. Shop overhaul + taunts
- The shop gets tabs by type (Taunts, Frames, Titles, Themes, Chat flair, Badges showcase) and a rarity filter (Common → Legendary). No more one long scroll.
- Cards get rarity colors, previews and a "new" or "featured" strip.
- Lots of new items: frames, titles, name colors, profile backgrounds, animated team-logo rings and chat bubble styles.
- **Taunts:** buy once, use a limited number per week. Send one to your weekly opponent from the matchup screen: it shows on their matchup and pings them. Or post it in league chat as a sticker. Taunts are clean trash talk ("Bench your whole team", "Scoreboard", and so on) with a small animation. There's a daily cap so they don't get spammy.
- No cash, betting or casino wording anywhere.

## 3b. Points and shop across the whole site
- The shop moves out of Predictions and gets its own page. Your points balance sits as a small pill in the top bar on Fantasy, Scores and Predict. Tap it to open the shop and your points history.
- **Earn from fantasy:** set a full lineup each week, win your matchup, top score of the week, a good waiver pickup, completing a trade, draft day, and win streaks.
- **Earn from Scores:** daily check-in, following a game live, game-alert streaks, and small bonuses for the Daily Five and leaderboards.
- Earnings stay modest, with daily and weekly caps. A quiet "+25" toast when you earn and a weekly summary; no pop-ups taking over the screen.
- Badges and taunts plug into the same points system.

## 4. Admin: adjust anyone's coins
- A site-admin-only control in People & activity: search any user (including you), see their balance, then add, subtract or set coins with a reason. Every change is written to their coin history.

## 5. Messages
- **Swipe to delete:** swipe right on a conversation, confirm, and it's hidden for you only. The other person keeps it. A new message from that person brings the chat back.
- **Keyboard glitch:** stop the page jumping when the keyboard opens. The message box stays pinned above the keyboard, the conversation doesn't scroll away, and it's tested at phone sizes.

## 6. "Alert me" becomes a menu
- Tapping it opens a dropdown of alerts for that game. Game-level: game start, scores, quarter/period end, halftime, final, close game late, overtime. Team-level: first downs, red-zone trips, turnovers, runs/scoring streaks. Options change by sport: runs for basketball, innings for baseball, and so on.
- Choices are saved per game and delivered as normal push notifications through the existing alert system. Live lock-screen activities stay off until the iPhone app supports them.

## 7. Badges front and center
- The badge case moves out of hiding: a dedicated tab or tile on the home screen and on profiles, and a showcase row next to your name in chat and on matchups.
- Source is shown by shape: shield = fantasy, hexagon = predictions, circle = scores. Rarity keeps its color.
- Tapping a badge opens a detail sheet: how to earn it, your progress, date earned, how rare it is ("12% of players have this"), and tiers where they apply.
- More badges in all three areas, sorting by source, rarity and recent, and a "close to unlocking" section.

## 8. App Store check: Support / Terms / Privacy
- Review all three pages against Apple's rules: in-app account deletion, contact email, age limit, non-affiliation and no-real-money statements, a note on chat moderation (report and block), and push notification use.
- Update them to cover the new pieces: taunts, coins, and admin coin adjustments, which have no cash value.
- Confirm they open when signed out and are linked from login and Profile. I'll report back on anything that's still missing.

## 9. AI companion (explanation only, nothing built)
You'll get a short write-up covering two options:
- **No-cost engine companion:** answers guided questions (start/sit, trade check, waiver targets, matchup preview) from our own projections, matchup grades, injuries and trade grades.
- **Real AI chat:** takes free-form questions, but each one uses credits.

## Technical notes
- Home dashboard: remove `BasketballDashboard`, and make the shared panels read through sport-aware query functions in `engine.functions.ts` (NBA reads `hoops_matchups`, `fantasy_players`, player news). The schedule cause will be confirmed with a read query before the fix.
- Predictions: a card grid component, with the existing markets moved into a Sheet.
- Migration adds: new shop items and a type/rarity metadata column, `user_taunts` (sent taunts, weekly limits), `dm_participants.hidden_at` (hide for me; cleared on a new message), `game_alert_prefs` (user, game, event types), `badge_catalog.source_shape` or a mapping based on source, more badge definitions, and a `coin_adjustments` audit via `predict_award`/`predict_spend` with an admin reason. All tables get grants and RLS.
- Admin coins: a server function using `requireSupabaseAuth` plus a `has_role(admin)` check, then the admin client inside the handler.
- Keyboard: use the visualViewport API to handle keyboard insets and a composer anchored to the bottom, and remove the layout shift from auto-scrolling.
- Alerts: extend the `live-alerts.server.ts` worker to fire only the event types each user picked.
- Verification: build, tests, and Playwright at 402px on public pages (legal pages, login). Signed-in screens need a test account session.
