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

- Fantasy HUD reads branch by league sport behind shared queries; settings, preferences, assets and trades stay league-scoped and sport-aware.
- Account achievements use one shared badge UI; source is always encoded by shape (fantasy shield, scores circle, predictions hexagon) so badges stay recognizable everywhere.
- Live game screens use a compact score rail and expandable sport visual above condensed, sport-aware play cards so multiple plays fit on a phone.
- Player-led live plays resolve athlete IDs from feed participants or the game roster so headshots appear before team-logo fallbacks.
- Live sports achievements use one server-authoritative cross-sport catalog and deduplicated persistence; game screens attach them only to triggering play cards, while sport-specific rules stay in the catalog.
- Soccer uses one shared sport key with competition-scoped data, queries, preferences, and caches so leagues and cups never mix.
- Scheduled job endpoints (src/routes/api/public/hooks/*) use requireJobToken + runJob from src/lib/job-guard.server.ts: private token in job_config, leases in job_locks, single-pass fast paths, staggered slow work.
- Every sport's box score uses one player-first broadcast layout; sport feeds define categories and columns, while the shared UI owns presentation.
- Live play cards show the athlete's running game stat line from the box-score query (src/lib/live-stat-lines.ts, last-name matching, season-total guard), not per-play parsing.
- Real-game alerts dispatch from shared sport_games/game_plays records and scope dedupe by sport, competition, game, event, and reference so every sport stays isolated and failed sends can retry.
- My Team uses one sport-aware lineup sheet: separated rows keep headshots visible, starters stay together, and Bench/IR start open.
- Waivers use sport-aware assets/claims; pending claims are private to their creator.
- Account owns shared appearance plus all commissioner/site-admin entry points; League navigation stays member-facing.

- Trade Calculator and Trade Hub share one headshot-first two-roster workspace so selection, grading, and offers stay consistent.
