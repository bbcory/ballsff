# Standalone league platform — locked rules and Pass 1

## Locked rules

- This app hosts the league. Sleeper is a read-only NFL data feed we cache; nobody logs into Sleeper or ESPN.
- Our database is the only source of truth for rosters, lineups, draft, scores, standings, trades, waivers.
- Every league-scoped row carries a league id. No hardcoded league anywhere. One user can be in many leagues.
- First league: **Big Balls**, 10 teams, plus a hidden Test League you can draft against.
- Snake draft, live clock with pause/skip/autopick. Full PPR. QB, RB, RB, WR, WR, TE, FLEX, D/ST, K, 6 bench, 1 IR. No superflex.
- Rolling waivers, commissioner trade veto, 14-week regular season, playoff settings stored but bracket UI later.
- Scoring computed from cached stats, with commissioner finalize/override.
- Keep: accounts, chat, team branding, badges/awards, news, rules, history, commissioner tools.
- Mobile-first for the native app shell. No PWA, no service worker.

## One important honesty note before we start

Your real 2026 league is currently running on ESPN, and the app mirrors it. Sleeper cannot
replace that mirror — Sleeper only gives us the NFL player pool, weekly stats, and injury
info. It has no knowledge of your league's teams or matchups.

So once ESPN is removed, the league screens (rosters, matchups, standings, scores) read from
**our own league**, which is empty until a draft happens here. Two ways to handle 2026:

1. Run 2026 here for real — needs a draft in this app, or the commissioner entering each
   team's current roster once. After that everything is live and automatic.
2. Keep the ESPN mirror alive through the end of this season and cut over for 2027.

I've written Pass 1 assuming option 1 and that you'll seed Big Balls by importing your current
rosters (a commissioner paste-in screen), but say the word and I'll flip it.

## Pass 1 — foundation + draft room

### What you'll be able to do when it's done

- Sign in, see a league switcher at the top, and be in Big Balls as commissioner.
- Open a Players screen backed by Sleeper: search everyone, positional ranks, injury tags,
  who's rostered in this league, who's free.
- Open the Test League and run a full live snake draft: clock per pick, your turn highlighted,
  queue your targets, autopick if you time out, commissioner can pause, resume, skip, or undo.
- Watch the board fill in live for everyone in the room at once.
- When the draft finishes, every team's roster is created automatically.

### Still stubbed after Pass 1

Lineups, weekly scoring, schedule, waivers, trades, standings, activity feed, playoff bracket.
Those are Passes 2–4.

### Technical notes

**Database (one migration, all tables RLS'd + granted):**
`leagues`, `league_members`, `user_preferences`, `league_settings`, `teams_v2`,
`nfl_state`, `nfl_players`, `player_stats`, `player_projections`,
`drafts`, `draft_picks_v2`, `draft_queues`, `roster_spots`,
plus `league_id` on `chat_messages`. New league tables use new names so the current
ESPN-era tables keep working until their screens are retired.
Membership checks go through a security-definer `is_league_member(league_id, uid)` /
`league_role(...)` to avoid recursive RLS.

**Sleeper sync (server functions, never called from the browser directly):**
- `GET /players/nfl` → `nfl_players`, at most once per 24h or on commissioner "Refresh player pool".
- `GET /state/nfl` → `nfl_state`, 15 min in season.
- Weekly stats → `player_stats`, 5 min during games, else 30–60 min.
- Projections optional and non-fatal. Trending add/drop cached 30–60 min, display only.
- Our `nfl_players.id` UUID is the key stored everywhere; `external_id` holds the Sleeper id.
- Stale feed shows a commissioner-only banner; cached players still draft.

**Draft room:** server-authoritative. `humanPick` / `autopick` / `advance` server functions
validate turn, availability, and roster legality; Supabase Realtime pushes board updates;
a deadline sweeper autopicks on expiry. Availability = not in `draft_picks_v2` and not in
`roster_spots` for that league.

**Removal of ESPN:** Pass 1 leaves the ESPN screens untouched and adds the new ones alongside,
so nothing breaks mid-pass. ESPN code and its screens are deleted in Pass 2 once the league
engine feeds standings/matchups. The existing mock-draft tools stay as-is for now and are
folded into the real draft room later.

### QA list at end of Pass 1

League switcher · Players search + availability · Draft settings · Draft lobby and seat claim ·
Live draft room (clock, queue, autopick, pause/skip/undo) · Rosters after draft completes ·
Commissioner "Refresh player pool".
