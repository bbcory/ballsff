import { createServerFn } from "@tanstack/react-start";

import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { easternDayKey, isSportKey, type SportKey } from "@/lib/sports-config";

/** BB Score reads (public: grades are meant to be seen everywhere) and the owner-only v2 upgrade. */

function sportOf(input: { sport?: string } | undefined) {
  return (isSportKey(input?.sport) ? input!.sport : "nfl") as SportKey;
}

export const getGameGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { harvestGame, listGameGrades } = await import("@/lib/bb-score.server");
    try {
      await harvestGame(data.sport, data.gameId);
    } catch {
      // Fall back to whatever we already stored.
    }
    return { grades: await listGameGrades(data.sport, data.gameId) };
  });

export const getTopGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(input?.date)) ? String(input!.date) : easternDayKey(),
  }))
  .handler(async ({ data }) => {
    const { listTopGrades } = await import("@/lib/bb-score.server");
    return { grades: await listTopGrades(data.sport, data.date, 10) };
  });

export const getDailyGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(input?.date)) ? String(input!.date) : easternDayKey(),
  }))
  .handler(async ({ data }) => {
    const { listDailyGrades } = await import("@/lib/bb-score.server");
    const { rows, positions } = await listDailyGrades(data.sport, data.date);
    return { rows, positions, date: data.date, sport: data.sport };
  });

export const getAthleteGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { athleteId: string }) => ({
    athleteId: String(input.athleteId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { listAthleteGrades } = await import("@/lib/bb-score.server");
    return listAthleteGrades(data.athleteId, 10);
  });

/** Calibrated curves (public): lets on-device BB Scores (player game logs) match stored ones. */
export const getBBCurves = createServerFn({ method: "GET" }).handler(async () => {
  const { loadCalibration } = await import("@/lib/bb-score.server");
  const cal = await loadCalibration().catch(() => null);
  return { curves: cal?.curves ?? {} };
});

/* ----------------------------------------------- owner only: v2 upgrade */

async function requireOwner(context: { supabase: unknown; userId: string }) {
  const { data } = await (context.supabase as { rpc: (n: string, a: unknown) => Promise<{ data: unknown }> }).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

export const getBBUpgrade = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireOwner(context);
    const { upgradeStatus } = await import("@/lib/bb-upgrade.server");
    return upgradeStatus();
  });

export const controlBBUpgrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { action: string }) => z.object({ action: z.enum(["start", "restart", "pause", "resume", "step"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireOwner(context);
    const up = await import("@/lib/bb-upgrade.server");
    try {
      if (data.action === "start") await up.startUpgrade(false);
      else if (data.action === "restart") await up.startUpgrade(true);
      else if (data.action === "pause") await up.pauseUpgrade(true);
      else if (data.action === "resume") await up.pauseUpgrade(false);
      else await up.runUpgradeBatch(20_000);
    } catch (e) {
      throw new Error(String((e as Error)?.message) === "BB_V2_NOT_READY" ? 'Ask Lovable to "apply pending database migrations" first.' : String((e as Error)?.message ?? "Failed"));
    }
    return up.upgradeStatus();
  });
