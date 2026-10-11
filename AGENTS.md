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

- Fantasy stays league/sport-scoped. Public roster trends use a durable sport cache + lease; match NFL by ESPN links, daily sports by feed IDs, never names.
- Badges share token finishes, source shapes and ownership groups; live marks attach only to triggering plays — parity.
- Live games use a compact score rail, expandable sport visual, and condensed player-first play cards.
- Resolve play athletes from participants or team-scoped role-aware roster matching; never treat football tacklers as the offensive play lead.
- Soccer shares one sport key but scopes data and caches by competition.
- Scheduled hooks use `requireJobToken` + `runJob`, private tokens, leases, fast passes, and staggered slow work.
- Box scores share one sticky player-identity stat-table layout; feeds own sport-specific categories and columns.
- Basketball substitutions live in a compact lineup-change strip above action plays, not individual play cards.
- Box-score player rows carry stable athlete IDs and rank by BB Score with sport-aware stat fallbacks.
- Share graphics are generated client-side from loaded box-score data; player cards merge every relevant category by stable athlete ID and omit empty stats.
- Profiles use season slugs before franchise IDs; Compare shows selected-season teams. Honors require athlete IDs and season evidence — shared IDs span relocations.
- Live stat lines come from box scores with season-total guards, never per-play parsing.
- Alert dedupe includes sport, competition, game, event, and reference; failed sends remain retryable.
- My Team shares one sport-aware lineup sheet; preserve headshots and open Bench/IR.
- Waiver assets/claims are sport-aware; pending claims are creator-private.
- Account owns appearance/admin; League stays member-facing. Share one validated editor and restore cosmetic device cache before paint, reconciling after auth to avoid flashes.
- Site Admin insights are aggregate-only rollups in src/lib/admin-insights.server.ts behind has_role admin checks; never expose chat/DM contents — protects member privacy.
- Stubs (attendance log) rows are owner-only via RLS; older games are looked up on demand from the league feed and never backfilled into sport_games — keeps storage and sync jobs small.
- The sport_games competition column scopes soccer by competition and college football by division (fcs/d2/d3, with FBS as ''); always go through scopeCompetition/normalizeCompetition in src/lib/college-divisions.ts so existing rows keep working.
- Play Score (src/lib/play-score.ts) is the single 0-10 per-play grader used by live cards, the daily rail and career history; career grading stores only notable plays in scored_plays/signature_games and tracks per-game grading in graded_games (never sport_games) — keeps storage small and Stubs' no-backfill rule intact.
- UFC Moments grade whole fights via computeFightScore (no play-by-play in the feed); one scored_plays row per fighter per fight with sequence derived from athlete id so both fighters fit the unique key.
- Live fantasy points (NFL via src/lib/fantasy-live.server.ts, NBA via syncNbaLive in hoops.server.ts) come from the Scores box-score feed (src/lib/fantasy-live.server.ts, player_stats.source='live', players linked via nfl_players.espn_id); the official stats feed overwrites once rows go quiet so corrections win — one source keeps fantasy and Scores in sync.
- Rivalry Week metadata lives in shared league settings while its pairings replace that sport's existing schedule rows atomically — this preserves scoring, standings, and sport parity.
- Daily sports share hoops.server.ts and daily-feeds.server.ts with sport-keyed tables; UI uses isDailySport and the registry, never NBA-only branches, so adding sports needs adapters, not engines.
- Daily rankings use `value` (projection × reliability × frequency); lineups use per-game `proj` to keep player roles comparable.
- Master ranking boards can auto-follow per sport via site_settings key auto_rank_boards (src/lib/auto-rank.server.ts), rewritten by the Tuesday weekly-rankings job; off unless the admin enables it — manual boards stay authoritative by default.
- College fantasy runs on the shared lineup engine: FBS assets mirror into fantasy_players (Team Offense IDs "T"-prefixed); eligibility lives in the bundle — avoids NFL UUID keys.
- College rules share scoring/eligibility/locks; Team Offense weights persist separately in college rules, preventing player-score fallback. Feeds preserve commissioner overrides.
- College schools require season-specific FBS membership and FBS conference parents; ESPN's generic team endpoint ignores group filters and leaks lower divisions.
- Fantasy navigation uses the availability registry and separate narrow-screen league pickers for readability.
- Scores uses one sport/competition-keyed bottom news feed, separate from NFL alerts, to prevent cross-sport and duplicate headlines.
- Profile honors are separate cosmetic storage/insignia; server admin checks and admin-only RLS guard awards/removal, keeping recognition out of badge cases and permissions.

- Friends management shares FriendsDirectory between My Account and Chat, reusing directed follows and existing messaging permissions so both entry points stay consistent.
