<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Fantasy HUD reads must branch by league sport behind the shared query API, so every sport renders the same dashboard and matchup routes without duplicating UI.
- League settings, active-league preferences, trade assets, and trade screens stay league-scoped and sport-aware; preserve only the explicitly private ESPN sync exception.
- Account achievements use one shared badge UI; source is always encoded by shape (fantasy shield, scores circle, predictions hexagon) so badges stay recognizable everywhere.
- Live game screens use a compact score rail and expandable sport visual above condensed, sport-aware play cards so multiple plays fit on a phone.
- Player-led live plays resolve athlete IDs from feed participants or the game roster so headshots appear before team-logo fallbacks.
- Live sports achievements use one server-authoritative cross-sport catalog and deduplicated persistence; game screens attach them only to triggering play cards, while sport-specific rules stay in the catalog.
- Soccer uses one shared sport key with competition-scoped data, queries, preferences, and caches so leagues and cups never mix.
- Scheduled job endpoints (src/routes/api/public/hooks/*) use requireJobToken + runJob from src/lib/job-guard.server.ts: private token in job_config, leases in job_locks, single-pass fast paths, staggered slow work.
- Every sport's box score uses one player-first broadcast layout; sport feeds define categories and columns, while the shared UI owns presentation.
- Live play cards show the athlete's running game stat line from the box-score query (src/lib/live-stat-lines.ts, last-name matching, season-total guard), not per-play parsing.
- Real-game alerts dispatch from shared sport_games/game_plays records and scope dedupe by sport, competition, game, event, and reference so every sport stays isolated and failed sends can retry.
- My Team uses one sport-aware lineup sheet: comfortable separated rows keep headshots visible, starters stay together, and bench/IR collapse below roster depth and news.
