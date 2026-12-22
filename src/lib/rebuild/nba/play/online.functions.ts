import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Rebuild NBA · Gameday online (testing): rooms and the ladder. Tables hoop_matches / hoop_ladder (migration 0298).
 * A row holds who is playing, their NBA teams, the shared seed, the quarter length and the final score; the game
 * itself goes phone to phone over a realtime broadcast channel (`hoop-live-<id>`) and is never stored.
 *
 * Who can do what while Rebuild is in testing (the same rule as football's online): the site admin and beta
 * testers can make a room or use Play now. Anyone signed in can join a room with its code (the invite is the
 * permission) and plays only that match. No BB Points are paid for these games.
 *
 * Results: each phone reports the final score. Two matching reports settle it. If they differ nothing is rated.
 * One report left alone for three minutes stands (the other phone quit). A phone that reports the other one
 * left wins by forfeit only if the other phone doesn't say otherwise in that time.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface HoopMatchView {
  id: string;
  code: string;
  status: "lobby" | "active" | "done" | "expired";
  /** Your seat: 0 = host (home team, runs the game), 1 = guest (away team). */
  seat: 0 | 1;
  seed: number;
  teams: [number, number | null];
  names: [string, string | null];
  ratings: [number, number | null];
  ranked: boolean;
  open: boolean;
  /** Minutes in a quarter. Ranked games are always four. */
  quarter: number;
  score: [number, number] | null;
  rated: boolean;
}

export interface HoopLobbyView {
  /** You may make rooms (site admin or beta tester while this is in testing). */
  admin: boolean;
  /** False until migration 0298 has been applied: nothing online can work before that. */
  ready: boolean;
  me: { rating: number; wins: number; losses: number };
  top: Array<{ name: string; rating: number; wins: number; losses: number; you: boolean }>;
  current: HoopMatchView | null;
}

const missingTable = (e: any) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache|could not find the table/i.test(String(e.message ?? "")));
const NOT_SET_UP = "Online basketball isn't set up yet: the new database tables haven't been added. Publish in Lovable so migration 0298 runs, then try again.";
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
const teamZ = z.number().int().min(0).max(39);
const scoreZ = z.tuple([z.number().int().min(0).max(400), z.number().int().min(0).max(400)]);

async function ctx(userId: string) {
  const gs = await import("@/lib/games.server");
  const db = await gs.gamesAdmin();
  const [{ data }, { data: beta }, open] = await Promise.all([
    db.rpc("has_role", { _user_id: userId, _role: "admin" }),
    db.rpc("has_role", { _user_id: userId, _role: "beta" }),
    import("@/lib/rebuild-flag.server").then((m) => m.readRebuildPublic()).then((r) => r.enabled).catch(() => false),
  ]);
  return { gs, db, admin: Boolean(data) || Boolean(beta) || open, owner: Boolean(data) };
}

async function ratingsFor(db: any, ids: string[]): Promise<Map<string, any>> {
  const out = new Map<string, any>();
  if (!ids.length) return out;
  const { data } = await db.from("hoop_ladder").select("*").in("user_id", ids);
  for (const r of (data ?? []) as any[]) out.set(String(r.user_id), r);
  return out;
}

async function viewOf(gs: any, db: any, row: any, userId: string): Promise<HoopMatchView> {
  const ids = [row.host, row.guest].filter(Boolean).map(String);
  const [names, ladder] = await Promise.all([gs.namesFor(db, ids), ratingsFor(db, ids)]);
  return {
    id: String(row.id),
    code: String(row.code),
    status: row.status,
    seat: String(row.host) === userId ? 0 : 1,
    seed: Number(row.seed),
    teams: [Number(row.host_team), row.guest_team == null ? null : Number(row.guest_team)],
    names: [names.get(String(row.host))?.name ?? "Player", row.guest ? (names.get(String(row.guest))?.name ?? "Player") : null],
    ratings: [Number(ladder.get(String(row.host))?.rating ?? 1000), row.guest ? Number(ladder.get(String(row.guest))?.rating ?? 1000) : null],
    ranked: Boolean(row.ranked),
    open: Boolean(row.open_match),
    quarter: Number(row.quarter ?? 4),
    score: Array.isArray(row.score) && row.score.length === 2 ? [Number(row.score[0]), Number(row.score[1])] : null,
    rated: Boolean(row.rated),
  };
}

/** The ladder after a game (the same curve football's ladder uses). */
function ladderAfter(a: number, b: number, outcome: number): [number, number] {
  const ea = 1 / (1 + 10 ** ((b - a) / 400));
  const da = Math.round(32 * (outcome - ea));
  return [Math.max(100, a + da), Math.max(100, b - da)];
}

/** Settle a match: the score stands, and a ranked match moves both players on the ladder once. */
async function settle(db: any, row: any, score: [number, number] | null, winnerSeat: 0 | 1 | null = null): Promise<any> {
  const seat = winnerSeat ?? (score && score[0] !== score[1] ? (score[0] > score[1] ? 0 : 1) : null);
  const winner = seat === null ? null : seat === 0 ? row.host : row.guest;
  const rate = Boolean(row.ranked) && seat !== null && !!row.guest;
  const { data: done } = await db
    .from("hoop_matches")
    .update({ status: "done", score, winner, rated: rate, updated_at: new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "active")
    .select("*");
  if (!done?.length) return row;
  if (rate) {
    const ladder = await ratingsFor(db, [String(row.host), String(row.guest)]);
    const h = ladder.get(String(row.host)) ?? { rating: 1000, wins: 0, losses: 0 };
    const g = ladder.get(String(row.guest)) ?? { rating: 1000, wins: 0, losses: 0 };
    const outcome = seat === 0 ? 1 : 0;
    const [hr, gr] = ladderAfter(Number(h.rating), Number(g.rating), outcome);
    const now = new Date().toISOString();
    const line = (id: string, old: any, rating: number, won: boolean) => ({ user_id: id, rating, wins: Number(old.wins) + (won ? 1 : 0), losses: Number(old.losses) + (won ? 0 : 1), updated_at: now });
    await db.from("hoop_ladder").upsert([line(String(row.host), h, hr, outcome === 1), line(String(row.guest), g, gr, outcome === 0)], { onConflict: "user_id" });
  }
  return done[0];
}

/** Housekeeping whenever a room is read: stale lobbies close, and a lone report that sat three minutes stands. */
async function tidy(db: any, row: any): Promise<any> {
  const age = (t: string | null | undefined) => (t ? Date.now() - new Date(t).getTime() : 0);
  const now = new Date().toISOString();
  if (row.status === "lobby" && age(row.created_at) > 30 * 60_000) {
    const { data } = await db.from("hoop_matches").update({ status: "expired", updated_at: now }).eq("id", row.id).eq("status", "lobby").select("*");
    return data?.[0] ?? row;
  }
  if (row.status === "active") {
    const reports = Object.entries((row.reports ?? {}) as Record<string, { s: [number, number]; at: string; left?: boolean }>);
    if (reports.length === 1 && age(reports[0]![1].at) > 3 * 60_000) {
      const [who, r] = reports[0]!;
      // The other phone never reported. If this one said the other left, it wins by forfeit; never rated on one phone's word.
      const seat: 0 | 1 = who === String(row.host) ? 0 : 1;
      return settle(db, { ...row, ranked: false }, r.s, r.left ? seat : null);
    }
    if (!reports.length && age(row.started_at) > 2 * 3600_000) {
      const { data } = await db.from("hoop_matches").update({ status: "expired", updated_at: now }).eq("id", row.id).eq("status", "active").select("*");
      return data?.[0] ?? row;
    }
  }
  return row;
}

async function mine(db: any, id: string, userId: string): Promise<any> {
  const { data, error } = await db.from("hoop_matches").select("*").eq("id", id).limit(1);
  if (missingTable(error)) throw new Error(NOT_SET_UP);
  const row = data?.[0];
  if (!row || (String(row.host) !== userId && String(row.guest ?? "") !== userId)) throw new Error("That game isn't yours.");
  return row;
}

/** Your record, the top of the ladder, and a room of yours that is still waiting or being played. */
export const hoopLobby = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HoopLobbyView> => {
    const { gs, db, admin } = await ctx(context.userId);
    const { data: top, error } = await db.from("hoop_ladder").select("*").order("rating", { ascending: false }).limit(10);
    if (missingTable(error)) return { admin, ready: false, me: { rating: 1000, wins: 0, losses: 0 }, top: [], current: null };
    const rows = (top ?? []) as any[];
    const meRow = rows.find((r) => String(r.user_id) === context.userId) ?? (await ratingsFor(db, [context.userId])).get(context.userId);
    const names = await gs.namesFor(db, rows.map((r) => String(r.user_id)));
    const { data: open } = await db.from("hoop_matches").select("*").or(`host.eq.${context.userId},guest.eq.${context.userId}`).in("status", ["lobby", "active"]).order("created_at", { ascending: false }).limit(1);
    const cur = open?.[0] ? await tidy(db, open[0]) : null;
    return {
      admin,
      ready: true,
      me: { rating: Number(meRow?.rating ?? 1000), wins: Number(meRow?.wins ?? 0), losses: Number(meRow?.losses ?? 0) },
      top: rows.map((r) => ({ name: names.get(String(r.user_id))?.name ?? "Player", rating: Number(r.rating), wins: Number(r.wins), losses: Number(r.losses), you: String(r.user_id) === context.userId })),
      current: cur && (cur.status === "lobby" || cur.status === "active") ? await viewOf(gs, db, cur, context.userId) : null,
    };
  });

/** Make a room (invite a friend with the code) or, with `quick`, take the next open ranked game or wait for one. */
export const hoopCreate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ team: teamZ, quick: z.boolean().default(false), quarter: z.number().int().min(3).max(5).default(4) }).parse(d))
  .handler(async ({ data, context }): Promise<HoopMatchView> => {
    const { gs, db, admin, owner } = await ctx(context.userId);
    if (!admin) throw new Error("Online play is being tested. You can join a friend's game with their code.");
    const { takeRate } = await import("@/lib/rate-limit.server");
    if (!(await takeRate(`hoop-room:${context.userId}`, 3600, 40))) throw new Error("That's a lot of games. Try again later.");
    const now = new Date().toISOString();
    const quarter = data.quick ? 4 : data.quarter;
    // One waiting room at a time; asking again gives the same room back so a code already sent still works.
    const { data: waiting, error: readErr } = await db.from("hoop_matches").select("*").eq("host", context.userId).eq("status", "lobby").order("created_at", { ascending: false });
    if (missingTable(readErr)) throw new Error(NOT_SET_UP);
    const fresh = ((waiting ?? []) as any[]).find((r) => Boolean(r.open_match) === data.quick && Date.now() - new Date(r.created_at).getTime() < 25 * 60_000);
    if (fresh) {
      if (Number(fresh.host_team) !== data.team || Number(fresh.quarter) !== quarter) await db.from("hoop_matches").update({ host_team: data.team, quarter, updated_at: now }).eq("id", fresh.id).eq("status", "lobby");
      return viewOf(gs, db, { ...fresh, host_team: data.team, quarter }, context.userId);
    }
    await db.from("hoop_matches").update({ status: "expired", updated_at: now }).eq("host", context.userId).eq("status", "lobby");
    if (data.quick) {
      const since = new Date(Date.now() - 10 * 60_000).toISOString();
      const { data: open } = await db.from("hoop_matches").select("*").eq("status", "lobby").eq("open_match", true).neq("host", context.userId).gte("created_at", since).order("created_at", { ascending: true }).limit(5);
      for (const row of (open ?? []) as any[]) {
        const { data: claimed } = await db.from("hoop_matches").update({ guest: context.userId, guest_team: data.team, status: "active", started_at: now, updated_at: now }).eq("id", row.id).eq("status", "lobby").is("guest", null).select("*");
        if (claimed?.length) return viewOf(gs, db, claimed[0], context.userId);
      }
    }
    for (let i = 0; i < 4; i++) {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
      const { data: made, error } = await db.from("hoop_matches").insert({ code: newCode(), host: context.userId, host_team: data.team, open_match: data.quick, ranked: data.quick, quarter, seed }).select("*");
      if (made?.length) return viewOf(gs, db, made[0], context.userId);
      if (missingTable(error)) throw new Error(NOT_SET_UP);
      if (error && !String(error.message ?? "").includes("duplicate")) throw new Error(owner ? `Couldn't make the room: ${String(error.message ?? error.code ?? "unknown error").slice(0, 160)}` : "Couldn't make the room. Try again.");
    }
    throw new Error("Couldn't make the room. Try again.");
  });

/** Join a room with its code. Any signed-in user: the code is the invitation. */
export const hoopJoin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(8), team: teamZ }).parse(d))
  .handler(async ({ data, context }): Promise<HoopMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const { takeRate } = await import("@/lib/rate-limit.server");
    if (!(await takeRate(`hoop-join:${context.userId}`, 600, 30))) throw new Error("Too many tries. Wait a few minutes.");
    const code = data.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const { data: rows, error } = await db.from("hoop_matches").select("*").eq("code", code).limit(1);
    if (missingTable(error)) throw new Error(NOT_SET_UP);
    const row = rows?.[0] ? await tidy(db, rows[0]) : null;
    if (!row) throw new Error("No game with that code.");
    if (String(row.host) === context.userId || String(row.guest ?? "") === context.userId) return viewOf(gs, db, row, context.userId);
    if (row.status !== "lobby") throw new Error("That game has already started or ended.");
    const now = new Date().toISOString();
    const { data: claimed } = await db.from("hoop_matches").update({ guest: context.userId, guest_team: data.team, status: "active", started_at: now, updated_at: now }).eq("id", row.id).eq("status", "lobby").is("guest", null).select("*");
    if (!claimed?.length) throw new Error("Someone else just took that spot.");
    return viewOf(gs, db, claimed[0], context.userId);
  });

export const hoopGet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<HoopMatchView> => {
    const { gs, db } = await ctx(context.userId);
    return viewOf(gs, db, await tidy(db, await mine(db, data.id, context.userId)), context.userId);
  });

/** Report the final score from your phone. `left` = the other player's phone went away and never came back. */
export const hoopReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), score: scoreZ, left: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }): Promise<HoopMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const row = await mine(db, data.id, context.userId);
    if (row.status !== "active") return viewOf(gs, db, row, context.userId);
    const reports = { ...((row.reports ?? {}) as Record<string, { s: [number, number]; at: string; left?: boolean }>) };
    if (!reports[context.userId]) reports[context.userId] = { s: data.score, at: new Date().toISOString(), ...(data.left ? { left: true } : {}) };
    const { data: saved } = await db.from("hoop_matches").update({ reports, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "active").select("*");
    const cur = saved?.[0] ?? row;
    const both = [reports[String(cur.host)], cur.guest ? reports[String(cur.guest)] : undefined];
    if (both[0] && both[1]) {
      const same = both[0].s[0] === both[1].s[0] && both[0].s[1] === both[1].s[1] && !both[0].left && !both[1].left;
      // The phones disagree (or each says the other left): the game ends with no result and nothing is rated.
      return viewOf(gs, db, same ? await settle(db, cur, both[0].s) : await settle(db, { ...cur, ranked: false }, null), context.userId);
    }
    return viewOf(gs, db, cur, context.userId);
  });

/** Close a room you are waiting in. Leaving a game that has started is a forfeit the other phone reports. */
export const hoopLeave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { db } = await ctx(context.userId);
    const row = await mine(db, data.id, context.userId);
    if (row.status === "lobby" && String(row.host) === context.userId) await db.from("hoop_matches").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "lobby");
    return { ok: true };
  });
