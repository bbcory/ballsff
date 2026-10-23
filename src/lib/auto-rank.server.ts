/**
 * Auto-follow for the site admin's master ranking boards.
 *
 * Off by default per sport. When on, the weekly job rewrites that sport's board:
 *   - Football: the rank assistant's blended position order (Sleeper next-4-weeks
 *     market + our engine + season production), put on one overall scale using
 *     Sleeper's projected points.
 *   - Basketball / hockey / baseball: the engine's season value order.
 */
export const AUTO_RANK_KEY = "auto_rank_boards";
export const AUTO_SPORTS = ["nfl", "nba", "nhl", "mlb"] as const;
export type AutoSport = (typeof AUTO_SPORTS)[number];
export interface AutoRankSettings {
  enabled: Partial<Record<AutoSport, boolean>>;
  ran: Partial<Record<AutoSport, { at: string; count: number }>>;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function readAutoRank(): Promise<AutoRankSettings> {
  const conn = await admin();
  const { data } = await conn.from("site_settings").select("value").eq("key", AUTO_RANK_KEY).maybeSingle();
  const v = (data?.value ?? {}) as Partial<AutoRankSettings>;
  return { enabled: v.enabled ?? {}, ran: v.ran ?? {} };
}

export async function writeAutoRank(next: AutoRankSettings) {
  const conn = await admin();
  const { error } = await conn
    .from("site_settings")
    .upsert({ key: AUTO_RANK_KEY, value: next, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

async function autoNfl(): Promise<number> {
  const conn = await admin();
  const { buildRankAssist } = await import("./rank-assist.server");
  const out = await buildRankAssist(conn);
  if (!out.rows.length) return 0;

  // Positional order from the blend; overall scale from market points so a QB12 and a WR12 compare fairly.
  const byPos = new Map<string, typeof out.rows>();
  for (const r of out.rows) byPos.set(r.position, [...(byPos.get(r.position) ?? []), r]);
  const scored: { id: string; position: string; posRank: number; score: number; name: string; team: string }[] = [];
  for (const [pos, list] of byPos) {
    const scale = list.map((r) => (r.sleeperNext4 > 0 ? r.sleeperNext4 : r.proj_ppr * 4)).sort((a, b) => b - a);
    const ordered = [...list].sort((a, b) => a.enginePosRank - b.enginePosRank);
    ordered.forEach((r, i) => scored.push({ id: r.player_id, position: pos, posRank: i + 1, score: scale[i] ?? 0, name: r.full_name, team: r.nfl_team }));
  }
  const { overallValueOrder, anchorsFromAdp } = await import("./overall-board");
  const { data: adpRows } = await conn.from("nfl_players").select("position, adp_ppr").eq("is_active", true).eq("is_fantasy", true).lt("adp_ppr", 999).order("adp_ppr").limit(400);
  const anchors = anchorsFromAdp(((adpRows ?? []) as { position: string; adp_ppr: number | null }[]).map((r) => ({ position: r.position === "DST" ? "DEF" : r.position, adp: r.adp_ppr })));
  const top = overallValueOrder(scored.map((s) => ({ ...s, points: s.score })), anchors).slice(0, 300);
  const { backupCurrentBoard } = await import("./rank-backups.server");
  await backupCurrentBoard("Before weekly auto-follow");

  const { data: existing } = await conn.from("ranking_board_entries").select("player_id, overall_rank");
  const prev = new Map(((existing ?? []) as { player_id: string; overall_rank: number }[]).map((r) => [r.player_id, r.overall_rank]));
  const counters = new Map<string, number>();
  const now = new Date().toISOString();
  const rows = top.map((p, i) => {
    const pr = (counters.get(p.position) ?? 0) + 1;
    counters.set(p.position, pr);
    return { player_id: p.id, overall_rank: i + 1, position: p.position, position_rank: pr, note: "", prev_overall_rank: prev.get(p.id) ?? null, updated_at: now };
  });
  await conn.from("ranking_board_entries").delete().gte("overall_rank", 0);
  const { error } = await conn.from("ranking_board_entries").insert(rows);
  if (error) throw new Error(error.message);
  const stamp = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
  await conn.from("player_ranking_snapshots").insert({
    label: `Auto board — ${stamp}`,
    source: "commissioner",
    player_count: rows.length,
    players: rows.map((r, i) => ({ rank: r.overall_rank, name: top[i]!.name, position: r.position, nfl_team: (top[i]!.team ?? "").toUpperCase(), tier: "", source: "auto" })),
  }).then(() => null, () => null);
  return rows.length;
}

async function autoDaily(sport: "nba" | "nhl" | "mlb"): Promise<number> {
  const conn = await admin();
  const { loadPool } = await import("./hoops.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const pool = await loadPool(conn, FANTASY_SPORTS[sport].defaultPoints as Record<string, number>, sport);
  const top = [...pool].sort((a, b) => a.rank - b.rank).slice(0, 300);
  if (!top.length) return 0;
  const now = new Date().toISOString();
  if (sport === "nba") await conn.from("nba_rank_board").delete().neq("player_id", "");
  else await conn.from("daily_rank_board").delete().eq("sport", sport);
  const rows = top.map((p, i) => ({ player_id: p.id, rank: i + 1, updated_at: now, ...(sport === "nba" ? {} : { sport }) }));
  const { error } = await conn.from(sport === "nba" ? "nba_rank_board" : "daily_rank_board").insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

export async function runAutoRank(sport: AutoSport) {
  return sport === "nfl" ? autoNfl() : autoDaily(sport);
}

/** Weekly job: refresh every sport that has auto-follow on. */
export async function runEnabledAutoRanks() {
  const s = await readAutoRank();
  const out: Record<string, number | string> = {};
  for (const sport of AUTO_SPORTS) {
    if (!s.enabled[sport]) continue;
    try {
      const count = await runAutoRank(sport);
      out[sport] = count;
      s.ran[sport] = { at: new Date().toISOString(), count };
    } catch (err) {
      out[sport] = `error: ${String(err)}`;
    }
  }
  await writeAutoRank(s);
  return out;
}
