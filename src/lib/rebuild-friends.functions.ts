import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ActReply, FriendsLoad, FriendsStore, FriendsView } from "./rebuild-friends.server";
import type { LeagueInfo, Op } from "./rebuild/nba/friends";
import type { NbaPack } from "./rebuild/nba/pack";

/**
 * Leagues with friends (Rebuild, basketball, limited access). Tables rebuild_leagues,
 * rebuild_league_seats, rebuild_league_trades (migration 0297). The league's save lives on the
 * server and the server plays every game and checks every move (rebuild-friends.server.ts).
 *
 * Who can do what while Rebuild is limited: people who have it (site admin and beta testers) can
 * start a league. Anyone signed in can join one with its code (the invite is the permission) and
 * plays only that league.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface FriendsLeague {
  code: string;
  name: string;
  host: boolean;
  team: number;
  info: LeagueInfo;
}

const missing = (e: any) => !!e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST202" || /does not exist|schema cache/i.test(String(e.message ?? "")));
const NOT_SET_UP = "Leagues with friends aren't set up on the server yet. Publish in Lovable so migration 0297 runs, then try again.";
const check = (e: any) => {
  if (missing(e)) throw new Error(NOT_SET_UP);
  if (e) throw new Error("The league didn't load. Try again.");
};
const PEEK = "id, code, name, host, host_team, rev, info";

function storeOf(db: any, gs: any): FriendsStore {
  return {
    async mine(userId) {
      const { data, error } = await db.from("rebuild_league_seats").select(`team, rebuild_leagues(${PEEK}, updated_at)`).eq("user_id", userId).limit(30);
      check(error);
      return ((data ?? []) as any[])
        .filter((r) => r.rebuild_leagues)
        .sort((a, b) => String(b.rebuild_leagues.updated_at).localeCompare(String(a.rebuild_leagues.updated_at)))
        .map((r) => ({ league: r.rebuild_leagues, team: Number(r.team) }));
    },
    async league(code, withSave) {
      const { data, error } = await db.from("rebuild_leagues").select(withSave ? `${PEEK}, save` : PEEK).eq("code", code).maybeSingle();
      check(error);
      return data ?? null;
    },
    async seats(id, withState) {
      const { data, error } = await db.from("rebuild_league_seats").select(withState ? "user_id, team, ready, state" : "user_id, team, ready").eq("league_id", id).order("created_at", { ascending: true }).limit(40);
      check(error);
      return (data ?? []) as any[];
    },
    async create(row, seat) {
      const { data, error } = await db.from("rebuild_leagues").insert(row).select("id");
      if (missing(error)) throw new Error(NOT_SET_UP);
      if (error) {
        if (String(error.message ?? "").includes("duplicate")) return false;
        throw new Error("Couldn't make the league. Try again.");
      }
      const id = data[0].id;
      const { error: e2 } = await db.from("rebuild_league_seats").insert({ league_id: id, user_id: row.host, team: row.host_team, state: seat });
      if (e2) {
        await db.from("rebuild_leagues").delete().eq("id", id);
        throw new Error("Couldn't make the league. Try again.");
      }
      return true;
    },
    async write(w) {
      const { data, error } = await db.rpc("rebuild_league_write", { p_id: w.id, p_rev: w.rev, p_save: w.save, p_info: w.info, p_seats: w.seats, p_unready: w.unready, p_join: w.join ?? null, p_drop: w.drop ?? null });
      if (missing(error)) throw new Error(NOT_SET_UP);
      if (error) throw new Error(String(error.message ?? "").includes("duplicate") ? "Someone just took that team. Pick another." : "That didn't save. Try again.");
      return data == null ? null : Number(data);
    },
    async ready(id, userId, ready) {
      const { error } = await db.from("rebuild_league_seats").update({ ready }).eq("league_id", id).eq("user_id", userId);
      check(error);
    },
    async trades(id) {
      const { data, error } = await db.from("rebuild_league_trades").select("id, from_team, to_team, deal").eq("league_id", id).order("created_at", { ascending: false }).limit(100);
      check(error);
      return (data ?? []) as any[];
    },
    async addTrade(id, from, to, deal) {
      const { error } = await db.from("rebuild_league_trades").insert({ league_id: id, from_team: from, to_team: to, deal });
      check(error);
    },
    async dropTrades(ids) {
      if (ids.length) check((await db.from("rebuild_league_trades").delete().in("id", ids)).error);
    },
    async remove(id) {
      check((await db.from("rebuild_leagues").delete().eq("id", id)).error);
    },
    async names(ids) {
      const m = await gs.namesFor(db, ids);
      return new Map(ids.map((id) => [id, m.get(id)?.name ?? "Player"]));
    },
  };
}

async function ctx(userId: string) {
  const [gs, core] = await Promise.all([import("./games.server"), import("./rebuild-friends.server")]);
  const db = await gs.gamesAdmin();
  const friends = core.friendsCore(storeOf(db, gs), async (notes, code) => {
    const { notify } = await import("./notify.server");
    for (const n of notes) await notify([n.user], "games", { title: n.title, body: n.body, path: `/rebuild/f-${code}` });
  });
  return { gs, db, friends };
}
/** Site admin, a beta tester, or anyone once Rebuild is open to everyone. */
async function hasRebuild(db: any, userId: string): Promise<boolean> {
  const [{ data: admin }, { data: beta }, open] = await Promise.all([
    db.rpc("has_role", { _user_id: userId, _role: "admin" }),
    db.rpc("has_role", { _user_id: userId, _role: "beta" }),
    import("./rebuild-flag.server").then((m) => m.readRebuildPublic()).then((r) => r.enabled).catch(() => false),
  ]);
  return Boolean(admin) || Boolean(beta) || open;
}
async function rate(key: string, seconds: number, max: number) {
  const { takeRate } = await import("./rate-limit.server");
  if (!(await takeRate(key, seconds, max))) throw new Error("That's a lot at once. Wait a minute and try again.");
}

const codeZ = z.string().trim().min(4).max(8);
const teamZ = z.number().int().min(0).max(39);

export const friendsList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ready: boolean; canMake: boolean; leagues: FriendsLeague[] }> => {
    const { db, friends } = await ctx(context.userId);
    const canMake = await hasRebuild(db, context.userId);
    try {
      return { ready: true, canMake, leagues: await friends.list(context.userId) };
    } catch (e) {
      if ((e as Error).message === NOT_SET_UP) return { ready: false, canMake, leagues: [] };
      throw e;
    }
  });

export const friendsMake = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.string().trim().min(1).max(40), team: teamZ, start: z.enum(["today", "opening"]) }).parse(d))
  .handler(async ({ data, context }): Promise<{ code: string }> => {
    const { gs, db, friends } = await ctx(context.userId);
    if (!(await hasRebuild(db, context.userId))) throw new Error("Rebuild is still being tested. You can join a friend's league with a code.");
    await rate(`rb-league-make:${context.userId}`, 3600, 10);
    // The server builds the league itself from the app's own data file, so nobody can start with a doctored one.
    const { nbaPackUrl } = await import("./rebuild/nba/pack");
    const { getRequest } = await import("@tanstack/react-start/server");
    const req = getRequest();
    const origin = req?.url ? new URL(req.url).origin : "https://bbsports.app";
    const res = await fetch(`${origin}${nbaPackUrl()}`);
    if (!res.ok) throw new Error("The league data didn't load. Try again.");
    const names = await gs.namesFor(db, [context.userId]);
    return friends.make(context.userId, names.get(context.userId)?.name ?? "The commissioner", (await res.json()) as NbaPack, data);
  });

export const friendsPeek = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ }).parse(d))
  .handler(async ({ data, context }): Promise<FriendsView> => {
    await rate(`rb-league-peek:${context.userId}`, 60, 60);
    return (await ctx(context.userId)).friends.peek(context.userId, data.code);
  });

export const friendsLoad = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ }).parse(d))
  .handler(async ({ data, context }): Promise<string> => JSON.stringify((await (await ctx(context.userId)).friends.load(context.userId, data.code)) satisfies FriendsLoad));

export const friendsJoin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, team: teamZ }).parse(d))
  .handler(async ({ data, context }): Promise<{ code: string }> => {
    const { gs, db, friends } = await ctx(context.userId);
    await rate(`rb-league-join:${context.userId}`, 600, 20);
    const names = await gs.namesFor(db, [context.userId]);
    return friends.join(context.userId, names.get(context.userId)?.name ?? "A new GM", data.code, data.team);
  });

/** Your move: sign, waive, set the rotation, make a pick. */
export const friendsAct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, rev: z.number().int(), ops: z.string().max(20_000) }).parse(d))
  .handler(async ({ data, context }): Promise<string> => {
    const { friends } = await ctx(context.userId);
    await rate(`rb-league-act:${context.userId}`, 60, 90);
    const ops = z.array(z.array(z.unknown()).min(1).max(6).refine((a) => typeof a[0] === "string")).min(1).max(20).parse(JSON.parse(data.ops)) as Op[];
    return JSON.stringify((await friends.act(context.userId, data.code, data.rev, ops)) satisfies ActReply);
  });

export const friendsReady = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, ready: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<FriendsView> => (await ctx(context.userId)).friends.ready(context.userId, data.code, data.ready));

/** The commissioner moves the calendar. */
export const friendsAdvance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, kind: z.enum(["day", "week", "next", "skip", "finish"]) }).parse(d))
  .handler(async ({ data, context }): Promise<string> => {
    const { friends } = await ctx(context.userId);
    await rate(`rb-league-advance:${context.userId}`, 60, 40);
    return JSON.stringify((await friends.advance(context.userId, data.code, data.kind)) satisfies FriendsLoad);
  });

export const friendsOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, deal: z.object({ a: teamZ, b: teamZ, give: z.array(z.string().max(40)).max(12), get: z.array(z.string().max(40)).max(12) }) }).parse(d))
  .handler(async ({ data, context }): Promise<FriendsView> => {
    const { friends } = await ctx(context.userId);
    await rate(`rb-league-offer:${context.userId}`, 600, 20);
    return friends.offer(context.userId, data.code, data.deal);
  });

export const friendsAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, id: z.string().uuid(), take: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<string> => JSON.stringify((await (await ctx(context.userId)).friends.answer(context.userId, data.code, data.id, data.take)) satisfies FriendsLoad));

/** Leave, or (commissioner) remove a team's GM. */
export const friendsLeave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ, team: teamZ.optional() }).parse(d))
  .handler(async ({ data, context }) => (await ctx(context.userId)).friends.leave(context.userId, data.code, data.team));

export const friendsDelete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: codeZ }).parse(d))
  .handler(async ({ data, context }) => (await ctx(context.userId)).friends.remove(context.userId, data.code));
