/**
 * Trade list import — I/O. Preview matches each listed trade to the league's
 * teams and our player table and compares it with the trades the app already
 * has; the admin confirms (and fixes any player the match wasn't sure of);
 * import writes the confirmed trades oldest first into league_trades
 * (source "manual", real date, effective week), so chained deals — a player
 * received in one trade and moved on in the next — keep their order. Rosters
 * are never touched: they already show the end result.
 */
import { foldName, fromTeam, importKey, overlaps, parseTradeList, pickPlayer, pickTeam, sameMoves, type PlayerCandidate, type PreviewRow, type ResolvedMove, type TradeListPreview, type TradeListResult } from "./trade-import";
import { effectiveWeekFor } from "./trade-history.server";
import { currentWeek } from "./lineup.server";

type Db = any;

interface AppTrade { id: string; source: string; week: number; at: string; key: string | null; moves: ResolvedMove[] }

async function existingTrades(a: Db, leagueId: string, season: number): Promise<AppTrade[]> {
  const { data } = await a.from("league_trades").select("id, source, effective_week, created_at, external_key, league_trade_items(player_id, from_team_id, to_team_id)").eq("league_id", leagueId).in("status", ["executed", "accepted"]).gte("created_at", `${season}-07-01`);
  return (data ?? []).map((t: any) => ({ id: t.id as string, source: (t.source ?? "app") as string, week: Number(t.effective_week ?? 0), at: t.created_at as string, key: t.external_key as string | null, moves: (t.league_trade_items ?? []).filter((i: any) => i.player_id).map((i: any) => ({ player: i.player_id, from: i.from_team_id, to: i.to_team_id })) as ResolvedMove[] }));
}

async function candidates(a: Db, names: string[]): Promise<PlayerCandidate[]> {
  const pool: PlayerCandidate[] = [];
  const lasts = [...new Set(names.map((n) => foldName(n).split(" ").pop() ?? "").filter((x) => x.length >= 2))];
  for (let i = 0; i < lasts.length; i += 15) {
    const or = lasts.slice(i, i + 15).map((l) => `full_name.ilike.%${l}%`).join(",");
    const { data } = await a.from("nfl_players").select("id, full_name, nfl_team, position, search_rank").or(or).limit(1000);
    for (const p of data ?? []) pool.push({ id: p.id, name: p.full_name, team: p.nfl_team ?? "", pos: p.position ?? "", rank: p.search_rank });
  }
  return pool;
}

export async function previewTradeList(a: Db, leagueId: string, text: string): Promise<TradeListPreview> {
  const { trades, errors } = parseTradeList(text);
  const { season } = await currentWeek();
  const [{ data: teams }, app] = await Promise.all([
    a.from("teams_v2").select("id, name").eq("league_id", leagueId),
    existingTrades(a, leagueId, season),
  ]);
  const teamList: { id: string; name: string }[] = ((teams ?? []) as { id: string; name: string }[]).map((t) => ({ id: t.id, name: String(t.name).trim() }));
  const pool = await candidates(a, trades.flatMap((t) => t.sides.flatMap((s) => s.gets.map((g) => g.name))));
  const rows: PreviewRow[] = trades.map((t): PreviewRow => {
    const year = new Date(t.at).getUTCFullYear();
    const week = effectiveWeekFor(season, new Date(t.at));
    const sides = t.sides.map((s) => {
      const team = pickTeam(s.team, teamList);
      const from = pickTeam(fromTeam(t, s), teamList);
      return {
        listed: s.team, teamId: team?.id ?? null, fromId: from?.id ?? null,
        gets: s.gets.map((g) => {
          const r = pickPlayer(g, pool);
          const options = pool.filter((c) => foldName(c.name) === foldName(g.name)).slice(0, 6);
          return { listed: g, playerId: r.match?.id ?? null, matched: r.match, sure: r.sure, note: r.note, options };
        }),
      };
    });
    const moves: ResolvedMove[] = sides.flatMap((s) => s.gets.filter((g) => g.playerId && s.teamId && s.fromId).map((g) => ({ player: g.playerId!, from: s.fromId!, to: s.teamId! })));
    const complete = sides.every((s) => s.teamId && s.fromId && s.gets.every((g) => g.playerId));
    const near = app.filter((x) => Math.abs(x.week - week) <= 1 || !x.week);
    const same = complete ? near.find((x) => sameMoves(x.moves, moves) || x.key === importKey(season, t.at, moves)) : undefined;
    const overlap = complete && !same ? near.filter((x) => overlaps(x.moves, moves)) : [];
    return {
      line: t.line, at: t.at, week, wrongSeason: year !== season, sides, complete,
      inApp: same ? { id: same.id, source: same.source } : null,
      overlaps: overlap.map((x) => ({ id: x.id, source: x.source, week: x.week, canReplace: x.source === "espn" || x.source === "manual" })),
    };
  });
  return { season, teams: teamList, errors, rows };
}

/**
 * Trade grade card for the Grades archive, once per trade, dated when the
 * trade happened and without a league news post (these are back-filled).
 * The retro grade (Trade history: at the trade vs now) needs nothing stored.
 */
async function gradeOnce(a: Db, leagueId: string, tradeId: string, at: string, moves: ResolvedMove[]) {
  const { data: has } = await a.from("trade_news").select("id").eq("trade_id", tradeId).limit(1);
  if (has?.length) return false;
  const [teamA, teamB] = [...new Set(moves.flatMap((m) => [m.from, m.to]))] as [string, string];
  if (!teamA || !teamB) return false;
  const { publishTradeNews } = await import("./trade-news.server");
  const story = await publishTradeNews({ leagueId, tradeId, teamAId: teamA, teamBId: teamB, sendA: moves.filter((m) => m.from === teamA).map((m) => m.player), sendB: moves.filter((m) => m.from === teamB).map((m) => m.player), quiet: true, at });
  return Boolean(story);
}

export interface ImportRow { at: string; week: number; moves: ResolvedMove[]; replace: string[] }

/** Write confirmed trades, oldest first. Returns counts. */
export async function importTradeList(a: Db, leagueId: string, rows: ImportRow[]): Promise<TradeListResult> {
  const { season } = await currentWeek();
  const { data: teams } = await a.from("teams_v2").select("id").eq("league_id", leagueId);
  const teamIds = new Set((teams ?? []).map((t: any) => t.id as string));
  const playerIds = [...new Set(rows.flatMap((r) => r.moves.map((m) => m.player)))];
  const known = new Set<string>();
  for (let i = 0; i < playerIds.length; i += 150) {
    const { data } = await a.from("nfl_players").select("id").in("id", playerIds.slice(i, i + 150));
    for (const p of data ?? []) known.add(p.id);
  }
  let added = 0, skipped = 0, replaced = 0, graded = 0;
  const app = await existingTrades(a, leagueId, season);
  for (const r of [...rows].sort((x, y) => x.at.localeCompare(y.at))) {
    if (new Date(r.at).getUTCFullYear() !== season) throw new Error(`Only ${season} trades can be imported here.`);
    if (r.moves.some((m) => !teamIds.has(m.from) || !teamIds.has(m.to) || m.from === m.to || !known.has(m.player))) throw new Error("A team or player in the list isn't in this league / player table.");
    const sides = new Set(r.moves.flatMap((m) => [m.from, m.to]));
    for (const t of sides) if (!r.moves.some((m) => m.to === t) || !r.moves.some((m) => m.from === t)) throw new Error("Each team in a trade has to give and get at least one player.");
    const key = importKey(season, r.at, r.moves);
    const had = app.find((x) => x.key === key || (sameMoves(x.moves, r.moves) && Math.abs(x.week - r.week) <= 1));
    if (had) { skipped++; await gradeOnce(a, leagueId, had.id, r.at, r.moves); continue; }
    for (const id of r.replace) {
      const old = app.find((x) => x.id === id);
      if (!old || (old.source !== "espn" && old.source !== "manual")) continue;
      await a.from("trade_news").delete().eq("trade_id", id);
      await a.from("league_trade_items").delete().eq("trade_id", id);
      await a.from("league_trades").delete().eq("id", id);
      app.splice(app.indexOf(old), 1);
      replaced++;
    }
    const pair = [...sides];
    const { data: trade, error } = await a.from("league_trades").insert({ league_id: leagueId, from_team_id: pair[0], to_team_id: pair[1], status: "executed", note: "Imported from the ESPN trade list", created_at: r.at, resolved_at: r.at, source: "manual", external_key: key, effective_week: r.week }).select("id").single();
    if (error || !trade) throw new Error(error?.message ?? "Could not save a trade.");
    const { error: e2 } = await a.from("league_trade_items").insert(r.moves.map((m) => ({ trade_id: trade.id, league_id: leagueId, player_id: m.player, from_team_id: m.from, to_team_id: m.to, asset_sport: "nfl" })));
    if (e2) { await a.from("league_trades").delete().eq("id", trade.id); throw new Error(e2.message); }
    app.push({ id: trade.id, source: "manual", week: r.week, at: r.at, key, moves: r.moves });
    added++;
    if (await gradeOnce(a, leagueId, trade.id, r.at, r.moves)) graded++;
  }
  await a.from("lab_cache").delete().like("key", `lore:%:${leagueId}`);
  return { added, skipped, replaced, graded };
}
