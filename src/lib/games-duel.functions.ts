import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GAME_SPORTS, type GameSport } from "@/lib/games/sports";

/**
 * Build-a-Player 1v1. A duel is a seed plus a move list; every move is
 * checked by replaying the duel on the server (lib/games/duel.ts). Turns can
 * be taken live or over a day. Quick match pairs you with the oldest open
 * duel in the same builder; if nobody is waiting, yours waits for someone.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

const sportZ = z.enum(GAME_SPORTS as unknown as [GameSport, ...GameSport[]]);

export interface DuelView {
  id: string;
  code: string;
  sport: GameSport;
  version: string;
  seed: number;
  status: "waiting" | "active" | "done" | "expired";
  side: "a" | "b";
  me: { id: string; name: string };
  rival: { id: string; name: string } | null;
  moves: Array<{ by: "a" | "b"; skill: string }>;
  winner: "a" | "b" | null;
  result: any;
  ranked: boolean;
  updatedAt: string;
}

function toView(row: any, userId: string, names: Map<string, { name: string }>): DuelView {
  const side: "a" | "b" = row.a_user === userId ? "a" : "b";
  const rivalId = side === "a" ? row.b_user : row.a_user;
  return {
    id: String(row.id),
    code: String(row.code),
    sport: row.sport,
    version: String(row.version),
    seed: Number(row.seed),
    status: row.status,
    side,
    me: { id: userId, name: names.get(userId)?.name ?? "You" },
    rival: rivalId ? { id: String(rivalId), name: names.get(String(rivalId))?.name ?? "Rival" } : null,
    moves: Array.isArray(row.actions) ? row.actions : [],
    winner: row.winner ?? null,
    result: row.result ?? null,
    ranked: Boolean(row.ranked),
    updatedAt: String(row.updated_at),
  };
}

function makeCode(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return ((a[0] ?? 0).toString(36) + (a[1] ?? 0).toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

async function viewOf(db: any, id: string, userId: string): Promise<DuelView> {
  const { data: row } = await db.from("games_duels").select("*").eq("id", id).maybeSingle();
  if (!row || (row.a_user !== userId && row.b_user !== userId)) throw new Error("Duel not found.");
  const gs = await import("./games.server");
  const names = await gs.namesFor(db, [row.a_user, row.b_user].filter(Boolean));
  return toView(row, userId, names);
}

/** Start a duel: against a friend or league mate (by user id), open to a link, or quick match. */
export const createDuel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        sport: sportZ,
        version: z.string().max(20),
        opponent: z.string().uuid().optional(),
        quick: z.boolean().default(false),
        ranked: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const { builderVersion } = await import("./games/builder");
    if (!builderVersion(data.sport, data.version)) throw new Error("Unknown builder.");
    const db = await gs.gamesAdmin();
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`games-duel:${context.userId}`, 3600, 30))) throw new Error("That's a lot of duels — try again later.");
    if (data.ranked) {
      const { levelInfoFor } = await import("./points.server");
      const { unlocked } = await import("./games/rewards");
      const lvl = (await levelInfoFor(db, context.userId).catch(() => null))?.level ?? 1;
      if (!unlocked("ranked", lvl)) throw new Error("Ranked 1v1 unlocks at Level 10.");
    }
    if (data.quick) {
      const { data: open } = await db
        .from("games_duels")
        .select("id")
        .eq("status", "waiting")
        .eq("open_match", true)
        .eq("sport", data.sport)
        .eq("version", data.version)
        .eq("ranked", data.ranked)
        .neq("a_user", context.userId)
        .order("created_at", { ascending: true })
        .limit(1);
      const id = (open ?? [])[0]?.id;
      if (id) {
        const { data: claimed } = await db.from("games_duels").update({ b_user: context.userId, status: "active", updated_at: new Date().toISOString() }).eq("id", id).eq("status", "waiting").select("id, a_user");
        if (claimed?.length) {
          const { notify } = await import("./notify.server");
          await notify([String(claimed[0].a_user)], "games", { title: "Your 1v1 has an opponent", body: "Your quick match is on. You pick first.", path: `/games/duel/${id}` }).catch(() => undefined);
          return viewOf(db, String(id), context.userId);
        }
      }
    }
    if (data.opponent) {
      if (data.opponent === context.userId) throw new Error("Pick someone else.");
      const friends = await gs.friendIds(db, context.userId);
      const leagues = await gs.leagueIdsOf(db, context.userId);
      let allowed = friends.includes(data.opponent);
      if (!allowed) {
        for (const l of leagues) {
          if ((await gs.leagueMemberIds(db, l.id)).includes(data.opponent)) {
            allowed = true;
            break;
          }
        }
      }
      if (!allowed) throw new Error("You can challenge friends and league mates.");
    }
    const row = {
      sport: data.sport,
      version: data.version,
      seed: gs.cryptoSeed(),
      a_user: context.userId,
      b_user: data.opponent ?? null,
      code: makeCode(),
      ranked: data.ranked,
      open_match: data.quick,
      status: data.opponent ? "active" : "waiting",
    };
    const { data: ins, error } = await db.from("games_duels").insert(row).select("id").single();
    if (error) throw new Error(error.message);
    if (data.opponent) {
      const names = await gs.namesFor(db, [context.userId]);
      const { notify } = await import("./notify.server");
      await notify([data.opponent], "games", { title: "1v1 challenge", body: `${names.get(context.userId)?.name ?? "A friend"} challenged you to Build-a-Player 1v1.`, path: `/games/duel/${ins.id}` }).catch(() => undefined);
    }
    return viewOf(db, String(ins.id), context.userId);
  });

/** Join a duel from its invite code. */
export const joinDuel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().min(4).max(12) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { data: row } = await db.from("games_duels").select("*").eq("code", data.code.toUpperCase()).maybeSingle();
    if (!row) throw new Error("No duel with that code.");
    if (row.a_user === context.userId || row.b_user === context.userId) return viewOf(db, String(row.id), context.userId);
    if (row.status !== "waiting" || row.b_user) throw new Error("That duel already has two players.");
    const { data: claimed } = await db.from("games_duels").update({ b_user: context.userId, status: "active", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "waiting").select("id");
    if (!claimed?.length) throw new Error("Someone else just joined that duel.");
    const { notify } = await import("./notify.server");
    await notify([String(row.a_user)], "games", { title: "Your 1v1 is on", body: "Someone joined your duel. You pick first.", path: `/games/duel/${row.id}` }).catch(() => undefined);
    return viewOf(db, String(row.id), context.userId);
  });

export const getDuel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    return viewOf(db, data.id, context.userId);
  });

export const duelQuery = (id: string) => queryOptions({ queryKey: ["games", "duel", id], queryFn: () => getDuel({ data: { id } }), staleTime: 2_000 });

export const listDuels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { data: rows } = await db.from("games_duels").select("*").or(`a_user.eq.${context.userId},b_user.eq.${context.userId}`).order("updated_at", { ascending: false }).limit(30);
    const ids = [...new Set(((rows ?? []) as any[]).flatMap((r) => [r.a_user, r.b_user]).filter(Boolean).map(String))];
    const names = await gs.namesFor(db, ids);
    const progress = await gs.getProgress(db, context.userId);
    return { duels: ((rows ?? []) as any[]).map((r) => toView(r, context.userId, names)), wins: progress.duel_wins ?? 0 };
  });

export const duelsQuery = () => queryOptions({ queryKey: ["games", "duels"], queryFn: () => listDuels(), staleTime: 10_000 });

/** Make a move. The whole duel is replayed with the new move before it's saved. */
export const duelMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), skill: z.string().max(24), at: z.number().int().min(0).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { data: row } = await db.from("games_duels").select("*").eq("id", data.id).maybeSingle();
    if (!row || (row.a_user !== context.userId && row.b_user !== context.userId)) throw new Error("Duel not found.");
    if (row.status !== "active") throw new Error("This duel isn't live.");
    const moves = (Array.isArray(row.actions) ? row.actions : []) as Array<{ by: "a" | "b"; skill: string }>;
    if (data.at !== moves.length) throw new Error("The duel moved on — refreshing.");
    const side: "a" | "b" = row.a_user === context.userId ? "a" : "b";
    const index = await gs.serverPack(row.sport as GameSport);
    const { duelState, duelResult } = await import("./games/duel");
    const next = [...moves, { by: side, skill: data.skill }];
    const state = duelState(index, String(row.version), Number(row.seed), next);
    const patch: Record<string, unknown> = { actions: next, move_count: next.length, updated_at: new Date().toISOString() };
    let finished = false;
    let winnerId: string | null = null;
    if (state.done) {
      const result = duelResult(index, state);
      patch["status"] = "done";
      patch["winner"] = result.winner;
      patch["result"] = result;
      finished = true;
      winnerId = result.winner === "a" ? String(row.a_user) : String(row.b_user);
    }
    const { data: saved } = await db.from("games_duels").update(patch).eq("id", row.id).eq("status", "active").eq("move_count", moves.length).select("id");
    if (!saved?.length) throw new Error("The duel moved on — refreshing.");
    const { notify } = await import("./notify.server");
    const rivalId = side === "a" ? row.b_user : row.a_user;
    if (finished && winnerId) {
      const { GAMES_EARN, GAMES_REF, DUEL_PAID_PER_DAY } = await import("./games/rewards");
      const progress = await gs.getProgress(db, winnerId);
      const wins = (progress.duel_wins ?? 0) + 1;
      const badges = new Set(progress.badges ?? []);
      if (wins >= 10) badges.add("duel-10");
      if (wins >= 50) badges.add("duel-50");
      await db.from("games_progress").update({ duel_wins: wins, badges: [...badges] }).eq("user_id", winnerId);
      const day = gs.easternToday();
      const { count } = await db.from("predict_ledger").select("id", { count: "exact", head: true }).eq("user_id", winnerId).eq("ref_type", GAMES_REF.duel).like("ref_id", `${day}:%`);
      if (Number(count ?? 0) < DUEL_PAID_PER_DAY) {
        const { awardOnce } = await import("./points.server");
        await awardOnce(db, winnerId, GAMES_EARN.duel, "games_duel", GAMES_REF.duel, `${day}:${row.id}`);
      }
      if (rivalId) await notify([String(rivalId)], "games", { title: "1v1 finished", body: winnerId === rivalId ? "You won your Build-a-Player 1v1." : "Your Build-a-Player 1v1 is over. See the series.", path: `/games/duel/${row.id}` }).catch(() => undefined);
    } else if (rivalId && state.turn && state.turn !== side) {
      // Only ping when the move hands the turn over (not the first of a pair).
      await notify([String(rivalId)], "games", { title: "Your move", body: "Your rival picked. You're up in your 1v1.", path: `/games/duel/${row.id}` }).catch(() => undefined);
    }
    return viewOf(db, String(row.id), context.userId);
  });

/** People you can challenge: friends (mutual follows) and league mates. */
export const listOpponents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const friends = await gs.friendIds(db, context.userId);
    const leagues = await gs.leagueIdsOf(db, context.userId);
    const mates = new Map<string, string>();
    for (const l of leagues.slice(0, 8)) for (const id of await gs.leagueMemberIds(db, l.id)) if (id !== context.userId && !mates.has(id)) mates.set(id, l.name);
    const ids = [...new Set([...friends, ...mates.keys()])];
    const names = await gs.namesFor(db, ids);
    return ids
      .map((id) => ({ id, name: names.get(id)?.name ?? "Player", username: names.get(id)?.username ?? "", via: friends.includes(id) ? "Friend" : (mates.get(id) ?? "League") }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
