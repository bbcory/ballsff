/**
 * Rookie draft order inputs from a league's real season (I/O for rookie-order.ts).
 * Builds every rule's order at once so the offseason can save them before the
 * season's scores are cleared, and the in-season preview can show the same thing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { rookieOrder, seasonTotals, toiletBowlFinish, type PlayoffGame } from "./rookie-order";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

export interface RookieBases {
  /** Worst record first, playoff teams by finish (reverse / lottery / manual). */
  standingsBasis: string[];
  maxPfBasis: string[];
  pointsBasis: string[];
  toiletBasis: string[];
  playoffIds: string[];
  fromWeek: number;
}

/** The week a league's startup draft finished in, this season (1 when it was before the season). */
async function startupWeek(leagueId: string, season: number) {
  const db = await admin();
  const { data } = await db.from("drafts").select("kind, status, completed_at").eq("league_id", leagueId).maybeSingle();
  const d = data as { kind: string | null; status: string; completed_at: string | null } | null;
  if (!d || d.kind === "rookie" || d.status !== "complete" || !d.completed_at) return 1;
  const { weekForDate } = await import("./season-week");
  const w = weekForDate(season, new Date(d.completed_at));
  return Math.max(1, Number.isFinite(w) ? w : 1);
}

export async function computeRookieBases(leagueId: string, opts?: { championId?: string | null; runnerUpId?: string | null }): Promise<RookieBases> {
  const db = await admin();
  const [{ buildSuperlativesInput }, { getStandings }, playoffs] = await Promise.all([
    import("./superlatives.server"),
    import("./lineup.server"),
    import("./playoffs.server"),
  ]);
  const [built, { standings }, cfg, po] = await Promise.all([
    buildSuperlativesInput(leagueId),
    getStandings(leagueId),
    playoffs.playoffConfig(leagueId),
    playoffs.getPlayoffs(leagueId).catch(() => null),
  ]);
  const { input, season, regular } = built;
  const ids = (standings as { id: string }[]).map((t) => t.id);
  const champSeeds = (po?.seeds ?? []).filter((s) => s.bracket === "championship").sort((a, b) => a.seed - b.seed).map((s) => s.teamId);
  const playoffIds = champSeeds.length ? champSeeds : ids.slice(0, cfg.teams);

  let championId = opts?.championId ?? null, runnerUpId = opts?.runnerUpId ?? null;
  if (!championId) {
    const { data: fin } = await db.from("league_seasons").select("champion_team_id, runner_up_team_id").eq("league_id", leagueId).eq("season", season).maybeSingle();
    const f = fin as { champion_team_id: string | null; runner_up_team_id: string | null } | null;
    championId = f?.champion_team_id ?? null;
    runnerUpId = f?.runner_up_team_id ?? null;
  }

  const fromWeek = await startupWeek(leagueId, season);
  const regularWeeks = input.weeks.filter((w) => w <= regular && !cfg.weeks.includes(w));
  const totals = seasonTotals({
    teams: ids,
    weeks: regularWeeks,
    fromWeek,
    slots: input.slots,
    actual: (t, w) => input.score(t, w)?.actual ?? null,
    lineup: (t, w) => input.lineup(t, w),
    facts: (id) => input.facts.get(id),
  });

  const games: PlayoffGame[] = (po?.games ?? []).map((g) => ({ week: g.week, home: { id: g.home.id, points: g.home.points }, away: { id: g.away.id, points: g.away.points }, final: g.final }));
  const consScore = new Map((po?.consolationScores ?? []).map((r) => [`${r.teamId}:${r.week}`, r.points]));
  const missedBestFirst = ids.filter((id) => !playoffIds.includes(id));
  const toiletFinish = toiletBowlFinish({
    fieldBestFirst: missedBestFirst,
    weeks: cfg.weeks,
    score: (t, w) => consScore.get(`${t}:${w}`) ?? input.score(t, w)?.actual ?? null,
  });

  const base = { standings: ids, playoffIds, games, championId, runnerUpId, totals, toiletFinish };
  return {
    standingsBasis: rookieOrder("reverse", base),
    maxPfBasis: rookieOrder("max_pf", base),
    pointsBasis: rookieOrder("points", base),
    toiletBasis: rookieOrder("toilet_bowl", base),
    playoffIds,
    fromWeek,
  };
}
