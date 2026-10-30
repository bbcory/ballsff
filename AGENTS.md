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
- Box-score player rows carry stable athlete IDs and rank by BB Score with sport-aware stat fallbacks.
- Share graphics are generated client-side from loaded box-score data; player cards merge every relevant category by stable athlete ID and omit empty stats.
- Profiles use season slugs before franchise IDs; Compare shows selected-season teams. Honors require athlete IDs and season evidence — shared IDs span relocations.
- Live stat lines: box scores with season-total guards, not per-play parsing.
- Alert dedupe includes sport, competition, game, event, and reference; failed sends remain retryable.
- My Team shares one sport-aware lineup sheet; preserve headshots and open Bench/IR.
- Waiver assets/claims are sport-aware; pending claims are creator-private.
- Account owns appearance/admin; League stays member-facing. Share one validated editor and restore cosmetic device cache before paint, reconciling after auth to avoid flashes.
- Site Admin insights are aggregate-only rollups in src/lib/admin-insights.server.ts behind has_role admin checks; never expose chat/DM contents — protects member privacy.
- Stubs (attendance log) rows are owner-only via RLS; older games are looked up on demand from the league feed and never backfilled into sport_games — small storage.
- sport_games competition scopes soccer and CFB divisions (fcs/d2/d3; FBS=''); use scopeCompetition/normalizeCompetition in college-divisions.ts for legacy rows.
- Live fantasy uses the Scores box-score feed: NFL fantasy-live.server.ts, NBA syncNbaLive in hoops.server.ts; player_stats.source='live', linked by nfl_players.espn_id. Official stats overwrite quiet rows so corrections win.
- Rivalry Week metadata lives in shared league settings while its pairings replace that sport's existing schedule rows atomically — preserves scoring/standings parity.
- Daily sports share hoops.server.ts and daily-feeds.server.ts with sport-keyed tables; UI uses isDailySport and the registry, never NBA-only branches, so adding sports needs adapters, not engines. Rankings use `value`, lineups per-game `proj`; basketball subs show as a lineup strip.
- Master ranking boards can auto-follow per sport (site_settings auto_rank_boards, src/lib/auto-rank.server.ts), rewritten by the Tuesday rankings job; off by default — manual boards stay authoritative.
- College fantasy runs on the shared lineup engine: FBS assets mirror into fantasy_players (Team Offense IDs "T"-prefixed); eligibility lives in the bundle — avoids NFL UUID keys.
- College rules share scoring/eligibility/locks; Team Offense weights persist separately in college rules, preventing player-score fallback. Feeds preserve commissioner overrides.
- College schools require season-specific FBS membership and FBS conference parents; ESPN's generic team endpoint ignores group filters and leaks lower divisions.
- Fantasy nav uses the availability registry and narrow-screen league pickers.
- Scores uses one sport/competition-keyed bottom news feed, separate from NFL alerts, to prevent cross-sport and duplicate headlines.
- Profile honors are separate cosmetic storage/insignia; server admin checks and admin-only RLS guard awards/removal.
- Account/Chat share FriendsDirectory and ContactMember; scoped game conversations and expiring friend presence use RLS for privacy.
- Subfolders may have AGENTS.md; read first.
- Public /lab never imports the admin HQ model (tested); feed gaps use public fallbacks (nflverse by ESPN id, ESPN lines, Open-Meteo), never invented values.
- Lab: player-context.ts for roles/availability; roster advice only with 'Use my team'.
- Hot tables: skip_unchanged trigger cuts redundant writes.
- NFL fantasy week: only currentWeek() (Tue 12 AM ET clock, held until prior games final), never nfl_state.week — feed lags; weekly work in nfl-rollover.server.ts; waivers separate.
- Live game pages send a 1 s heartbeat (pingScoreGame); refresh-gate hot set (most-watched, capped) gets ~1 s shared pulls, per-host 429/5xx brake in fast-live — upstream load scales with watched games, not viewers.
- ESPN hoops links (espn-hoops-sync.server.ts) mirror rosters/lineups on refresh-nba; rewrite a day only when ESPN changed — BB edits survive.
- NFL projections: injury hand-offs and defense-by-style edges live in projection-context.ts (pure) and are learned from each team's own usage history, never depth charts; new absences only — avoids double counting. Backup-QB effect uses the backup's per-throw efficiency; each factor is auto-disabled when checkFactors shows it raises the recent average miss (site_settings projection_factors). Play-by-play layers (slot/outside, pace, red-zone/air share, pressure) live in projection-layers.ts, fed by weekly nfl_pbp_context snapshots per through-week so replays never see the future.
- Lab pool/intel builds are cached durably in lab_cache (src/lib/lab-cache.server.ts): fresh 10 min, stale-while-rebuild up to 6 h — cold server instances otherwise rebuild for seconds.
- PFF Pro data (src/lib/pff.server.ts) is pulled only by the leased weekly refresh-pff job (100 reads/min account budget), linked NFL by pff_id→espn_id via nflverse, and read through pff_season_cache; its projection layers (routes, trench) are judged by checkFactors like every other layer.
- Field sports (NASCAR/F1/golf/tennis) use event-sports.server.ts + /live/event/$sport/$eventId, not home/away game rows; attach live feeds only by exact provider event/session IDs — prevents wrong-race data.

- Device screen cache: src/lib/persist-cache.ts allowlists slow-changing query keys per account (deny live/draft/chat/waivers/trades/predict/admin), restored stale — keeps return visits instant without leaking or showing stale live data.
- Playoff odds: pure Monte Carlo in src/lib/playoff-odds.ts fed by power-rankings gather() inputs (roster strength, results, schedule); byes derive from the league's playoff_teams like the bracket — one model for every sport, kept out of AI ranking notes.
- Team roster rankings (NFL) come from src/lib/team-strength.ts (pure, lineup-first: weekly best lineup with waiver fill, depth vs streamers, bench upside) via team-strength.server.ts; power rankings/playoff odds read the same starters number and weekly ranks snapshot to team_strength_snapshots — one roster-strength truth across pages.
- Trade history (src/lib/trade-retro.ts pure, trade-history.server.ts I/O): Then = pre-game projections at the trade week, Now = real points since + current projections, both counting only points above waiver level; ESPN trades are rebuilt from weekly roster snapshots since the public feed hides trade items — one comparable scale for app and imported trades.
- Superlatives: pure src/lib/superlatives.ts via superlatives.server.ts (15-min cache), reusing trade-history loaders; pickup credit only from logged adds (app adds + ESPN WAIVER/FREEAGENT log), never roster-snapshot inference — saved snapshots are partial and miss ESPN trades.
