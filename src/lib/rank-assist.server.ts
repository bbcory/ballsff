/**
 * Ranking assistant for the site admin's master board.
 *
 * Blends three signals that all change week to week into one position rank
 * ("engine rank"):
 *   - Sleeper's projections for the next four weeks (refreshed daily by Sleeper)
 *   - our own engine's projection for the current week
 *   - actual fantasy points per game this season (PPR), weighted up as games pile up
 *
 * Each build snapshots the ranks for the week so the board can show movement.
 */

type Db = { from: (t: string) => any };

export interface AssistRow {
  player_id: string;
  full_name: string;
  position: string;
  nfl_team: string;
  headshot_url: string | null;
  injury_status: string;
  proj_ppr: number;
  /** Sleeper next-4-weeks position rank. */
  sleeperPosRank: number | null;
  sleeperNext4: number;
  projPosRank: number | null;
  ppg: number | null;
  games: number;
  ppgPosRank: number | null;
  engineScore: number;
  enginePosRank: number;
  /** Positive = moved up since last week's snapshot. */
  engineMove: number | null;
  sleeperMove: number | null;
}

const POS = ["QB", "RB", "WR", "TE", "K", "DEF"];
const DEPTH: Record<string, number> = { QB: 50, RB: 90, WR: 120, TE: 45, K: 34, DEF: 32 };
const LOOKAHEAD = 4;

function norm(p: string | null | undefined) {
  const x = (p ?? "").toUpperCase();
  if (x === "DST" || x === "D/ST" || x === "DEF") return "DEF";
  if (x === "PK") return "K";
  return x;
}

async function paged<T>(build: (f: number, t: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let f = 0; f < 60_000; f += 1000) {
    const { data } = await build(f, f + 999);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function buildRankAssist(conn: Db) {
  const state = await import("./lineup.server").then((m) => m.currentWeek()).catch(() => null);
  const season = Number(state?.season ?? new Date().getFullYear());
  const week = Math.max(1, Number(state?.week ?? 1));

  // Sleeper's weekly projections for the next few weeks, summed.
  const market = await paged<{ player_id: string; week: number; proj_ppr: number | null }>((f, t) =>
    conn
      .from("player_projections")
      .select("player_id, week, proj_ppr")
      .eq("season", season)
      .gte("week", week)
      .lt("week", week + LOOKAHEAD)
      .range(f, t),
  );
  // Average per game played (bye weeks and not-yet-published weeks don't count
  // against a player), scaled back to a four-week total for display.
  const sums = new Map<string, { pts: number; n: number }>();
  const thisWeek = new Map<string, number>();
  for (const m of market) {
    const v = Number(m.proj_ppr ?? 0);
    if (!(v > 0)) continue;
    const s = sums.get(m.player_id) ?? { pts: 0, n: 0 };
    s.pts += v; s.n += 1;
    sums.set(m.player_id, s);
    if (m.week === week) thisWeek.set(m.player_id, v);
  }
  const next4 = new Map<string, number>();
  for (const [id, s] of sums) next4.set(id, (s.pts / s.n) * LOOKAHEAD);

  // Player pool: everyone Sleeper projects, best first per position.
  const ids = [...next4.keys()];
  const meta: any[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await conn
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, headshot_url, injury_status, proj_ppr, is_active, is_fantasy")
      .in("id", ids.slice(i, i + 300));
    meta.push(...(data ?? []));
  }
  const players: any[] = [];
  for (const pos of POS) {
    const group = meta
      .filter((p) => p.is_fantasy !== false && p.is_active !== false && norm(p.position) === pos)
      .sort((a, b) => (next4.get(b.id) ?? 0) - (next4.get(a.id) ?? 0))
      .slice(0, DEPTH[pos]! * 2);
    players.push(...group);
  }
  const poolIds = players.map((p) => p.id);

  const [stats, ours, prevSnap] = await Promise.all([
    paged<any>((f, t) => conn.from("player_stats").select("player_id, week, pts_ppr").eq("season", season).lte("week", week).neq("source", "live").in("player_id", poolIds).range(f, t)),
    paged<any>((f, t) => conn.from("player_projections_app").select("player_id, points_ppr").eq("season", season).eq("week", week).in("player_id", poolIds).range(f, t)),
    paged<any>((f, t) => conn.from("player_rank_snapshots").select("player_id, source_rank, engine_rank").eq("season", season).eq("week", week - 1).range(f, t)),
  ]);
  const prod = new Map<string, { pts: number; g: number }>();
  for (const s of stats) {
    if (s.pts_ppr == null) continue;
    const cur = prod.get(s.player_id) ?? { pts: 0, g: 0 };
    cur.pts += Number(s.pts_ppr);
    cur.g += 1;
    prod.set(s.player_id, cur);
  }
  const ourBy = new Map<string, number>(ours.map((r: any) => [r.player_id, Number(r.points_ppr ?? 0)]));
  const prevBy = new Map<string, { source_rank: number | null; engine_rank: number | null }>(prevSnap.map((r: any) => [r.player_id, r]));

  const rows: AssistRow[] = players.map((p) => {
    const pr = prod.get(p.id);
    return {
      player_id: p.id,
      full_name: p.full_name,
      position: norm(p.position),
      nfl_team: (p.nfl_team ?? "").toUpperCase(),
      headshot_url: p.headshot_url,
      injury_status: p.injury_status ?? "",
      proj_ppr: Math.round((next4.get(p.id) ?? 0) * 10) / 10,
      sleeperPosRank: null,
      sleeperNext4: Math.round((next4.get(p.id) ?? 0) * 10) / 10,
      projPosRank: null,
      ppg: pr && pr.g > 0 ? Math.round((pr.pts / pr.g) * 10) / 10 : null,
      games: pr?.g ?? 0,
      ppgPosRank: null,
      engineScore: 0,
      enginePosRank: 0,
      engineMove: null,
      sleeperMove: null,
    };
  });

  // Production earns weight through the season, up to 40% by mid-season.
  const wProd = Math.min(0.4, 0.05 + (week - 1) * 0.04);
  const wSleeper = 0.4;
  const wProj = 1 - wProd - wSleeper;
  const minGames = Math.min(3, Math.max(1, Math.floor((week - 1) / 2)));

  for (const pos of POS) {
    const group = rows.filter((r) => r.position === pos);
    [...group].filter((r) => r.sleeperNext4 > 0).sort((a, b) => b.sleeperNext4 - a.sleeperNext4).forEach((r, i) => (r.sleeperPosRank = i + 1));
    const ourScore = (r: AssistRow) => ourBy.get(r.player_id) ?? thisWeek.get(r.player_id) ?? 0;
    [...group].filter((r) => ourScore(r) > 0).sort((a, b) => ourScore(b) - ourScore(a)).forEach((r, i) => (r.projPosRank = i + 1));
    [...group]
      .filter((r) => r.ppg != null && r.games >= minGames)
      .sort((a, b) => b.ppg! - a.ppg!)
      .forEach((r, i) => (r.ppgPosRank = i + 1));
    const fallback = group.length + 10;
    for (const r of group) {
      let score = 0, w = 0;
      if (r.sleeperPosRank) { score += wSleeper * r.sleeperPosRank; w += wSleeper; }
      if (r.projPosRank) { score += wProj * r.projPosRank; w += wProj; }
      if (r.ppgPosRank) { score += wProd * r.ppgPosRank; w += wProd; }
      let s = w > 0 ? score / w : fallback;
      const inj = r.injury_status.toLowerCase();
      if (/^(out|ir|injured reserve|pup|sus)/.test(inj)) s += 12;
      else if (/doubt/.test(inj)) s += 4;
      r.engineScore = Math.round(s * 10) / 10;
    }
    group.sort((a, b) => a.engineScore - b.engineScore).forEach((r, i) => (r.enginePosRank = i + 1));
  }

  for (const r of rows) {
    const prev = prevBy.get(r.player_id);
    if (prev?.engine_rank) r.engineMove = prev.engine_rank - r.enginePosRank;
    if (prev?.source_rank && r.sleeperPosRank) r.sleeperMove = prev.source_rank - r.sleeperPosRank;
  }

  const kept = rows.filter((r) => r.enginePosRank <= DEPTH[r.position]!);
  await saveSnapshot(season, week, kept).catch(() => undefined);

  const { anchorsFromAdp } = await import("./overall-board");
  const { data: adpRows } = await conn.from("nfl_players").select("position, adp_ppr").eq("is_active", true).eq("is_fantasy", true).lt("adp_ppr", 999).order("adp_ppr").limit(400);
  const anchors = anchorsFromAdp(((adpRows ?? []) as { position: string; adp_ppr: number | null }[]).map((r) => ({ position: norm(r.position), adp: r.adp_ppr })));

  return {
    season,
    week,
    anchors,
    sourceLabel: "Sleeper",
    sourceOk: next4.size > 0,
    updatedAt: new Date().toISOString(),
    rows: kept,
  };
}

async function saveSnapshot(season: number, week: number, rows: AssistRow[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const payload = rows.map((r) => ({
    season,
    week,
    player_id: r.player_id,
    position: r.position,
    source_rank: r.sleeperPosRank,
    engine_rank: r.enginePosRank,
  }));
  for (let i = 0; i < payload.length; i += 500) {
    await supabaseAdmin.from("player_rank_snapshots").upsert(payload.slice(i, i + 500), { onConflict: "season,week,player_id" });
  }
}

/** Tuesday job: refresh this week's snapshot with an admin connection. */
export async function snapshotRankAssist() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const out = await buildRankAssist(supabaseAdmin as never);
  return { season: out.season, week: out.week, players: out.rows.length };
}
