# Stubs — log every game you've been to

A personal record of games you attended or are at right now. It's its own section with its own loading screen, like Scores and Fantasy, but it's an add-on: it does **not** appear on the "Where do you want to start?" screen and gets no bottom tab.

## Look and feel (inspired by Stat Line)
- Your games appear as ticket-stub cards, with team logos and colors, a big final score, the date and stadium, and your W/L shown clearly.
- A clean stats header ("your fan career"): games, record, win %, stadiums, teams seen, and your current streak, plus a simple breakdown by sport and by year.
- Same dark style as the rest of the app. It follows whatever accent/trim color you pick in Appearance, exactly like Scores and Fantasy.
- Smooth: a Stubs loading screen when you open it, placeholder cards while it loads, and instant back-and-forth between screens.
- Built so details are easy to tweak once you've tried it.

## How you get there
- **Start screen:** a small ticket-shaped "Stubs" tag below the big Fantasy and Scores choices. It looks nothing like those two cards, and one tap takes you straight to Stubs.
- **Top bar:** the Fantasy / Scores switch becomes three small icon buttons, each still labeled: Fantasy (trophy), Scores (scoreboard) and Stubs (ticket). It shows everywhere the switch appears today.
- **Coins:** the coin balance leaves the top bar to free up room. It now shows on your profile / My Account.
- A Stubs row on your profile / My Account, which also shows your games count (only you can see the list).
- Signed out: you're asked to sign in, then brought back to Stubs.

## Main Stubs screen
- Top stats: **Games**, **Record** (W-L-T for the side you were cheering for), **Stadiums visited**, and a one-line "last game."
- **I'm here now** button: shows today's live and upcoming games so you can log the one you're at in one tap.
- List, newest first: date, matchup, final score (or a "Live" badge), stadium, a side chip (Home / Away / Just there), a result pill (W / L / T / —), and one fact line.
- Stadiums visited: tap the stat to see each stadium and how many times you've been.
- No games yet: "No games yet" and a **Log a game** button. No sample games.
- Loading shows placeholder cards; Scores never waits on Stubs.

## Logging a game
1. Pick a sport. The list is every sport in Scores, and future Scores sports appear automatically. There's also an "Other" option where you type the game in yourself.
2. Pick a date, then pick the game from that day's games. Teams, stadium and score fill in for you.
3. If the game isn't found, type in the teams, date, stadium and an optional score yourself.
4. Who were you there for? Home, Away, or Just there. "Just there" never counts as a win or a loss.
5. Seat and a note are optional (notes can be up to 280 characters). Save, and you land back on the list with the new game at the top.

## Game detail
- Matchup, date, stadium, score, your side and result, and your seat and note.
- 3–5 short facts, using only data we really have: final score, the winner, your result, the top performer if the game has one stored, and "You've seen this team N times."
- If the game is live, it shows the live score and links to that game in Scores.
- Edit and Delete. Delete asks once before removing anything.

## Older games (back to 2018 and earlier)
Saved scores only go back to about late 2023, and to 2024 for football. Nothing big gets loaded. When you pick an older date, the app looks up that day's games right then, and only the game you log gets saved. This works for 2018 and earlier.

## Not included
No predictions or odds, no social feed or likes, no ticket imports, and no changes to fantasy, Big Balls data or Scores behavior beyond adding the chip.

Your other request will go into the plan once you send it.

## Technical details
- New table `attendance`: id, user_id, sport (text; any Scores sport key or 'other'), competition (soccer), game_id nullable (sport_games/ESPN event id), home_team, away_team, home_code, away_code, home_score, away_score, side ('home'|'away'|'neutral'), game_date, venue, seat, note (check ≤280), created_at, updated_at. Partial unique indexes: (user_id, sport, game_id) where game_id is not null; (user_id, game_date, lower(home_team), lower(away_team)) where game_id is null. GRANT to authenticated/service_role, RLS owner-only for all actions.
- Routes: `src/routes/stubs.tsx` (layout with its own shell and splash), `stubs.index.tsx`, `stubs.new.tsx`, `stubs.$id.tsx`, `stubs.venues.tsx`. Sign-in is handled inside the page with an inline wall plus a redirect param (SSR-safe, same as the other public sections).
- `src/lib/stubs.functions.ts` (requireSupabaseAuth): list, get, create, update, delete, plus `findGames(sport, competition, date)`. That function reads sport_games first, falls back to the ESPN scoreboard for that date through the existing scoreboard fetchers in `sports-scores.server.ts` (no persisting of games), and then refreshes the scores on linked rows that aren't final yet.
- Sport list comes from `SPORTS` in `sports-config.ts`, so new sports show up automatically.
- Top performer fact comes from stored box score/moments only when they exist.
- Add a record in AGENTS.md: attendance is user-private, and older games are looked up on demand, never backfilled.
