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
- Live play rows use one shared sport-aware cue system so every league gets the same dense feed with sport-specific signals.
- Player-led live plays resolve athlete IDs from feed participants or the game roster so headshots appear before team-logo fallbacks.
- Live sports achievements use one server-authoritative cross-sport catalog, deduplicated persistence, and shared game/player/Scores UI; sport-specific rules belong in the catalog rather than route components.
- Soccer uses one shared sport key with competition-scoped data, queries, preferences, and caches so leagues and cups never mix.
- Scheduled job endpoints (src/routes/api/public/hooks/*) must use requireJobToken + runJob from src/lib/job-guard.server.ts: token lives in the private job_config table (pg_cron reads it from there), leases in job_locks prevent overlapping runs and record telemetry. Fast paths (refresh-scores, refresh-live) stay single-pass with no internal wait loops; slow work (grading, alerts, reminders, projections) lives in separate staggered jobs.
- Every sport's box score uses one player-first broadcast layout; sport feeds define categories and columns, while the shared UI owns presentation.
- Real-game alerts dispatch from shared sport_games/game_plays records and scope dedupe by sport, competition, game, event, and reference so every sport stays isolated and failed sends can retry.
