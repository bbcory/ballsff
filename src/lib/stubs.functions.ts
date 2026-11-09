import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Stub } from "@/lib/stubs";

const COLS = "*";

const leaderSchema = z.object({
  team: z.string().max(80), label: z.string().max(80), player: z.string().max(120), stat: z.string().max(120), headshot: z.string().max(500),
});

const stubInput = z.object({
  sport: z.string().min(1).max(20),
  competition: z.string().max(40).default(""),
  game_id: z.string().max(60).nullable().default(null),
  home_team: z.string().trim().min(1).max(80),
  away_team: z.string().trim().min(1).max(80),
  home_code: z.string().max(12).default(""),
  away_code: z.string().max(12).default(""),
  home_logo: z.string().max(500).default(""),
  away_logo: z.string().max(500).default(""),
  home_color: z.string().max(12).default(""),
  away_color: z.string().max(12).default(""),
  home_score: z.number().int().min(0).max(999).nullable().default(null),
  away_score: z.number().int().min(0).max(999).nullable().default(null),
  status: z.enum(["pre", "in", "post"]).default("post"),
  side: z.enum(["home", "away", "neutral"]),
  game_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  venue: z.string().trim().max(160).default(""),
  seat: z.string().trim().max(80).nullable().default(null),
  note: z.string().trim().max(280).nullable().default(null),
  leaders: z.array(leaderSchema).max(8).default([]),
  stage: z.string().trim().max(60).default(""),
});

/** Refresh linked games that weren't final yet from the scores feed. */
async function refreshOpen(supabase: any, rows: Stub[]) {
  const open = rows.filter((r) => r.game_id && r.status !== "post").slice(0, 12);
  if (!open.length) return rows;
  const { getSportGameRow, lookupDayGames } = await import("@/lib/sports-scores.server");
  const { isSportKey } = await import("@/lib/sports-config");
  const out = new Map(rows.map((r) => [r.id, r]));
  const { isEventSport } = await import("@/lib/sports-config");
  await Promise.all(open.map(async (r) => {
    if (!isSportKey(r.sport)) return;
    if (isEventSport(r.sport)) {
      // Events have no score; the stub picks up the final state and the podium.
      const { getEventDetail, eventPodium } = await import("@/lib/event-sports.server");
      const d = await getEventDetail(r.sport as "nascar" | "f1" | "golf" | "tennis", r.competition, r.game_id!).catch(() => null);
      if (!d || d.state === r.status) return;
      const patch = { status: d.state, ...(d.state === "post" ? { leaders: eventPodium(d) } : {}) };
      await supabase.from("attendance").update(patch).eq("id", r.id);
      out.set(r.id, { ...r, ...patch } as Stub);
      return;
    }
    let g: { status: "pre" | "in" | "post"; home: { score: number }; away: { score: number }; leaders: unknown[] } | null =
      await getSportGameRow(r.sport, r.game_id!, r.competition).catch(() => null);
    if (!g) g = (await lookupDayGames(r.sport, r.game_date, r.competition)).find((d) => d.externalId === r.game_id) ?? null;
    if (!g) return;
    const patch = {
      status: g.status,
      home_score: g.status === "pre" ? null : g.home.score,
      away_score: g.status === "pre" ? null : g.away.score,
      ...(g.leaders.length ? { leaders: g.leaders } : {}),
    };
    if (patch.status === r.status && patch.home_score === r.home_score && patch.away_score === r.away_score) return;
    await supabase.from("attendance").update(patch).eq("id", r.id);
    out.set(r.id, { ...r, ...patch } as Stub);
  }));
  return rows.map((r) => out.get(r.id)!);
}

export const listStubs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("attendance").select(COLS).eq("user_id", context.userId)
      .order("game_date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { stubs: await refreshOpen(context.supabase, (data ?? []) as unknown as Stub[]) };
  });

export const getStub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("attendance").select(COLS).eq("id", data.id).maybeSingle();
    if (!row) return { stub: null, seenCounts: { home: 0, away: 0 } };
    const [stub] = await refreshOpen(context.supabase, [row as unknown as Stub]);
    const { data: all } = await context.supabase.from("attendance").select("home_team,away_team").eq("user_id", context.userId);
    const count = (name: string) => (all ?? []).filter((r: any) => r.home_team === name || r.away_team === name).length;
    return { stub: stub!, seenCounts: { home: count(stub!.home_team), away: count(stub!.away_team) } };
  });

export const createStub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => stubInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("attendance").insert({ ...data, user_id: context.userId } as never).select("id").single();
    if (error) {
      if (error.code === "23505") throw new Error("You already logged this game.");
      throw new Error(error.message);
    }
    const { awardStub } = await import("@/lib/stubs-rewards.server");
    const reward = await awardStub(context.userId, data).catch(() => ({ coins: 0, reason: "error" }));
    const { evaluateBadges } = await import("@/lib/badges.server");
    const badges = await evaluateBadges(context.userId).catch(() => [] as string[]);
    return { id: (row as { id: string }).id, coins: reward.coins, rewardReason: reward.reason, badges };
  });

export const updateStub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    side: z.enum(["home", "away", "neutral"]),
    seat: z.string().trim().max(80).nullable(),
    note: z.string().trim().max(280).nullable(),
    stage: z.string().trim().max(60).optional(),
    venue: z.string().trim().max(160),
    home_score: z.number().int().min(0).max(999).nullable(),
    away_score: z.number().int().min(0).max(999).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    const { error } = await context.supabase.from("attendance").update(rest as never).eq("id", id).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteStub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: old } = await context.supabase.from("attendance")
      .select("sport, game_id, game_date, home_team, away_team").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const { error } = await context.supabase.from("attendance").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    if (old) {
      const { reverseStub } = await import("@/lib/stubs-rewards.server");
      await reverseStub(context.userId, old as never).catch(() => undefined);
    }
    return { ok: true };
  });

/** A day's games for logging: saved schedule first, then the league feed (any year). */
export const findStubGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; date: string; competition?: string }) => z.object({
    sport: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), competition: z.string().optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { isSportKey, isEventSport } = await import("@/lib/sports-config");
    if (!isSportKey(data.sport)) return { games: [] };
    if (isEventSport(data.sport)) {
      // Races, tournaments and Grands Prix: the event on that day, podium once it's over.
      const { lookupEventDay } = await import("@/lib/event-sports.server");
      const games = await lookupEventDay(data.sport as "nascar" | "f1" | "golf" | "tennis", data.date, data.competition ?? "");
      return { games };
    }
    const { lookupDayGames } = await import("@/lib/sports-scores.server");
    const games = await lookupDayGames(data.sport, data.date, data.competition ?? "");
    return { games };
  });

/** Every game since 2018 for a team (or fighter), optionally only vs one opponent. Newest first. */
export const findStubMatchups = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; competition?: string; teamId: string; opponentId?: string }) => z.object({
    sport: z.string(), competition: z.string().max(40).optional(),
    teamId: z.string().regex(/^\d{1,12}$/), opponentId: z.string().regex(/^\d{1,12}$/).optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { isSportKey } = await import("@/lib/sports-config");
    if (!isSportKey(data.sport)) return { games: [] };
    const m = await import("@/lib/stubs-matchups.server");
    const games = data.sport === "ufc"
      ? await m.fighterMatchups(data.teamId, data.opponentId)
      : await m.teamMatchups(data.sport, data.competition ?? "", data.teamId, data.opponentId);
    return { games };
  });

/** Attach (or remove) the photo for one of your stubs. The file is uploaded first to stub-photos/<you>/… */
export const setStubPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), path: z.string().max(200).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.path && !data.path.startsWith(`${context.userId}/`)) throw new Error("That photo isn't yours.");
    const { data: row } = await context.supabase.from("attendance").select("*").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!row) throw new Error("Stub not found.");
    const old = (row as { photo_path?: string | null }).photo_path ?? null;
    const { error } = await context.supabase.from("attendance").update({ photo_path: data.path } as never).eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(/photo_path/.test(error.message) ? "Stub photos turn on after the next app update." : error.message);
    if (old && old !== data.path) await context.supabase.storage.from("stub-photos").remove([old]).catch(() => null);
    return { ok: true };
  });
