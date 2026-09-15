# Live Scores Hub — a real sports section, not just fantasy

## Short answer on difficulty

Very doable. NFL live scores with a play-by-play feed is a medium-sized build (the app already caches live NFL games, scores, quarter/clock, possession and red zone for fantasy). The new parts are the play feed, a public area that works signed out, and alerts.

Adding the other sports later is mostly repetition, not new invention: the same feed provider covers NBA, MLB, NHL, college football and basketball with the same shape. Roughly, NFL is the big lift; each extra sport after that is a fraction of it, with the real cost being polish per sport (which stats matter, how a box score reads) and more frequent polling for basketball.

Honest caveats:
- Play feeds update a few seconds behind the broadcast. "Instant" means 5-15 seconds after the play, like most score apps.
- The public scoreboard feed we use is free and unofficial. It is reliable but not contractual. The plan keeps the data in our own database with a second fallback source so one bad host cannot black out the screen.
- Costs stay low because one background job fetches per game and everyone reads from our database, instead of every phone hammering the source.

## What it will feel like

- A Scores section anyone can open, signed in or not: today's games grouped by day, live games first with score, quarter and clock, possession and red-zone dot.
- Tap a game to open the game center: live scoreboard, a running play-by-play that streams new plays in as they happen, team stats, scoring summary, and a drive chart.
- Each play lands with a timestamp; scoring plays and turnovers are highlighted so scrolling reads like a game thread.
- Follow a game or a team with a star. Followed games float to the top and drive alerts.
- Fantasy tie-in for signed-in users: plays involving a player on your roster get a small badge, and your players in that game show their live points.
- Alerts (once the phone push setup is finished): kickoff, every score in games you follow, close game in the final two minutes, and final.

## Build order

**Phase 1 — Scoreboard**
Public Scores section with day/week navigation, live game cards, auto-refresh. Works logged out. Uses the game state we already cache.

**Phase 2 — Game center + play-by-play**
Per-game page with the running play feed, scoring summary, drive list and team stats. Background collector stores plays so the feed has full history, not just what happened since you opened it.

**Phase 3 — Live delivery**
New plays are pushed to open screens instantly instead of the screen polling. Refresh cadence tightens during live games and relaxes otherwise.

**Phase 4 — Follows and alerts**
Star games and teams, alert preferences folded into the existing notifications settings screen, server-side dispatch on score/final/close-game events.

**Phase 5 — Fantasy crossover**
"My players" filter in the play feed, roster badges on plays, live fantasy points inline.

**Phase 6 (later) — More sports**
Add NBA, then MLB/NHL/college, one at a time behind the same screens.

## Technical detail

- **Source:** ESPN public scoreboard (already in use in `src/lib/nfl-live.server.ts`) plus its `summary` endpoint for play-by-play, drives and box score. Multi-source fallback pattern already present is kept.
- **Storage:** extend `nfl_games` with sport-agnostic fields, add `game_plays` (game id, sequence, period, clock, team, text, type, scoring flag, score after, player ids) and `game_follows` (user, game/team). Plays are upserted by sequence so re-polls are idempotent. Sport column from day one so other leagues drop in without a rewrite.
- **Collector:** a public server route under `src/routes/api/public/` polls only games in progress — roughly every 8-12 seconds live, every few minutes pre-game, stopped when final. Triggered by a schedule and also on demand when a live screen is open.
- **Delivery:** Supabase Realtime on `game_plays` and the games row, so open screens receive new plays as inserts; polling stays as fallback. RLS: read-only public select on games/plays, follows scoped to the owner.
- **Public access:** new top-level routes (not under `_league`) so they render signed out with SSR head tags; a small sign-in CTA for follows and fantasy features.
- **Alerts:** reuse `notification_preferences` and the existing push dispatch; add score/final/close-game categories. Phone delivery still depends on finishing the Firebase/Median native setup.
- **Cost control:** one collector per game, database-read clients, no per-user upstream calls.

## Not included

No PWA or service worker changes, no video, no betting odds surfaces beyond what already exists, no rewrite of fantasy scoring.
