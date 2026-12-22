/** Server-only loader for league lore: imported ESPN history plus the native BB season. */
import type { LoreGame, LorePick, LoreRosterRow, LoreTrade } from "./league-lore";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function all(q: () => any) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

export interface Raw {
  teams: { id: string; name: string; current: boolean; aliases: string[] }[]; games: LoreGame[]; rows: LoreRosterRow[]; trades: LoreTrade[]; picks: LorePick[]; boxSeasons: number[];
  /** Current-season weekly points for traded players (tradeHoldRows) — trade grading only, never lineup awards. */
  tradeRows: LoreRosterRow[];
  sport: string;
  /** The app's own season (no roster rows): weekly league points for drafted players, for History → Drafts. */
  draftWeekly?: import("./draft-journey").WeeklySeason | undefined;
}

export async function gather(leagueId: string): Promise<Raw> {
  const a = await db();
  const { resolveFranchise, formerId } = await import("./league-history");
  const [{ data: teams }, { data: league }, { data: hf }, { data: hm }] = await Promise.all([
    a.from("teams_v2").select("id, name").eq("league_id", leagueId),
    a.from("leagues").select("season_year, sport").eq("id", leagueId).maybeSingle(),
    a.from("league_history_franchises").select("season, espn_team_id, team_name, owner_name, team_id, former_label").eq("league_id", leagueId),
    a.from("league_history_matchups").select("season, week, home_espn_id, away_espn_id, home_pts, away_pts, is_playoff").eq("league_id", leagueId),
  ]);
  const fr = new Map<string, string>();
  const aliases = new Map<string, Set<string>>();
  for (const f of hf ?? []) {
    const id = resolveFranchise(f);
    if (!id) continue;
    fr.set(`${f.season}:${f.espn_team_id}`, id);
    (aliases.get(id) ?? (aliases.set(id, new Set()), aliases.get(id)!)).add(`${f.team_name} (${f.season})`);
  }
  const imported = new Set((hm ?? []).map((m: any) => m.season as number));
  const yr = (league?.season_year as number | null) ?? new Date().getFullYear();
  const games: LoreGame[] = [];
  for (const m of hm ?? []) {
    const h = fr.get(`${m.season}:${m.home_espn_id}`), w = fr.get(`${m.season}:${m.away_espn_id}`);
    if (!h || !w || h === w) continue;
    games.push({ id: `${m.season}-${m.week}-${m.home_espn_id}-${m.away_espn_id}`, season: m.season, week: m.week, homeId: h, awayId: w, homePts: Number(m.home_pts), awayPts: Number(m.away_pts), playoff: m.is_playoff, box: false });
  }
  // Native BB season (every league): finished weeks only.
  const native: string[] = [];
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport((league as any)?.sport)) {
    const { hoopsLoreGames } = await import("./hoops.server");
    const h = await hoopsLoreGames(leagueId).catch(() => null);
    const season = h?.season ?? yr;
    if (h && !imported.has(season)) {
      for (const g of h.games) games.push({ id: `n-${g.week}-${g.home}`, season, week: g.week, homeId: g.home, awayId: g.away, homePts: g.homePts, awayPts: g.awayPts, playoff: g.playoff, box: false });
    } else if (h) {
      const covered = new Set(games.filter((g) => g.season === season).map((g) => `${g.week}:${[g.homeId, g.awayId].sort().join(":")}`));
      for (const g of h.games) if (!covered.has(`${g.week}:${[g.home, g.away].sort().join(":")}`)) games.push({ id: `n-${g.week}-${g.home}`, season, week: g.week, homeId: g.home, awayId: g.away, homePts: g.homePts, awayPts: g.awayPts, playoff: g.playoff, box: false });
    }
  } else if (!imported.has(yr)) {
    const { currentWeek } = await import("./lineup.server");
    const [{ week }, { data: sched }, { data: scores }] = await Promise.all([
      currentWeek(),
      a.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff, round_name, home_seed, away_seed").eq("league_id", leagueId),
      a.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId),
    ]);
    const pts = new Map((scores ?? []).map((s: any) => [`${s.team_id}:${s.week}`, s.actual as number | null]));
    for (const g of sched ?? []) {
      const h = pts.get(`${g.home_team_id}:${g.week}`), w = pts.get(`${g.away_team_id}:${g.week}`);
      if (g.week >= week || !g.home_team_id || !g.away_team_id || h == null || w == null) continue;
      const round = (g.round_name as string | null) ?? null;
      games.push({
        id: `n-${g.week}-${g.home_team_id}`, season: yr, week: g.week, homeId: g.home_team_id, awayId: g.away_team_id, homePts: Number(h), awayPts: Number(w), playoff: Boolean(g.is_playoff), box: false,
        consolation: Boolean(g.is_playoff && round && /consolation|toilet|3rd|third/i.test(round)), round, homeSeed: g.home_seed ?? null, awaySeed: g.away_seed ?? null,
      });
    }
    native.push(String(yr));
  }
  // Imported box scores, drafts and trades.
  const [rr, dr, tr] = await Promise.all([
    all(() => a.from("league_history_rosters").select("season, week, espn_team_id, player_espn_id, player_name, position, slot, points, matchup_week").eq("league_id", leagueId).order("id")),
    a.from("league_history_drafts").select("season, overall_pick, round, espn_team_id, player_espn_id, player_name, position").eq("league_id", leagueId),
    a.from("league_history_trades").select("id, season, week, team_a, team_b, a_gets, b_gets").eq("league_id", leagueId),
  ]);
  const rows: LoreRosterRow[] = [];
  const pname = new Map<string, { name: string; pos: string }>();
  for (const r of rr) {
    const team = fr.get(`${r.season}:${r.espn_team_id}`);
    if (!team) continue;
    pname.set(r.player_espn_id, { name: r.player_name, pos: r.position });
    rows.push({ season: r.season, week: r.matchup_week ?? r.week, period: r.matchup_week != null ? r.week : undefined, team, player: r.player_espn_id, name: r.player_name, pos: r.position, slot: r.slot, pts: Number(r.points) });
  }
  const boxSeasons = [...new Set(rows.map((r) => r.season))];
  for (const g of games) if (boxSeasons.includes(g.season) && !g.id.startsWith("n-")) g.box = true;
  const picks: LorePick[] = [];
  for (const p of dr.data ?? []) {
    const team = fr.get(`${p.season}:${p.espn_team_id}`);
    if (!team) continue;
    const n = pname.get(p.player_espn_id);
    picks.push({ season: p.season, overall: p.overall_pick, round: p.round, team, player: p.player_espn_id, name: p.player_name || n?.name || `Player ${p.player_espn_id}`, pos: p.position || n?.pos || "" });
  }
  const holdPts = new Map<string, Record<number, number>>();
  let lastFinal = 0;
  const trades: LoreTrade[] = [];
  for (const t of tr.data ?? []) {
    const A = fr.get(`${t.season}:${t.team_a}`), B = fr.get(`${t.season}:${t.team_b}`);
    if (A && B) trades.push({ id: t.id, season: t.season, week: t.week, teamA: A, teamB: B, aGets: t.a_gets, bGets: t.b_gets });
  }
  // Native drafts + trades for the current BB season.
  const draftUuid = new Map<string, string>(); // lore id → nfl_players.id
  let draftWeekly: Raw["draftWeekly"];
  if (native.length) {
    const [{ data: drafts }, { data: lt }] = await Promise.all([
      a.from("drafts").select("id, season, kind, status").eq("league_id", leagueId).eq("status", "complete"),
      // Finished trades are "executed" (older rows may say "accepted").
      a.from("league_trades").select("id, from_team_id, to_team_id, effective_week, resolved_at, created_at, league_trade_items(player_id, from_team_id, to_team_id, nfl_players(full_name, position, espn_id))").eq("league_id", leagueId).in("status", ["executed", "accepted"]),
    ]);
    // Only a draft held for this season: an earlier season's draft is already in History.
    const d = (drafts ?? []).find((x: any) => (x.season ?? yr) === yr && x.kind !== "rookie") ?? (drafts ?? []).find((x: any) => (x.season ?? yr) === yr);
    // Trades from before the league rolled into this season were saved to History with that season.
    const { data: ds } = await a.from("dynasty_seasons").select("lottery_json").eq("league_id", leagueId).eq("season", yr).maybeSingle();
    const rolledAt = (ds?.lottery_json as { rolledAt?: string } | null)?.rolledAt ?? null;
    if (d) {
      const { data: dp } = await a.from("draft_picks_v2").select("overall_pick, round, team_id, player_id, nfl_players(full_name, position, espn_id)").eq("draft_id", d.id).order("overall_pick");
      // ESPN ids when we have them, so picks line up with trades and imported rosters.
      for (const p of dp ?? []) if (p.player_id) {
        const loreId = p.nfl_players?.espn_id ? String(p.nfl_players.espn_id) : p.player_id;
        draftUuid.set(loreId, p.player_id);
        picks.push({ season: yr, overall: p.overall_pick, round: p.round, team: p.team_id, player: loreId, name: p.nfl_players?.full_name ?? "Player", pos: p.nfl_players?.position ?? "" });
      }
    }
    const { sameTrade } = await import("./espn-trade-audit");
    // Weekly league-scored points for every player in this season's app trades.
    const uuidOf = new Map<string, string>(); // lore id → nfl_players.id
    const seasonTrades = (lt ?? []).filter((t: any) => !rolledAt || String(t.resolved_at ?? t.created_at ?? rolledAt) >= rolledAt);
    for (const t of seasonTrades) for (const i of t.league_trade_items ?? []) if (i.player_id) uuidOf.set(i.nfl_players?.espn_id ? String(i.nfl_players.espn_id) : i.player_id, i.player_id);
    if (!(league as any)?.sport || (league as any).sport === "nfl") {
      try {
        const [{ loadFacts, scoringCols, leagueRules }, { currentWeek }] = await Promise.all([import("./trade-history.server"), import("./lineup.server")]);
        const [{ week }, cols, rules] = await Promise.all([currentWeek(), scoringCols(leagueId), leagueRules(leagueId)]);
        const facts = await loadFacts([...new Set(uuidOf.values())], yr, cols, rules);
        for (const [loreId, uuid] of uuidOf) { const f = facts.get(uuid); if (f) holdPts.set(loreId, f.pts); }
        lastFinal = week - 1;
      } catch { /* trades still list; values stay 0 */ }
    }
    for (const t of seasonTrades) {
      const items = (t.league_trade_items ?? []).filter((i: any) => i.player_id);
      // ESPN ids when we have them, so points from imported weekly rosters line up with the players.
      const it = (i: any) => ({ id: i.nfl_players?.espn_id ? String(i.nfl_players.espn_id) : i.player_id, name: i.nfl_players?.full_name ?? "Player", pos: i.nfl_players?.position ?? "" });
      // The same deal rebuilt from imported roster snapshots this season: keep the app's copy (exact week and makeup).
      const asMoves = (x: { teamA: string; teamB: string; aGets: { id: string }[]; bGets: { id: string }[] }) => [...x.aGets.map((g) => ({ player: g.id, from: 0, to: 1 })), ...x.bGets.map((g) => ({ player: g.id, from: 1, to: 2 }))];
      const mine = { teamA: t.from_team_id, teamB: t.to_team_id, aGets: items.filter((i: any) => i.to_team_id === t.from_team_id).map(it), bGets: items.filter((i: any) => i.to_team_id === t.to_team_id).map(it) };
      for (let k = trades.length - 1; k >= 0; k--) {
        const h = trades[k]!;
        if (h.season !== yr) continue;
        const flip = h.teamA === mine.teamB;
        const hm = flip ? { teamA: h.teamB, teamB: h.teamA, aGets: h.bGets, bGets: h.aGets } : h;
        if (hm.teamA === mine.teamA && hm.teamB === mine.teamB && sameTrade({ week: h.week, moves: asMoves(hm) }, { week: t.effective_week ?? 0, moves: asMoves(mine) })) trades.splice(k, 1);
      }
      trades.push({ id: t.id, season: yr, week: t.effective_week ?? 0, teamA: t.from_team_id, teamB: t.to_team_id, aGets: items.filter((i: any) => i.to_team_id === t.from_team_id).map(it), bGets: items.filter((i: any) => i.to_team_id === t.to_team_id).map(it), ...(t.resolved_at ? { at: t.resolved_at } : {}) });
    }
  }
  // This season's draft when it wasn't held in the app (a league linked to ESPN drafts there):
  // the saved ESPN draft results first, then ESPN itself.
  if (!picks.some((p) => p.season === yr) && (!(league as any)?.sport || (league as any).sport === "nfl")) {
    try {
      const { data: ldr } = await a.from("league_draft_results").select("overall_pick, round, team_id, player_id, nfl_players(full_name, position, espn_id)").eq("league_id", leagueId).eq("season", yr).order("overall_pick");
      for (const p of ldr ?? []) if (p.player_id && p.team_id) {
        const loreId = p.nfl_players?.espn_id ? String(p.nfl_players.espn_id) : p.player_id;
        draftUuid.set(loreId, p.player_id);
        picks.push({ season: yr, overall: p.overall_pick, round: p.round, team: p.team_id, player: loreId, name: p.nfl_players?.full_name ?? "Player", pos: p.nfl_players?.position ?? "" });
      }
      if (!picks.some((p) => p.season === yr)) {
        const { historySource, historyJson } = await import("./espn-history.server");
        const source = await historySource(a, leagueId);
        const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", leagueId).maybeSingle();
        const espn = await historyJson(source, yr, "view=mDraftDetail&view=mTeam", cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null);
        const raw = ((espn.draftDetail?.picks ?? []) as any[]).filter((p) => p.playerId);
        if (raw.length) {
          const { mapEspnTeams } = await import("./espn-import.server");
          const linked = await mapEspnTeams(leagueId).then((m: any) => m.map as Map<number, string>).catch(() => new Map<number, string>());
          const teamOf = (id: number) => fr.get(`${yr}:${id}`) ?? linked.get(id) ?? null;
          const ids = [...new Set(raw.map((p) => String(p.playerId)))];
          const { data: np } = await a.from("nfl_players").select("id, full_name, position, espn_id").in("espn_id", ids);
          const byEspn = new Map((np ?? []).map((x: any) => [String(x.espn_id), x]));
          for (const p of raw) {
            const team = teamOf(Number(p.teamId));
            if (!team) continue;
            const id = String(p.playerId), n = byEspn.get(id) as any;
            if (n?.id) draftUuid.set(id, n.id);
            picks.push({ season: yr, overall: Number(p.overallPickNumber), round: Number(p.roundId), team, player: id, name: n?.full_name ?? pname.get(id)?.name ?? `Player ${id}`, pos: n?.position ?? pname.get(id)?.pos ?? "" });
          }
        }
      }
    } catch { /* no ESPN link or ESPN down: the season just has no board yet */ }
  }
  // Weekly league points for this season's drafted players (no imported box scores for it).
  if (draftUuid.size && !boxSeasons.includes(yr) && (!(league as any)?.sport || (league as any).sport === "nfl")) {
    try {
      const [{ loadFacts, scoringCols, leagueRules }, { currentWeek }] = await Promise.all([import("./trade-history.server"), import("./lineup.server")]);
      const [{ week }, cols, rules] = await Promise.all([currentWeek(), scoringCols(leagueId), leagueRules(leagueId)]);
      const done = week - 1;
      const facts = await loadFacts([...new Set(draftUuid.values())], yr, cols, rules);
      const pts = new Map<string, Record<number, number>>();
      for (const [loreId, uuid] of draftUuid) {
        const f = facts.get(uuid);
        if (!f) continue;
        const wk: Record<number, number> = {};
        for (const [w, v] of Object.entries(f.pts)) if (Number(w) <= done) wk[Number(w)] = v;
        pts.set(loreId, wk);
      }
      // A mid-season startup league only owned players from its first week on.
      const { data: lsRow } = await a.from("league_settings").select("schedule_json").eq("league_id", leagueId).maybeSingle();
      const firstWeek = Number((lsRow?.schedule_json as { first_week?: number } | null)?.first_week ?? 1) || 1;
      draftWeekly = { season: yr, lastWeek: done, pts, firstWeek };
      // Who has each drafted player today, and the week he got there.
      const uuidToLore = new Map([...draftUuid].map(([l, u]) => [u, l]));
      const { data: spots } = await a.from("roster_spots").select("team_id, player_id, acquisition, acquired_at").eq("league_id", leagueId).in("player_id", [...draftUuid.values()]);
      const { weekForDate } = await import("./season-week");
      const now = new Map<string, string>(), since = new Map<string, number>();
      for (const s of spots ?? []) {
        const l = uuidToLore.get(s.player_id);
        if (!l) continue;
        now.set(l, s.team_id);
        if (s.acquisition !== "draft" && s.acquired_at) since.set(l, Math.min(done + 1, weekForDate(yr, new Date(s.acquired_at))));
      }
      draftWeekly.now = now; draftWeekly.since = since;
      // ESPN-linked league: ESPN's own weekly rosters say exactly who had whom each week.
      try {
        const { historySource, historyJson } = await import("./espn-history.server");
        const source = await historySource(a, leagueId);
        const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", leagueId).maybeSingle();
        const cookie = cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null;
        const { mapEspnTeams } = await import("./espn-import.server");
        const linked = await mapEspnTeams(leagueId).then((m: any) => m.map as Map<number, string>).catch(() => new Map<number, string>());
        const teamOf = (id: number) => fr.get(`${yr}:${id}`) ?? linked.get(id) ?? null;
        const weeks = Array.from({ length: done }, (_, i) => i + 1);
        const owners = new Map<string, Record<number, string | null>>();
        for (const l of draftUuid.keys()) owners.set(l, {});
        for (let i = 0; i < weeks.length; i += 6) {
          const got = await Promise.all(weeks.slice(i, i + 6).map((w) => historyJson(source, yr, `view=mRoster&scoringPeriodId=${w}`, cookie).then((d) => ({ w, d }))));
          for (const { w, d } of got) {
            const held = new Map<string, string | null>();
            for (const t of (d.teams ?? []) as any[]) for (const e of t.roster?.entries ?? []) held.set(String(e.playerId), teamOf(Number(t.id)));
            // An empty week or a team we can't place would read as drops: leave that week out.
            if (!held.size) continue;
            for (const [l, rec] of owners) { const t = held.get(l); if (t !== null) rec[w] = t ?? null; }
          }
        }
        draftWeekly.owners = owners;
      } catch { /* not linked to ESPN: trades plus today's roster */ }
    } catch { /* boards still list; numbers stay empty */ }
  }
  const out = new Map<string, Raw["teams"][number]>();
  for (const t of teams ?? []) out.set(t.id, { id: t.id, name: t.name, current: true, aliases: [...(aliases.get(t.id) ?? [])] });
  for (const f of hf ?? []) {
    if (f.team_id || !f.former_label?.trim()) continue;
    const id = formerId(f.former_label);
    if (!out.has(id)) out.set(id, { id, name: f.former_label.trim(), current: false, aliases: [...(aliases.get(id) ?? [])] });
  }
  const { tradeHoldRows } = await import("./league-lore");
  const tradeRows = native.length && holdPts.size && !boxSeasons.includes(yr) ? tradeHoldRows(trades, yr, holdPts, lastFinal) : [];
  return { teams: [...out.values()], games, rows, trades, picks, boxSeasons, tradeRows, sport: String((league as any)?.sport ?? "nfl"), draftWeekly };
}
