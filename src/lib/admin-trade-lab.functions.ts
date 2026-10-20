import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string, supabase: { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

export const getTradeLab = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const lab = await import("./admin-trade-lab.server");
    const board = await lab.buildLabBoard();
    const { buildHqExtras } = await import("./fantasy-hq.server");
    const [history, extras] = await Promise.all([
      lab.tradeHistory(board).catch(() => []),
      buildHqExtras(board, context.userId),
    ]);
    return { board, history, extras, updatedAt: new Date().toISOString() };
  });

export const getRankGaps = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await import("./admin-trade-lab.server")).rankGapReport();
  });

export const tradeLabQuery = queryOptions({ queryKey: ["admin", "trade-lab"], queryFn: () => getTradeLab(), staleTime: 5 * 60_000 });
export const rankGapsQuery = queryOptions({ queryKey: ["admin", "rank-gaps"], queryFn: () => getRankGaps(), staleTime: 5 * 60_000 });

export const HQ_UPDATE_STEPS = [
  { id: "players", label: "Injuries & roster status" },
  { id: "stats", label: "Last week's stats & usage" },
  { id: "advanced", label: "Advanced stats (snaps, EPA, shares)" },
  { id: "projections", label: "Projections" },
  { id: "values", label: "Rankings, market values & matchups" },
] as const;
export type HqUpdateStep = (typeof HQ_UPDATE_STEPS)[number]["id"];

/** One refresh step per call so each stays inside a single request's time budget. */
export const runHqUpdateStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { step: HqUpdateStep }) => {
    if (!HQ_UPDATE_STEPS.some((s) => s.id === input?.step)) throw new Error("Unknown step");
    return input;
  })
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const { syncNflState } = await import("./sleeper.server");
    await syncNflState(0).catch(() => null);
    const { upcomingNflWeek } = await import("./weekly-rankings.server");
    const { season, week } = await upcomingNflWeek();
    const last = Math.max(1, week - 1);
    const t = Date.now();
    let detail = "";
    if (data.step === "players") {
      const r = await (await import("./sleeper.server")).syncNflPlayers(true);
      detail = `${r.synced} players`;
      await (await import("./news.server")).refreshNews().catch(() => null);
    } else if (data.step === "stats") {
      const s = await import("./sleeper.server");
      await s.syncWeekStats(season, last);
      const usage = await (await import("./usage.server")).buildUsageWeek(season, last).catch(() => 0);
      detail = `week ${last} · ${usage} usage rows`;
    } else if (data.step === "advanced") {
      const a = await (await import("./nfl-advanced.server")).importNflAdvanced(season).catch(() => null);
      const { buildUsageExtra } = await import("./lab-usage-extra.server");
      const players = await buildUsageExtra(season).catch(() => ({}));
      if (Object.keys(players).length >= 100) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("lab_usage_extra").upsert({ season, players: players as never, fetched_at: new Date().toISOString() });
      }
      detail = a ? `${a.saved} advanced rows` : "advanced stats unavailable";
    } else if (data.step === "projections") {
      const { learnFromWeeks } = await import("./projection-learning.server");
      await learnFromWeeks(season, last).catch(() => null);
      await (await import("./sleeper.server")).syncWeekProjections(season, week).catch(() => null);
      await (await import("./projection.server")).rebuildProjections(season, week);
      detail = `week ${week}`;
    } else {
      const { refreshMarketValues, clearPlayerValueCache } = await import("./player-value.server");
      clearPlayerValueCache();
      const { buildWeeklyRankings } = await import("./weekly-rankings.server");
      const lab = await import("./admin-trade-lab.server");
      const mg = await import("./matchup-grade.server");
      await refreshMarketValues().catch(() => null);
      await buildWeeklyRankings(season, week);
      const scoring = await mg.scoringFor(await lab.bigBallsLeagueId()).catch(() => undefined);
      await mg.forceGradeRebuild(season, scoring, week).catch(() => null);
      detail = `week ${week}`;
    }
    (await import("./player-value.server")).clearPlayerValueCache();
    return { step: data.step, detail, ms: Date.now() - t };
  });
