/**
 * Gameday: client to server. Every call answers as the signed-in person; what they may do and who
 * won is decided in core.server.ts. While Rebuild is hidden, only the site admin and beta testers can
 * make a game or queue; anyone signed in can join a friend's game with its code (the code is the invitation).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BoardView, HomeView, RoomView } from "./core.server";

const sportZ = z.enum(["nfl", "nba"]);
const teamZ = z.number().int().min(0).max(39);
/** What the app can do (core.server `Can`): an older app sends nothing. */
const canZ = z.array(z.string().max(20)).max(5).optional();
const idZ = z.string().uuid();
const codeZ = z.string().trim().min(4).max(12);
const scoreZ = z.tuple([z.number().int().min(0).max(400), z.number().int().min(0).max(400)]);

async function open() {
  const [{ gamedayStore }, { gamedayCore }] = await Promise.all([import("./store.server"), import("./core.server")]);
  const s = await gamedayStore();
  return { ...s, core: gamedayCore(s.store) };
}
async function mayMake(db: { rpc: (f: string, a: object) => PromiseLike<{ data: unknown }> }, user: string): Promise<boolean> {
  const { readRebuildPublic } = await import("@/lib/rebuild-flag.server");
  if ((await readRebuildPublic().catch(() => null))?.enabled) return true;
  const [a, b] = await Promise.all([db.rpc("has_role", { _user_id: user, _role: "admin" }), db.rpc("has_role", { _user_id: user, _role: "beta" })]);
  return Boolean(a.data) || Boolean(b.data);
}
const mustMake = async (db: Parameters<typeof mayMake>[0], user: string) => {
  if (!(await mayMake(db, user))) throw new Error("Online play is being tested. You can join a friend's game with their code.");
};
async function slow(key: string, seconds: number, most: number) {
  const { takeRate } = await import("@/lib/rate-limit.server");
  if (!(await takeRate(key, seconds, most))) throw new Error("That's a lot of tries. Wait a few minutes.");
}

export const gamedayHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HomeView | { ready: false }> => {
    const { db, core } = await open();
    const { NOT_SET_UP } = await import("./store.server");
    try {
      const home = await core.home(context.userId, await mayMake(db, context.userId));
      // The nightly job closes seasons; this catches the first person in after a new month starts.
      await core.closeSeasons(5).catch(() => 0);
      return home;
    } catch (e) {
      if (e instanceof Error && e.message === NOT_SET_UP) return { ready: false };
      throw e;
    }
  });
export const gamedayBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: sportZ }).parse(d))
  .handler(async ({ data, context }): Promise<BoardView> => (await open()).core.board(context.userId, data.sport));

export const gamedayFind = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: sportZ, mode: z.enum(["ranked", "casual"]), team: teamZ, can: canZ }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => {
    const { db, core } = await open();
    await mustMake(db, context.userId);
    return core.find(context.userId, data.sport, data.mode, data.team, data.can);
  });
export const gamedayMake = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: sportZ, team: teamZ, can: canZ }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => {
    const { db, core } = await open();
    await mustMake(db, context.userId);
    await slow(`gd-room:${context.userId}`, 3600, 40);
    return core.make(context.userId, data.sport, data.team, data.can);
  });
export const gamedayPeek = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ }).parse(d))
  .handler(async ({ data, context }) => {
    await slow(`gd-code:${context.userId}`, 600, 40);
    return (await open()).core.peek(context.userId, data.code);
  });
export const gamedayJoin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, team: teamZ, can: canZ }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => {
    await slow(`gd-code:${context.userId}`, 600, 40);
    return (await open()).core.join(context.userId, data.code, data.team, data.can);
  });
export const gamedaySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ, rules: z.record(z.string(), z.unknown()).optional(), quarter: z.number().int().min(3).max(5).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => (await open()).core.settings(context.userId, data.id, data));
export const gamedayGet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => (await open()).core.get(context.userId, data.id));
export const gamedayBeat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ, score: scoreZ }).parse(d))
  .handler(async ({ data, context }) => (await open()).core.beat(context.userId, data.id, data.score));
export const gamedayReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ, score: scoreZ, left: z.boolean().default(false), dispute: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView> => (await open()).core.report(context.userId, data.id, { s: data.score, ...(data.left ? { left: true } : {}), ...(data.dispute ? { dispute: true } : {}) }));
export const gamedayLeave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ, score: scoreZ.default([0, 0]) }).parse(d))
  .handler(async ({ data, context }): Promise<RoomView | null> => (await open()).core.leave(context.userId, data.id, data.score));

/** The app's own pop-up (and a push, if they have those on) that opens straight into the game. Friends and league mates only. */
export const gamedayInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: idZ, user: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db, gs, core } = await open();
    await slow(`gd-invite:${context.userId}`, 600, 12);
    await core.invite(context.userId, data.id, data.user, async (to) => {
      if ((await gs.friendIds(db, context.userId)).includes(to)) return true;
      for (const l of await gs.leagueIdsOf(db, context.userId)) if ((await gs.leagueMemberIds(db, l.id)).includes(to)) return true;
      return false;
    });
    return { ok: true };
  });

/** Rank badges and season titles for a profile. Follows that person's stats setting. */
export const gamedayBadges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db, gs, core } = await open();
    const none = { ranks: [], titles: [] };
    // Nobody sees Gameday on a profile before they can open it.
    if (!(await mayMake(db, context.userId))) return none;
    if (data.user !== context.userId) {
      const { data: p } = await db.from("profiles").select("*").eq("user_id", data.user).maybeSingle();
      const v = p?.stats_visibility ?? "public";
      if (v === "private" || (v === "friends" && !(await gs.friendIds(db, context.userId)).includes(data.user))) return none;
    }
    const [ranks, titles] = await Promise.all([core.badges(data.user), core.titles(data.user)]).catch(() => [[], []] as [never[], never[]]);
    return { ranks, titles };
  });
