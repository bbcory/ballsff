import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Spin Draft solo boards: a finished draft is replayed and scored on the server
 * (seed + picks, never a number from the phone) and saved to games_spin_scores.
 * Boards show the best teams drafted this week and all time, one row per person.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface SpinBoardRow {
  rank: number;
  userId: string;
  name: string;
  total: number;
  grade: string;
  picks: Array<{ slot: string; name: string; season: number; abbr: string; pts: number }>;
  me: boolean;
}

const actionZ = z.union([
  z.object({ by: z.literal(0), t: z.literal("pick"), row: z.number().int().min(0), slot: z.string().max(6).optional() }),
  z.object({ by: z.literal(0), t: z.literal("respin") }),
]);

export const submitSpinScore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ seed: z.number().int().min(0).max(4294967295), actions: z.array(actionZ).max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`games-spin:${context.userId}`, 3600, 60))) throw new Error("Slow down a little.");
    const index = await gs.serverPack("nfl");
    const spin = await import("./games/spin");
    const { player, row } = await import("./games/pack");
    let r;
    try {
      const s = spin.replaySpin(index, data.seed, 1, data.actions as any);
      if (!s.done) throw new Error("The draft isn't finished.");
      r = spin.spinResult(index, data.seed, 1, data.actions as any);
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : "That draft doesn't check out.");
    }
    const total = r.totals[0]!;
    const best = spin.bestPossible(r.picks[0]!).total;
    const { grade } = spin.spinGrade(total, best);
    const picks = r.picks[0]!.map((p) => {
      const l = spin.spinLabel(index, p.ts);
      return { slot: p.slot, name: player(index, row(index, p.row).p).n, season: l.season, abbr: l.abbr, pts: p.pts };
    });
    await db.from("games_spin_scores").upsert({ user_id: context.userId, seed: data.seed, total, best, grade, picks }, { onConflict: "user_id,seed", ignoreDuplicates: true });
    const weekAgo = new Date(Date.now() - 7 * 86400_000).toISOString();
    const { count } = await db.from("games_spin_scores").select("id", { count: "exact", head: true }).gte("created_at", weekAgo).gt("total", total);
    return { total, best, grade, weekRank: Number(count ?? 0) + 1 };
  });

export const spinBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ period: z.enum(["week", "all"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    let q = db.from("games_spin_scores").select("user_id, total, grade, picks, created_at").order("total", { ascending: false }).limit(200);
    if (data.period === "week") q = q.gte("created_at", new Date(Date.now() - 7 * 86400_000).toISOString());
    const { data: rows } = await q;
    const seen = new Set<string>();
    const top: any[] = [];
    for (const r of (rows ?? []) as any[]) {
      if (seen.has(r.user_id)) continue;
      seen.add(r.user_id);
      top.push(r);
      if (top.length >= 20) break;
    }
    const nm = await gs.namesFor(db, top.map((r) => String(r.user_id)));
    return top.map((r, i): SpinBoardRow => ({ rank: i + 1, userId: String(r.user_id), name: nm.get(String(r.user_id))?.name ?? "Player", total: Number(r.total), grade: String(r.grade), picks: r.picks ?? [], me: r.user_id === context.userId }));
  });

export const spinBoardQuery = (period: "week" | "all") => queryOptions({ queryKey: ["games", "spin-board", period], queryFn: () => spinBoard({ data: { period } }), staleTime: 60_000 });
