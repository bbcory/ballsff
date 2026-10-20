import type { LabDaily, LabDailyPlayer, LabDailySport } from "./lab-daily";

const cache = new Map<LabDailySport, { at: number; data: LabDaily }>();
const TTL = 15 * 60_000;
const r1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

function usageOf(g: { pts: number; use: number | null }[]) {
  const u = g.filter((x) => x.use !== null && x.use > 0);
  if (u.length < 3) return { use: null, rate: null };
  const last = u.slice(0, 5), before = u.slice(5);
  const totUse = u.reduce((s, x) => s + x.use!, 0);
  return {
    use: { now: avg(last.map((x) => x.use!))!, before: before.length >= 2 ? avg(before.map((x) => x.use!)) : null, series: u.slice(0, 8).reverse().map((x) => r1(x.use!)) },
    rate: totUse > 0 ? Math.round((u.reduce((s, x) => s + x.pts, 0) / totUse) * 100) / 100 : null,
  };
}

/** Lab board for basketball, baseball and hockey, built on the same player pool the leagues use. Missing values stay null. */
export async function getLabDaily(sport: LabDailySport): Promise<LabDaily> {
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { loadPool } = await import("./hoops.server");
  const { FANTASY_SPORTS, fantasyPoints } = await import("./fantasy-sports");
  const { readMarketRoster } = await import("./market-roster.server");
  const { nextGames } = await import("./status-extras.server");
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const def = FANTASY_SPORTS[sport];
  const weights = def.defaultPoints;

  const [pool, market, games] = await Promise.all([
    loadPool(db, weights, sport),
    readMarketRoster(sport).catch(() => null),
    nextGames(sport).catch(() => ({} as Awaited<ReturnType<typeof nextGames>>)),
  ]);
  const top = pool.slice(0, 450);
  const ids = top.map((p) => p.id);

  const teamIds = new Map<string, string>();
  const since = shiftDate(easternDayKey(), -45);
  const logs = new Map<string, { d: string; pts: number; use: number | null }[]>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const [tp, lg] = await Promise.all([
      db.from("fantasy_players").select("id, team_id").eq("sport", sport).in("id", chunk),
      db.from("fantasy_player_games").select("player_id, game_date, stats").eq("sport", sport).in("player_id", chunk).gte("game_date", since).limit(10000),
    ]);
    for (const t of tp.data ?? []) if (t.team_id) teamIds.set(String(t.id), String(t.team_id));
    for (const g of lg.data ?? []) {
      const list = logs.get(String(g.player_id)) ?? [];
      const st = (g.stats ?? {}) as Record<string, number>;
      const use = sport === "mlb" ? (typeof st["ip"] === "number" ? st["ip"] : typeof st["ab"] === "number" ? st["ab"] + (st["bb"] ?? 0) : null) : typeof st["min"] === "number" ? st["min"] : null;
      list.push({ d: String(g.game_date), pts: fantasyPoints(st, weights), use });
      logs.set(String(g.player_id), list);
    }
  }

  const statKeys = def.categories.filter((c) => !c.ratio).map((c) => c.key);
  const mk = market?.players ?? {};
  const players: LabDailyPlayer[] = top.map((p) => {
    const g = (logs.get(p.id) ?? []).sort((a, b) => b.d.localeCompare(a.d));
    const ng = (games as Record<string, { date: string; opp: string; home: boolean }>)[teamIds.get(p.id) ?? ""];
    const stats: Record<string, number> = {};
    for (const k of statKeys) if (typeof p.avg[k] === "number") stats[k] = Math.round(p.avg[k]! * 100) / 100;
    return {
      id: p.id,
      name: p.name,
      team: p.team ?? "",
      pos: p.positions,
      headshot: p.headshot,
      injury: p.injury ?? "",
      proj: p.proj,
      value: r1(p.value),
      rank: p.rank,
      gp: p.gp,
      season: r1(fantasyPoints(p.avg, weights)),
      last5: g.length >= 3 ? avg(g.slice(0, 5).map((x) => x.pts)) : null,
      last10: g.length >= 6 ? avg(g.slice(0, 10).map((x) => x.pts)) : null,
      recent: g.length,
      rostered: typeof mk[p.id]?.rostered === "number" ? r1(mk[p.id]!.rostered) : null,
      change: typeof mk[p.id]?.change === "number" ? r1(mk[p.id]!.change as number) : null,
      next: ng ? { date: ng.date, opp: ng.opp, home: ng.home } : null,
      stats,
      ...usageOf(g),
    };
  });
  const data: LabDaily = {
    sport,
    updatedAt: new Date().toISOString(),
    positions: def.positions,
    statLabels: Object.fromEntries(statKeys.map((k) => [k, def.statLabels[k] ?? k.toUpperCase()])),
    marketSource: market?.updatedAt ? "ESPN" : null,
    players,
  };
  cache.set(sport, { at: Date.now(), data });
  return data;
}
