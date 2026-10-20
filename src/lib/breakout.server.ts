import type { BreakoutMode, BreakoutPick } from "./breakout-model";

export interface BreakoutCall {
  sport: string; season: number; week: number; mode: string; player_id: string; name: string; pos: string; team: string | null;
  tier: string; score: number; confidence: number; now_rank: number; ceiling_rank: number; rate_at_call: number; ceiling_rate: number; created_at: string;
}

/** Year + ISO-ish week number used to bucket daily-sport calls. */
export function dailyWeek(d = new Date()) {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return { season: d.getUTCFullYear(), week: Math.floor((d.getTime() - start) / (7 * 86_400_000)) + 1 };
}

function rows<P extends { name: string; team: string }>(sport: string, season: number, week: number, mode: BreakoutMode, picks: BreakoutPick<P>[]) {
  return picks.map((p) => ({
    sport, season, week, mode, player_id: p.id, name: p.player.name, pos: p.pos, team: p.player.team || null,
    tier: p.tier, score: p.score, confidence: p.confidence, now_rank: p.nowRank, ceiling_rank: p.ceilingRank, rate_at_call: p.nowRate, ceiling_rate: p.ceilingRate,
  }));
}

/** Snapshot this week's board for every sport so later weeks can grade the calls. */
export async function recordBreakoutCalls() {
  const { admin, buildPool } = await import("./lab.server");
  const { buildIntel } = await import("./lab-intel.server");
  const { getLabDaily } = await import("./lab-daily.server");
  const M = await import("./breakout-model");
  const { usageLabel } = await import("./lab-daily");
  const db = await admin();
  const out: Record<string, number | string> = {};
  const save = async (list: ReturnType<typeof rows>, key: string) => {
    if (!list.length) { out[key] = 0; return; }
    // Replace this week's calls so dropped picks don't linger.
    const f = list[0]!;
    await db.from("breakout_calls").delete().eq("sport", f.sport).eq("season", f.season).eq("week", f.week).eq("mode", f.mode);
    const { error } = await db.from("breakout_calls").upsert(list, { onConflict: "sport,season,week,mode,player_id" });
    out[key] = error ? error.message : list.length;
  };
  try {
    const [pool, intel] = await Promise.all([buildPool(null), buildIntel(null)]);
    for (const mode of ["next", "ros"] as const) {
      const b = M.pickBoard(M.footballBreakouts(pool.players, intel, mode));
      await save(rows("nfl", pool.season, pool.week, mode, [...b.safe, ...b.bold, ...b.long]), `nfl-${mode}`);
    }
  } catch (e) { out["nfl"] = String(e); }
  const { season, week } = dailyWeek();
  for (const sport of ["nba", "nhl", "mlb"] as const) {
    try {
      const d = await getLabDaily(sport);
      for (const mode of ["next", "ros"] as const) {
        const b = M.pickBoard(M.dailyBreakouts(d.players, mode, (p) => usageLabel(sport, p)));
        const list = [...b.safe, ...b.bold, ...b.long].map((p) => ({ ...p, player: { ...p.player, pos: undefined } })) as unknown as BreakoutPick<{ name: string; team: string }>[];
        await save(rows(sport, season, week, mode, list), `${sport}-${mode}`);
      }
    } catch (e) { out[sport] = String(e); }
  }
  return out;
}

/** The most recent earlier snapshot (before the current week) for grading. */
export async function readBreakoutCalls(sport: string, mode: string): Promise<BreakoutCall[]> {
  const { admin } = await import("./lab.server");
  const db = await admin();
  const { data } = await db.from("breakout_calls").select("*").eq("sport", sport).eq("mode", mode).order("season", { ascending: false }).order("week", { ascending: false }).limit(400);
  const list = (data ?? []) as unknown as BreakoutCall[];
  if (!list.length) return [];
  // Prefer a snapshot at least 5 days old so there are games to grade.
  const cutoff = Date.now() - 5 * 86_400_000;
  const older = list.find((c) => Date.parse(c.created_at) < cutoff);
  const pick = older ?? list[list.length - 1]!;
  return list.filter((c) => c.season === pick.season && c.week === pick.week).map((c) => ({ ...c, rate_at_call: Number(c.rate_at_call), ceiling_rate: Number(c.ceiling_rate) }));
}
