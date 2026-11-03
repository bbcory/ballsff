import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { LoreGame, LorePick, LoreRosterRow, LoreTrade } from "./league-lore";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function assertMember(supabase: any, leagueId: string, userId: string) {
  const { data } = await supabase.rpc("is_league_member", { _league_id: leagueId, _user_id: userId });
  if (!data) throw new Error("Not a member of this league");
}

async function all(q: () => any) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

interface Raw { teams: { id: string; name: string; current: boolean; aliases: string[] }[]; games: LoreGame[]; rows: LoreRosterRow[]; trades: LoreTrade[]; picks: LorePick[]; boxSeasons: number[] }

async function gather(leagueId: string): Promise<Raw> {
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
      a.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", leagueId),
      a.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId),
    ]);
    const pts = new Map((scores ?? []).map((s: any) => [`${s.team_id}:${s.week}`, s.actual as number | null]));
    for (const g of sched ?? []) {
      const h = pts.get(`${g.home_team_id}:${g.week}`), w = pts.get(`${g.away_team_id}:${g.week}`);
      if (g.week >= week || !g.home_team_id || !g.away_team_id || h == null || w == null) continue;
      games.push({ id: `n-${g.week}-${g.home_team_id}`, season: yr, week: g.week, homeId: g.home_team_id, awayId: g.away_team_id, homePts: Number(h), awayPts: Number(w), playoff: Boolean(g.is_playoff), box: false });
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
  const trades: LoreTrade[] = [];
  for (const t of tr.data ?? []) {
    const A = fr.get(`${t.season}:${t.team_a}`), B = fr.get(`${t.season}:${t.team_b}`);
    if (A && B) trades.push({ id: t.id, season: t.season, week: t.week, teamA: A, teamB: B, aGets: t.a_gets, bGets: t.b_gets });
  }
  // Native drafts + trades for the current BB season.
  if (native.length) {
    const [{ data: drafts }, { data: lt }] = await Promise.all([
      a.from("drafts").select("id, season, kind, status").eq("league_id", leagueId).eq("status", "complete"),
      a.from("league_trades").select("id, from_team_id, to_team_id, effective_week, resolved_at, league_trade_items(player_id, from_team_id, to_team_id, nfl_players(full_name, position))").eq("league_id", leagueId).eq("status", "accepted"),
    ]);
    const d = (drafts ?? []).find((x: any) => (x.season ?? yr) === yr && x.kind !== "rookie") ?? (drafts ?? [])[0];
    if (d) {
      const { data: dp } = await a.from("draft_picks_v2").select("overall_pick, round, team_id, player_id, nfl_players(full_name, position)").eq("draft_id", d.id).order("overall_pick");
      for (const p of dp ?? []) if (p.player_id) picks.push({ season: yr, overall: p.overall_pick, round: p.round, team: p.team_id, player: p.player_id, name: p.nfl_players?.full_name ?? "Player", pos: p.nfl_players?.position ?? "" });
    }
    for (const t of lt ?? []) {
      const items = (t.league_trade_items ?? []).filter((i: any) => i.player_id);
      const it = (i: any) => ({ id: i.player_id, name: i.nfl_players?.full_name ?? "Player", pos: i.nfl_players?.position ?? "" });
      trades.push({ id: t.id, season: yr, week: t.effective_week ?? 0, teamA: t.from_team_id, teamB: t.to_team_id, aGets: items.filter((i: any) => i.to_team_id === t.from_team_id).map(it), bGets: items.filter((i: any) => i.to_team_id === t.to_team_id).map(it) });
    }
  }
  const out = new Map<string, Raw["teams"][number]>();
  for (const t of teams ?? []) out.set(t.id, { id: t.id, name: t.name, current: true, aliases: [...(aliases.get(t.id) ?? [])] });
  for (const f of hf ?? []) {
    if (f.team_id || !f.former_label?.trim()) continue;
    const id = formerId(f.former_label);
    if (!out.has(id)) out.set(id, { id, name: f.former_label.trim(), current: false, aliases: [...(aliases.get(id) ?? [])] });
  }
  return { teams: [...out.values()], games, rows, trades, picks, boxSeasons };
}

export const getLore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.leagueId, context.userId);
    const { durableLab } = await import("./lab-cache.server");
    return durableLab(`lore:v7:${data.leagueId}`, 10 * 60_000, 6 * 3600_000, async () => {
      const L = await import("./league-lore");
      const raw = await gather(data.leagueId);
      const seasons = L.seasonsOf(raw.games);
      const per = seasons.map((s) => ({
        season: s,
        standings: L.standings(raw.games, s),
        trophies: L.seasonTrophies(raw.games, s),
        noTrade: raw.trades.some((t) => t.season === s) && raw.boxSeasons.includes(s) ? L.noTradeRecords(raw.games, raw.rows, raw.trades, s) : [],
        draft: L.draftGrades(raw.picks, raw.rows, s),
        superlatives: L.superlatives(raw.games, raw.rows, raw.trades, raw.picks, s),
        weeks: L.recordBook(raw.games.filter((g) => g.season === s), 1),
      }));
      return {
        teams: raw.teams,
        games: raw.games,
        seasons: per,
        records: L.recordBook(raw.games, 25),
        careers: L.careers(raw.games),
        trades: raw.trades.map((t) => ({ ...t, value: L.tradeValue(t, raw.rows) })).sort((a, b) => b.season - a.season || b.week - a.week),
        allTime: L.superlatives(raw.games, raw.rows, raw.trades, raw.picks, "all"),
        goat: (await import("./goat-ladder")).goatLadder(raw.games, raw.rows, raw.trades, raw.picks),
      };
    });
  });

export type Lore = Awaited<ReturnType<typeof getLore>>;

export const loreQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["lore", leagueId], queryFn: () => getLore({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 5 * 60_000 });

/** Full box score for one imported game: every player on both rosters. */
export const getLoreGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; gameId: string }) => ({ leagueId: String(d.leagueId), gameId: String(d.gameId) }))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.leagueId, context.userId);
    const [season = NaN, week = NaN, home = NaN, away = NaN] = data.gameId.split("-").map(Number);
    if (![season, week, home, away].every(Number.isFinite)) throw new Error("Unknown game");
    const a = await db();
    const [rows, { data: game }, { data: hf }] = await Promise.all([
      all(() => a.from("league_history_rosters").select("espn_team_id, player_espn_id, player_name, position, slot, points, week, matchup_week").eq("league_id", data.leagueId).eq("season", season).or(`matchup_week.eq.${week},and(matchup_week.is.null,week.eq.${week})`).in("espn_team_id", [home, away]).order("id")),
      a.from("league_history_matchups").select("home_pts, away_pts, is_playoff").eq("league_id", data.leagueId).eq("season", season).eq("week", week).eq("home_espn_id", home).eq("away_espn_id", away).maybeSingle(),
      a.from("league_history_franchises").select("espn_team_id, team_name, owner_name").eq("league_id", data.leagueId).eq("season", season).in("espn_team_id", [home, away]),
    ]);
    if (!game) throw new Error("Game not found");
    const ORDER = ["PG", "SG", "SF", "PF", "C", "G", "F", "UTIL", "QB", "RB", "WR", "TE", "RB/WR", "WR/TE", "FLEX", "OP", "D/ST", "K", "BE", "IR"];
    const side = (id: number) => ({
      name: (hf ?? []).find((f: any) => f.espn_team_id === id)?.team_name ?? "Team",
      owner: (hf ?? []).find((f: any) => f.espn_team_id === id)?.owner_name ?? "",
      players: [...(rows ?? []).filter((r: any) => r.espn_team_id === id).reduce((m: Map<string, any>, r: any) => {
          const key = `${r.player_espn_id}:${r.slot}`;
          const old = m.get(key); m.set(key, { name: r.player_name, pos: r.position, slot: r.slot, pts: (old?.pts ?? 0) + Number(r.points) }); return m;
        }, new Map<string, any>()).values()]
        .sort((x: any, y: any) => ORDER.indexOf(x.slot) - ORDER.indexOf(y.slot) || y.pts - x.pts),
    });
    return { season, week, playoff: game.is_playoff, homePts: Number(game.home_pts), awayPts: Number(game.away_pts), home: side(home), away: side(away) };
  });
