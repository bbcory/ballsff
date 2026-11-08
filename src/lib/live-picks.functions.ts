import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PickKind, PickSide, PickStatus } from "@/lib/live-picks";

/**
 * Live Picks: free calls on live games. Every write goes through here (the
 * table is read-only to clients). Separate from Predict and always on.
 */

export interface LivePickRow {
  id: string;
  sport: string;
  competition: string;
  gameId: string;
  kind: PickKind;
  side: PickSide;
  label: string;
  status: PickStatus;
  points: number;
  createdAt: string;
  settledAt: string | null;
}

const toRow = (r: Record<string, any>): LivePickRow => ({
  id: String(r["id"]),
  sport: String(r["sport"]),
  competition: String(r["competition"] ?? ""),
  gameId: String(r["external_game_id"]),
  kind: r["kind"] as PickKind,
  side: r["side"] as PickSide,
  label: String(r["label"] ?? ""),
  status: r["status"] as PickStatus,
  points: Number(r["points"] ?? 0),
  createdAt: String(r["created_at"]),
  settledAt: (r["settled_at"] as string | null) ?? null,
});

async function loadGame(db: any, sport: string, gameId: string, competition: string) {
  let q = db.from("sport_games").select("*").eq("sport", sport).eq("external_id", gameId);
  if (competition) q = q.eq("competition", competition);
  const { data } = await q.limit(1);
  const row = (data ?? [])[0];
  if (!row) return null;
  const { toGame } = await import("@/lib/sports-scores.server");
  return toGame(row);
}

/** Your calls on one game, which calls are open right now, and today's count. */
export const getGamePicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: z.string().max(20), gameId: z.string().max(40), competition: z.string().max(40).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    const lp = await import("@/lib/live-picks");
    const { easternDayKey } = await import("@/lib/sports-config");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const game = await loadGame(db, data.sport, data.gameId, data.competition);
    const [mine, today, recent] = await Promise.all([
      db.from("live_picks").select("*").eq("user_id", context.userId).eq("external_game_id", data.gameId).order("created_at", { ascending: false }).limit(30),
      db.from("live_picks").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("day", easternDayKey()),
      db.from("live_picks").select("status").eq("user_id", context.userId).neq("status", "open").order("settled_at", { ascending: false }).limit(60),
    ]);
    const ready = !mine.error;
    return {
      ready,
      window: game ? lp.pickWindow(game) : null,
      home: game ? { code: game.home.code, name: game.home.name ?? game.home.code } : null,
      away: game ? { code: game.away.code, name: game.away.name ?? game.away.code } : null,
      picks: ((mine.data ?? []) as Record<string, any>[]).map(toRow),
      used: Number(today.count ?? 0),
      limit: lp.DAILY_PICKS,
      streak: lp.currentStreak(((recent.data ?? []) as Array<{ status: PickStatus }>).map((r) => r.status)),
    };
  });

export const makeLivePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      sport: z.string().max(20),
      competition: z.string().max(40).default(""),
      gameId: z.string().max(40),
      kind: z.enum(["winner", "next_score", "rest_of_way"]),
      side: z.enum(["home", "away"]),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const lp = await import("@/lib/live-picks");
    const { easternDayKey } = await import("@/lib/sports-config");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    if (!lp.isPickSport(data.sport)) throw new Error("Live Picks isn't on for this sport.");
    const game = await loadGame(db, data.sport, data.gameId, data.competition);
    if (!game) throw new Error("Couldn't find this game.");
    const win = lp.pickWindow(game)[data.kind];
    if (!win.open) throw new Error(win.reason);

    const day = easternDayKey();
    const [{ count: today, error }, { count: perGame }] = await Promise.all([
      db.from("live_picks").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("day", day),
      data.kind === "next_score"
        ? db.from("live_picks").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("external_game_id", data.gameId).eq("kind", "next_score")
        : Promise.resolve({ count: 0 }),
    ]);
    if (error) throw new Error("Live Picks is getting set up. Try again soon.");
    if (Number(today ?? 0) >= lp.DAILY_PICKS) throw new Error(`That's your ${lp.DAILY_PICKS} calls for today.`);
    if (Number(perGame ?? 0) >= lp.NEXT_SCORE_PER_GAME) throw new Error(`That's ${lp.NEXT_SCORE_PER_GAME} "who scores next" calls for this game.`);

    const team = data.side === "home" ? game.home.code : game.away.code;
    const label = lp.pickLabel(data.kind, team);
    const { data: row, error: insErr } = await db
      .from("live_picks")
      .insert({
        user_id: context.userId,
        sport: data.sport,
        competition: game.competition ?? data.competition,
        external_game_id: data.gameId,
        kind: data.kind,
        side: data.side,
        base_home: Number(game.home.score ?? 0),
        base_away: Number(game.away.score ?? 0),
        period: game.period ?? 0,
        day,
        label,
      })
      .select("*")
      .single();
    if (insErr) {
      if (String(insErr.code) === "23505") throw new Error("You already have this call open.");
      throw new Error("Couldn't save that call.");
    }
    return { pick: toRow(row as Record<string, any>) };
  });

/** Your Live Picks record, streaks, points earned and recent calls. */
export const getPicksHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const lp = await import("@/lib/live-picks");
    const { easternDayKey } = await import("@/lib/sports-config");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("live_picks")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) return { ready: false as const };
    const rows = ((data ?? []) as Record<string, any>[]).map(toRow);
    const settled = rows.filter((r) => r.status !== "open").sort((a, b) => (b.settledAt ?? "").localeCompare(a.settledAt ?? ""));
    let best = 0;
    let run = 0;
    for (const r of [...settled].reverse()) {
      if (r.status === "won") { run++; best = Math.max(best, run); } else if (r.status === "lost") run = 0;
    }
    const won = rows.filter((r) => r.status === "won").length;
    const lost = rows.filter((r) => r.status === "lost").length;
    const byKind = (["winner", "next_score", "rest_of_way"] as const).map((k) => ({
      kind: k,
      label: lp.KIND_LABEL[k],
      won: rows.filter((r) => r.kind === k && r.status === "won").length,
      lost: rows.filter((r) => r.kind === k && r.status === "lost").length,
    }));
    const today = easternDayKey();
    return {
      ready: true as const,
      won,
      lost,
      voided: rows.filter((r) => r.status === "void").length,
      open: rows.filter((r) => r.status === "open"),
      streak: lp.currentStreak(settled.map((r) => r.status)),
      best,
      points: rows.reduce((t, r) => t + r.points, 0),
      usedToday: rows.filter((r) => r.createdAt && easternDayKey(new Date(r.createdAt)) === today).length,
      limit: lp.DAILY_PICKS,
      byKind,
      recent: settled.slice(0, 40),
    };
  });

export const gamePicksQuery = (sport: string, gameId: string, competition: string, live: boolean) =>
  queryOptions({
    queryKey: ["live-picks", "game", sport, gameId, competition],
    queryFn: () => getGamePicks({ data: { sport, gameId, competition } }),
    staleTime: 10_000,
    refetchInterval: live ? 20_000 : 60_000,
  });

export const picksHubQuery = queryOptions({
  queryKey: ["live-picks", "hub"],
  queryFn: () => getPicksHub(),
  staleTime: 20_000,
});
