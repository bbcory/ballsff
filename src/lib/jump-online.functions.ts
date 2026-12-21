import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanRules, DEFAULT_RULES, ladderAfter, type MatchRules } from "@/lib/rebuild/play/match";

/**
 * Jump In online (Rebuild, admin testing): rooms and the ladder. Tables
 * jump_matches / jump_ladder (migration 0282). A match row holds who is
 * playing, their NFL teams, the shared seed and the final score; the downs
 * themselves go phone to phone over a realtime broadcast channel
 * (`jump-live-<id>`) and are never stored.
 *
 * Who can do what while Rebuild is in testing: the site admin and beta testers
 * (role `beta`, lib/rebuild-beta.functions.ts) can make a room or use Play now. Anyone signed in can join a room with its code (the
 * invite is the permission) and plays only that match.
 *
 * Results: each phone reports the final score. Two matching reports settle
 * it. If they differ, or either phone says the score it was sent didn't
 * match the plays it watched, nothing is rated. One report left alone for
 * three minutes stands (the other phone quit).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface JumpMatchView {
  id: string;
  code: string;
  status: "lobby" | "active" | "done" | "expired";
  /** Your seat: 0 = host (runs the downs), 1 = guest. */
  seat: 0 | 1;
  seed: number;
  teams: [number, number | null];
  names: [string, string | null];
  ratings: [number, number | null];
  ranked: boolean;
  open: boolean;
  score: [number, number] | null;
  /** How your ladder points moved (ranked matches that were settled). */
  rated: boolean;
  /** The settings this match is played under (ranked games: always the standard ones). */
  rules: MatchRules;
}

export interface JumpLobbyView {
  admin: boolean;
  /** False until migration 0282 (jump_matches, jump_ladder) has been applied: nothing online can work before that. */
  ready: boolean;
  me: { rating: number; wins: number; losses: number; draws: number };
  top: Array<{ name: string; rating: number; wins: number; losses: number; you: boolean }>;
  /** A room of yours that's still waiting or being played. */
  current: JumpMatchView | null;
}

/** BB Points for online matches (see settle). */
export const JUMP_POINTS = { play: 10, win: 10, perDay: 3 } as const;

/** The tables aren't there yet (the migration hasn't been applied). */
const missingTable = (e: any) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache|could not find the table/i.test(String(e.message ?? "")));
const NOT_SET_UP = "Online isn't set up yet: the new database tables haven't been added. Publish in Lovable so migration 0282 runs, then try again.";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
const teamZ = z.number().int().min(0).max(31);

async function ctx(userId: string) {
  const gs = await import("./games.server");
  const db = await gs.gamesAdmin();
  // Who may make rooms and use Play now: the site admin and the beta testers he has let in. (Before the beta role's
  // migration has run, asking about it just comes back empty.)
  // Once Rebuild is switched live for everyone (rebuild-flag), every signed-in member may.
  const [{ data }, { data: beta }, open] = await Promise.all([
    db.rpc("has_role", { _user_id: userId, _role: "admin" }),
    db.rpc("has_role", { _user_id: userId, _role: "beta" }),
    import("./rebuild-flag.server").then((m) => m.readRebuildPublic()).then((r) => r.enabled).catch(() => false),
  ]);
  return { gs, db, admin: Boolean(data) || Boolean(beta) || open, owner: Boolean(data) };
}

async function ratingsFor(db: any, ids: string[]): Promise<Map<string, any>> {
  const out = new Map<string, any>();
  if (!ids.length) return out;
  const { data } = await db.from("jump_ladder").select("*").in("user_id", ids);
  for (const r of (data ?? []) as any[]) out.set(String(r.user_id), r);
  return out;
}

async function viewOf(gs: any, db: any, row: any, userId: string): Promise<JumpMatchView> {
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
    score: Array.isArray(row.score) && row.score.length === 2 ? [Number(row.score[0]), Number(row.score[1])] : null,
    rated: Boolean(row.rated),
    rules: row.ranked ? DEFAULT_RULES : cleanRules(row.settings),
  };
}

/** Settle a match: the score stands, and a ranked match moves both players on the ladder once. */
async function settle(db: any, row: any, score: [number, number] | null): Promise<any> {
  const winner = !score || score[0] === score[1] ? null : score[0] > score[1] ? row.host : row.guest;
  const rate = Boolean(row.ranked) && !!score && !!row.guest;
  const { data: done } = await db
    .from("jump_matches")
    .update({ status: "done", score, winner, rated: rate, updated_at: new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "active")
    .select("*");
  if (!done?.length) return row;
  // BB Points for a finished match both phones agreed on: a little for playing, a little more for winning,
  // for your first three matches of the day (so it can't be farmed by replaying a friend all night).
  if (score && row.guest) {
    try {
      const { awardOnce } = await import("./points.server");
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      for (const uid of [String(row.host), String(row.guest)]) {
        const { count } = await db.from("jump_matches").select("id", { count: "exact", head: true }).eq("status", "done").not("score", "is", null).gte("updated_at", dayStart.toISOString()).or(`host.eq.${uid},guest.eq.${uid}`);
        if ((count ?? 0) > JUMP_POINTS.perDay) continue;
        const won = winner != null && String(winner) === uid;
        await awardOnce(db, uid, JUMP_POINTS.play + (won ? JUMP_POINTS.win : 0), won ? "Won a football match" : "Played a football match", "jump_match", String(row.id));
      }
    } catch {
      /* points are a bonus: never fail the result over them */
    }
  }
  if (rate && score) {
    const ladder = await ratingsFor(db, [String(row.host), String(row.guest)]);
    const h = ladder.get(String(row.host)) ?? { rating: 1000, wins: 0, losses: 0, draws: 0 };
    const g = ladder.get(String(row.guest)) ?? { rating: 1000, wins: 0, losses: 0, draws: 0 };
    const outcome = score[0] > score[1] ? 1 : score[0] < score[1] ? 0 : 0.5;
    const [hr, gr] = ladderAfter(Number(h.rating), Number(g.rating), outcome);
    const now = new Date().toISOString();
    const line = (id: string, old: any, rating: number, o: number) => ({ user_id: id, rating, wins: Number(old.wins) + (o === 1 ? 1 : 0), losses: Number(old.losses) + (o === 0 ? 1 : 0), draws: Number(old.draws) + (o === 0.5 ? 1 : 0), updated_at: now });
    await db.from("jump_ladder").upsert([line(String(row.host), h, hr, outcome), line(String(row.guest), g, gr, 1 - outcome)], { onConflict: "user_id" });
  }
  return done[0];
}

/** Housekeeping whenever a room is read: stale lobbies close, and a lone report that sat three minutes stands. */
async function tidy(db: any, row: any): Promise<any> {
  const age = (t: string | null | undefined) => (t ? Date.now() - new Date(t).getTime() : 0);
  if (row.status === "lobby" && age(row.created_at) > 30 * 60_000) {
    const { data } = await db.from("jump_matches").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "lobby").select("*");
    return data?.[0] ?? row;
  }
  if (row.status === "active") {
    const reports = Object.values((row.reports ?? {}) as Record<string, { s: [number, number]; at: string; d?: boolean }>);
    if (reports.length === 1 && age(reports[0]?.at) > 3 * 60_000) return settle(db, reports[0]?.d ? { ...row, ranked: false } : row, reports[0]?.s ?? null);
    if (!reports.length && age(row.started_at) > 3 * 3600_000) {
      const { data } = await db.from("jump_matches").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "active").select("*");
      return data?.[0] ?? row;
    }
  }
  return row;
}

export const jumpLobby = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<JumpLobbyView> => {
    const { gs, db, admin } = await ctx(context.userId);
    const [{ data: top }, mine, { data: rooms, error: roomsError }] = await Promise.all([
      db.from("jump_ladder").select("*").order("rating", { ascending: false }).limit(20),
      ratingsFor(db, [context.userId]),
      db.from("jump_matches").select("*").or(`host.eq.${context.userId},guest.eq.${context.userId}`).in("status", ["lobby", "active"]).order("created_at", { ascending: false }).limit(1),
    ]);
    const names = await gs.namesFor(db, ((top ?? []) as any[]).map((r) => String(r.user_id)));
    const me = mine.get(context.userId);
    const row = rooms?.[0] ? await tidy(db, rooms[0]) : null;
    return {
      admin,
      ready: !missingTable(roomsError),
      me: { rating: Number(me?.rating ?? 1000), wins: Number(me?.wins ?? 0), losses: Number(me?.losses ?? 0), draws: Number(me?.draws ?? 0) },
      top: ((top ?? []) as any[]).map((r) => ({ name: names.get(String(r.user_id))?.name ?? "Player", rating: Number(r.rating), wins: Number(r.wins), losses: Number(r.losses), you: String(r.user_id) === context.userId })),
      current: row && (row.status === "lobby" || row.status === "active") ? await viewOf(gs, db, row, context.userId) : null,
    };
  });

/** Make a room (invite a friend with the code) or, with `quick`, take the next open ranked match or wait for one. Site admin only for now. */
export const jumpCreate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ team: teamZ, quick: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }): Promise<JumpMatchView> => {
    const { gs, db, admin, owner } = await ctx(context.userId);
    if (!admin) throw new Error("Online play is being tested. You can join a friend's game with their code.");
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`jump-room:${context.userId}`, 3600, 40))) throw new Error("That's a lot of games. Try again later.");
    const now = new Date().toISOString();
    // One room at a time. If you already have one of this kind waiting, you get that same room back (same code, so
    // an invite you already sent still works); a waiting room of the other kind is closed.
    const { data: waiting } = await db.from("jump_matches").select("*").eq("host", context.userId).eq("status", "lobby").order("created_at", { ascending: false });
    const fresh = ((waiting ?? []) as any[]).find((r) => Boolean(r.open_match) === data.quick && Date.now() - new Date(r.created_at).getTime() < 25 * 60_000);
    if (fresh) {
      if (Number(fresh.host_team) !== data.team) await db.from("jump_matches").update({ host_team: data.team, updated_at: now }).eq("id", fresh.id).eq("status", "lobby");
      return viewOf(gs, db, { ...fresh, host_team: data.team }, context.userId);
    }
    await db.from("jump_matches").update({ status: "expired", updated_at: now }).eq("host", context.userId).eq("status", "lobby");
    if (data.quick) {
      const since = new Date(Date.now() - 10 * 60_000).toISOString();
      const { data: open } = await db.from("jump_matches").select("*").eq("status", "lobby").eq("open_match", true).neq("host", context.userId).gte("created_at", since).order("created_at", { ascending: true }).limit(5);
      for (const row of (open ?? []) as any[]) {
        const { data: claimed } = await db.from("jump_matches").update({ guest: context.userId, guest_team: data.team, status: "active", started_at: now, updated_at: now }).eq("id", row.id).eq("status", "lobby").is("guest", null).select("*");
        if (claimed?.length) return viewOf(gs, db, claimed[0], context.userId);
      }
    }
    for (let i = 0; i < 4; i++) {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] as number;
      const { data: made, error } = await db.from("jump_matches").insert({ code: newCode(), host: context.userId, host_team: data.team, open_match: data.quick, ranked: data.quick, seed }).select("*");
      if (made?.length) return viewOf(gs, db, made[0], context.userId);
      if (missingTable(error)) throw new Error(NOT_SET_UP);
      // The site admin gets the real reason; a tester gets the polite one.
      if (error && !String(error.message ?? "").includes("duplicate")) throw new Error(owner ? `Couldn't make the room: ${String(error.message ?? error.code ?? "unknown error").slice(0, 160)}` : "Couldn't make the room. Try again.");
    }
    throw new Error("Couldn't make the room. Try again.");
  });

/** Join a room with its code. Any signed-in user: the code is the invitation. */
export const jumpJoin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(8), team: teamZ }).parse(d))
  .handler(async ({ data, context }): Promise<JumpMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`jump-join:${context.userId}`, 600, 30))) throw new Error("Too many tries. Wait a few minutes.");
    const { data: row, error: findError } = await db.from("jump_matches").select("*").eq("code", data.code.toUpperCase()).maybeSingle();
    if (missingTable(findError)) throw new Error("Online isn't set up yet. Ask the person who invited you to try again in a bit.");
    if (!row) throw new Error("No game with that code.");
    if (String(row.host) === context.userId || String(row.guest ?? "") === context.userId) return viewOf(gs, db, await tidy(db, row), context.userId);
    let target = row;
    if (row.status === "expired") {
      // The room this code was for got closed, but the same person may have a newer one waiting (they tapped Invite
      // again): that's the game they meant, so the old invite still gets you in.
      const { data: newer } = await db.from("jump_matches").select("*").eq("host", row.host).eq("status", "lobby").eq("open_match", false).is("guest", null).order("created_at", { ascending: false }).limit(1);
      if (!newer?.length) throw new Error("That room was closed. Ask them to invite you again.");
      target = newer[0];
    } else if (row.status !== "lobby" || row.guest) throw new Error(row.status === "done" ? "That game is already over." : "Someone else already joined that game.");
    const now = new Date().toISOString();
    const { data: claimed } = await db.from("jump_matches").update({ guest: context.userId, guest_team: data.team, status: "active", started_at: now, updated_at: now }).eq("id", target.id).eq("status", "lobby").is("guest", null).select("*");
    if (!claimed?.length) throw new Error("Someone else just joined that game.");
    return viewOf(gs, db, claimed[0], context.userId);
  });

export const jumpGet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<JumpMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const { data: row } = await db.from("jump_matches").select("*").eq("id", data.id).maybeSingle();
    if (!row || (String(row.host) !== context.userId && String(row.guest ?? "") !== context.userId)) throw new Error("That game isn't yours.");
    return viewOf(gs, db, await tidy(db, row), context.userId);
  });

/** Your phone's final score ([host, guest]). */
export const jumpReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), score: z.tuple([z.number().int().min(0).max(200), z.number().int().min(0).max(200)]), dispute: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }): Promise<JumpMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const { data: row } = await db.from("jump_matches").select("*").eq("id", data.id).maybeSingle();
    if (!row || (String(row.host) !== context.userId && String(row.guest ?? "") !== context.userId)) throw new Error("That game isn't yours.");
    if (row.status !== "active") return viewOf(gs, db, row, context.userId);
    const reports = { ...((row.reports ?? {}) as Record<string, { s: [number, number]; at: string; d?: boolean }>), [context.userId]: { s: data.score, at: new Date().toISOString(), d: data.dispute } };
    const { data: saved } = await db.from("jump_matches").update({ reports, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "active").select("*");
    let cur = saved?.[0] ?? row;
    const other = reports[String(row.host) === context.userId ? String(row.guest) : String(row.host)];
    if (other) {
      // A phone that watched the score go wrong says so, and then nobody's ladder moves either.
      const same = other.s[0] === data.score[0] && other.s[1] === data.score[1] && !other.d && !data.dispute;
      // Two phones that disagree: nobody's ladder moves.
      cur = same ? await settle(db, cur, data.score) : await settle(db, { ...cur, ranked: false }, null);
    }
    return viewOf(gs, db, cur, context.userId);
  });

/** Close a room that's still waiting, or walk away from one being played (the other phone's report then stands). */
export const jumpLeave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await ctx(context.userId);
    await db.from("jump_matches").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", data.id).eq("host", context.userId).eq("status", "lobby");
    return { ok: true };
  });

/**
 * Send an in-app invite for a room you made: the other person gets the app's own pop-up (and a push if they have
 * those on) that opens straight into the room. Friends and league mates only, the same rule as the other games.
 */
export const jumpInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), user: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { gs, db } = await ctx(context.userId);
    const { data: row } = await db.from("jump_matches").select("*").eq("id", data.id).maybeSingle();
    if (!row || String(row.host) !== context.userId) throw new Error("That room isn't yours.");
    if (row.status !== "lobby") throw new Error("That game already started.");
    if (data.user === context.userId) throw new Error("That's you.");
    const friends: string[] = await gs.friendIds(db, context.userId);
    let ok = friends.includes(data.user);
    if (!ok) for (const l of await gs.leagueIdsOf(db, context.userId)) if ((await gs.leagueMemberIds(db, l.id)).includes(data.user)) ok = true;
    if (!ok) throw new Error("You can invite friends and league mates.");
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`jump-invite:${context.userId}`, 600, 12))) throw new Error("That's a lot of invites. Wait a few minutes.");
    const names = await gs.namesFor(db, [context.userId]);
    const { notify } = await import("./notify.server");
    await notify([data.user], "games", { title: "Football challenge", body: `${names.get(context.userId)?.name ?? "A friend"} wants to play you head to head. Tap to join.`, path: `/rebuild/online?code=${row.code}` });
    return { ok: true };
  });

/** The host changes the settings of a friendly room while it's still waiting. */
export const jumpRules = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), rules: z.record(z.string(), z.unknown()) }).parse(d))
  .handler(async ({ data, context }): Promise<JumpMatchView> => {
    const { gs, db } = await ctx(context.userId);
    const { data: row } = await db.from("jump_matches").select("*").eq("id", data.id).maybeSingle();
    if (!row || String(row.host) !== context.userId) throw new Error("That room isn't yours.");
    if (row.status !== "lobby") throw new Error("The game already started.");
    if (row.ranked) throw new Error("Ranked games use the standard settings.");
    const settings = cleanRules(data.rules);
    const { data: saved, error } = await db.from("jump_matches").update({ settings, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "lobby").select("*");
    if (error && /settings|column|schema cache/i.test(String(error.message ?? ""))) throw new Error("Game settings aren't set up yet. Publish in Lovable so the new database change runs, then try again.");
    if (!saved?.length) throw new Error("Couldn't save the settings. The game may have just started.");
    return viewOf(gs, db, saved[0], context.userId);
  });

