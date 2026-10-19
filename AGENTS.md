<!-- LOVABLE:BEGIN -->
> Preserve git history; keep the synced branch working.
<!-- LOVABLE:END -->

- Fantasy stays league/sport-scoped. Public roster trends use a durable sport cache + lease; match NFL by ESPN links, daily sports by feed IDs, never names.
- Badges share token finishes, source shapes and ownership groups; live marks attach only to triggering plays — parity.
- Live cards share kick/return facts and confirmed first-down detection; never infer results from pre-play downs — preserves event identity.
- Resolve play athletes from participants or team-scoped role-aware roster matching; never treat football tacklers as the offensive play lead.
- Soccer: one sport key; data/caches scoped by competition.
- Scheduled hooks use `requireJobToken` + `runJob`, private tokens, leases, fast passes, and staggered slow work.
- Box scores share one sticky player-identity stat-table layout; feeds own sport-specific categories and columns.
- Basketball subs: compact lineup strip above plays.
- Box-score player rows carry stable athlete IDs and rank by BB Score with sport-aware stat fallbacks.
- Share graphics are generated client-side from loaded box-score data; player cards merge every relevant category by stable athlete ID and omit empty stats.
- Profiles use season slugs before franchise IDs; Compare shows selected-season teams. Honors require athlete IDs and season evidence — shared IDs span relocations.
- Live stat lines: box scores with season-total guards, not per-play parsing.
- Alert dedupe includes sport, competition, game, event, and reference; failed sends remain retryable.
- My Team shares one sport-aware lineup sheet; preserve headshots and open Bench/IR.
- Waiver assets/claims are sport-aware; pending claims are creator-private.
- Account owns appearance/admin; League stays member-facing. Share one validated editor and restore cosmetic device cache before paint, reconciling after auth to avoid flashes.
- Site Admin insights are aggregate-only rollups in src/lib/admin-insights.server.ts behind has_role admin checks; never expose chat/DM contents — protects member privacy.
- Stubs (attendance log) rows are owner-only via RLS; older games are looked up on demand from the league feed and never backfilled into sport_games — keeps storage and sync jobs small.
- sport_games competition scopes soccer and CFB divisions (fcs/d2/d3; FBS=''); use scopeCompetition/normalizeCompetition in college-divisions.ts for legacy rows.
- Play Score (src/lib/play-score.ts) is the single 0-10 play grader for live cards, daily rail and career history; career grading stores only notable plays (scored_plays/signature_games) and per-game state in graded_games, never sport_games — small storage, Stubs no-backfill.
- UFC Moments grade whole fights via computeFightScore (no play-by-play in the feed); one scored_plays row per fighter per fight with sequence derived from athlete id so both fighters fit the unique key.
- Live fantasy uses the Scores box-score feed: NFL fantasy-live.server.ts, NBA syncNbaLive in hoops.server.ts; player_stats.source='live', linked by nfl_players.espn_id. Official stats overwrite quiet rows so corrections win.
- Rivalry Week metadata lives in shared league settings while its pairings replace that sport's existing schedule rows atomically — this preserves scoring, standings, and sport parity.
- Daily sports share hoops.server.ts and daily-feeds.server.ts with sport-keyed tables; UI uses isDailySport and the registry, never NBA-only branches, so adding sports needs adapters, not engines.
- Daily rankings use `value` (projection × reliability × frequency); lineups use per-game `proj` to keep player roles comparable.
- Master ranking boards can auto-follow per sport (site_settings auto_rank_boards, src/lib/auto-rank.server.ts), rewritten by the Tuesday rankings job; off by default — manual boards stay authoritative.
- College fantasy runs on the shared lineup engine: FBS assets mirror into fantasy_players (Team Offense IDs "T"-prefixed); eligibility lives in the bundle — avoids NFL UUID keys.
- College rules share scoring/eligibility/locks; Team Offense weights persist separately in college rules, preventing player-score fallback. Feeds preserve commissioner overrides.
- College schools require season-specific FBS membership and FBS conference parents; ESPN's generic team endpoint ignores group filters and leaks lower divisions.
- Fantasy navigation uses the availability registry and separate narrow-screen league pickers for readability.
- Scores uses one sport/competition-keyed bottom news feed, separate from NFL alerts, to prevent cross-sport and duplicate headlines.
- Profile honors are separate cosmetic storage/insignia; server admin checks and admin-only RLS guard awards/removal, keeping recognition out of badge cases and permissions.

- Account/Chat share FriendsDirectory and ContactMember; scoped game conversations and expiring friend presence use RLS for privacy.
- Public /lab never imports the admin Trade Lab/HQ model (tested) — keeps admin edge.
- Subfolders may have AGENTS.md; read first.
- Lab fills feed gaps from public fallbacks: nflverse (snaps/red zone, linked by ESPN id via the nflverse player map, cached in lab_usage_extra), ESPN scoreboard lines and Open-Meteo when stored odds/weather are missing — never invent values.
