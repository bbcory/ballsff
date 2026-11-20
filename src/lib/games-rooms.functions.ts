import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GAME_SPORTS, type GameSport } from "@/lib/games/sports";
import type { SpinAction } from "@/lib/games/spin";
import type { RaceEntry, RaceGame } from "@/lib/games/rooms";

/**
 * Multiplayer Games rooms (table games_rooms): Spin Draft for 2–8 drafters and
 * head-to-head races of Mystery Player, Higher or Lower and Grid. A room is a seed
 * plus a move list; every move is replayed on the server (spin.ts / verify.ts) before
 * it's saved. 2-player rooms start the moment the second player joins; bigger rooms
 * start when the host taps Start (2+ in). Rematch makes a new room for the same people.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

const sportZ = z.enum(GAME_SPORTS as unknown as [GameSport, ...GameSport[]]);
const raceZ = z.enum(["mystery", "higher", "grid", "path", "chain", "match", "rank"]);

export interface RoomConfig {
  /** Race rooms: which game and its fixed variant, so everyone plays the same puzzle. */
  game?: RaceGame | undefined;
  pool?: "all" | undefined;
  stat?: string | undefined;
  scope?: "all" | "now" | undefined;
  /** Career Path difficulty and Blind Rank size, fixed for the room. */
  tier?: 0 | 1 | 2 | undefined;
  size?: 5 | 10 | undefined;
  /** Live 1v1 races are a best-of-three series: one room per round, linked by rematch_id. */
  bestOf?: number | undefined;
  /** Round wins by seat and rounds played before this room's round. */
  wins?: [number, number] | undefined;
  played?: number | undefined;
  /** Counts on the 1v1 ladder (Play now matches for Level 3+). */
  ranked?: boolean | undefined;
  /** The host started alone: their finished run waits for a challenger (24 hours). */
  solo?: boolean | undefined;
  /** A challenger is playing (or played) the host's finished run. Counts at half weight on the ladder. */
  ghost?: boolean | undefined;
  /** When the challenger of a posted run started their clock. */
  joinedAt?: string | undefined;
}

export interface RoomView {
  id: string;
  code: string;
  kind: "spin" | "race" | "showdown";
  sport: GameSport;
  config: RoomConfig;
  seed: number;
  status: "lobby" | "active" | "done" | "expired";
  hostId: string;
  isHost: boolean;
  /** Your seat (null = invited, not joined yet). */
  seat: number | null;
  players: Array<{ id: string; name: string; tier?: string | undefined; tierLabel?: string | undefined }>;
  invited: number;
  /** Made by Play now (open to the next person). */
  quick: boolean;
  maxPlayers: number;
  actions: any[];
  moveCount: number;
  result: any;
  winnerId: string | null;
  rematchId: string | null;
  /** Stat Showdown: a call waiting on you. The caller's card stays on the server until you answer. */
  pendingCall?: { by: number; stat: string } | undefined;
  startedAt: string | null;
  updatedAt: string;
  now: string;
}

function makeCode(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return ((a[0] ?? 0).toString(36) + (a[1] ?? 0).toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

async function names(db: any, ids: string[]) {
  const gs = await import("./games.server");
  return gs.namesFor(db, ids);
}

function toView(row: any, userId: string, nm: Map<string, { name: string }>): RoomView {
  const players = ((row.players ?? []) as string[]).map(String);
  const seat = players.indexOf(userId);
  let actions: any[] = Array.isArray(row.actions) ? row.actions : [];
  let pendingCall: RoomView["pendingCall"];
  if (row.kind === "showdown" && row.status === "active") {
    const last = actions[actions.length - 1];
    if (last?.t === "call" && last.by !== seat) {
      // Face down: the other player sees the stat, never the card.
      pendingCall = { by: Number(last.by), stat: String(last.stat) };
      actions = actions.slice(0, -1);
    }
  }
  return {
    id: String(row.id),
    code: String(row.code),
    kind: row.kind,
    sport: row.sport,
    config: (row.config ?? {}) as RoomConfig,
    seed: Number(row.seed),
    status: row.status,
    hostId: String(row.host),
    isHost: row.host === userId,
    seat: seat >= 0 ? seat : null,
    players: players.map((id) => ({ id, name: nm.get(id)?.name ?? "Player" })),
    invited: ((row.invited ?? []) as string[]).filter((x) => !players.includes(x)).length,
    quick: Boolean(row.open_match),
    maxPlayers: Number(row.max_players),
    actions,
    ...(pendingCall ? { pendingCall } : {}),
    moveCount: Number(row.move_count ?? 0),
    result: row.result ?? null,
    winnerId: row.winner ? String(row.winner) : null,
    rematchId: row.rematch_id ? String(row.rematch_id) : null,
    startedAt: row.started_at ?? null,
    updatedAt: String(row.updated_at),
    now: new Date().toISOString(),
  };
}

async function load(db: any, id: string) {
  const { data } = await db.from("games_rooms").select("*").eq("id", id).maybeSingle();
  return data as any;
}

function canSee(row: any, userId: string) {
  return row && (row.host === userId || (row.players ?? []).includes(userId) || (row.invited ?? []).includes(userId));
}

async function viewOf(db: any, row: any, userId: string): Promise<RoomView> {
  const nm = await names(db, [...new Set([...(row.players ?? []), row.host].map(String))]);
  const view = toView(row, userId, nm);
  if (Number(row.max_players) === 2 && view.players.length) {
    // 1v1: ladder tiers for the match intro and the result.
    const { ladderTiers } = await import("./games-ladder.server");
    const tiers = await ladderTiers(db, view.players.map((p) => p.id));
    view.players = view.players.map((p) => ({ ...p, tier: tiers.get(p.id)?.tier, tierLabel: tiers.get(p.id)?.tierLabel }));
  }
  return view;
}

/** Race rooms close RACE_LIMIT_MS after the start; whoever hasn't finished scores 0. */
async function closeLateRace(db: any, row: any) {
  if (row.kind !== "race" || row.status !== "active" || !row.started_at) return row;
  const { raceLimitMs, RUN_OPEN_MS } = await import("./games/rooms");
  const cfg = (row.config ?? {}) as RoomConfig;
  if (cfg.solo && (row.players ?? []).length === 1) {
    // A posted run waits a day for a challenger, then closes with no result.
    if (Date.now() - new Date(row.started_at).getTime() < RUN_OPEN_MS) return row;
    const { data } = await db.from("games_rooms").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "active").filter("players", "eq", `{${row.players.join(",")}}`).select("*");
    return data?.[0] ?? (await load(db, row.id));
  }
  const from = cfg.ghost && cfg.joinedAt ? cfg.joinedAt : row.started_at;
  if (Date.now() - new Date(from).getTime() < raceLimitMs(cfg)) return row;
  return finishRace(db, row, Array.isArray(row.actions) ? row.actions : []);
}

async function finishRace(db: any, row: any, entries: RaceEntry[]) {
  const { raceResult, seriesAfter } = await import("./games/rooms");
  const players = (row.players as string[]).map(String);
  const cfg = (row.config ?? {}) as RoomConfig;
  const r = raceResult(entries, players.length);
  const roundWinner = r.winner === null ? null : players[r.winner]!;
  const order = r.standings.map((i) => players[i]!);
  // Live 1v1: this room is one round of a best-of-three.
  const series = cfg.bestOf && players.length === 2 && !cfg.ghost ? seriesAfter({ wins: cfg.wins, played: cfg.played }, r.winner) : null;
  const winner = series ? (series.final ? (series.winner === null ? null : players[series.winner]!) : roundWinner) : roundWinner;
  const result = { ...r, order, ...(series ? { series, roundWinner } : {}) };
  const { data } = await db.from("games_rooms").update({ status: "done", actions: entries, move_count: entries.length, result, winner, updated_at: new Date().toISOString() })
    .eq("id", row.id).eq("status", "active").eq("move_count", Number(row.move_count ?? 0)).select("*");
  if (data?.length) {
    if (series && !series.final) await nextRound(db, data[0], series);
    else await settle(db, data[0], winner, series ? (winner ? [winner, ...players.filter((p) => p !== winner)] : players) : order);
  }
  return (await load(db, row.id)) ?? data?.[0];
}

/** Deal the next round of a series: a fresh board for the same two players, started right away. */
async function nextRound(db: any, row: any, series: { wins: [number, number]; played: number }) {
  const gs = await import("./games.server");
  // A few seconds on the clock before it counts, for the round result on both phones.
  const startsAt = new Date(Date.now() + 4_000).toISOString();
  const ins = {
    code: makeCode(), kind: row.kind, sport: row.sport, config: { ...(row.config ?? {}), wins: series.wins, played: series.played }, seed: gs.cryptoSeed(),
    host: row.host, players: row.players, invited: [], max_players: 2, open_match: false, status: "active", started_at: startsAt, rematch_of: row.id,
  };
  const { data: created, error } = await db.from("games_rooms").insert(ins).select("id").single();
  if (error || !created) return;
  await db.from("games_rooms").update({ rematch_id: created.id }).eq("id", row.id);
}

/** Winner's points (shared daily limits with Build-a-Player 1v1), the ladder, and the finish ping. */
async function settle(db: any, row: any, winner: string | null, order: string[]) {
  const gs = await import("./games.server");
  const ladder = await import("./games-ladder.server");
  const players = ((row.players ?? []) as string[]).map(String);
  const cfg = (row.config ?? {}) as RoomConfig;
  const duo = players.length === 2;
  if (winner) await ladder.payWin(db, winner, duo ? players.find((p) => p !== winner) ?? null : null, `room:${row.id}`);
  if (duo && cfg.ranked) {
    const score = winner === null ? 0.5 : winner === players[0] ? 1 : 0;
    const change = await ladder.applyLadder(db, players[0]!, players[1]!, score, cfg.ghost ? 0.5 : 1);
    if (change) await db.from("games_rooms").update({ result: { ...(row.result ?? {}), ladder: change } }).eq("id", row.id);
  }
  const nm = await gs.namesFor(db, order);
  const { notify } = await import("./notify.server");
  const title = row.kind === "spin" ? "Spin Draft finished" : row.kind === "showdown" ? "Stat Showdown finished" : cfg.ghost ? "Your run was played" : "Your race is over";
  for (const id of order) {
    const place = order.indexOf(id) + 1;
    const body = winner === id ? "You won. See the result." : winner ? `${nm.get(winner)?.name ?? "Your rival"} won. You finished #${place}.` : "It ended in a tie.";
    await notify([id], "games", { title, body, path: `/games/room/${row.id}` }).catch(() => undefined);
  }
}

/** Sit down against a finished run that's waiting for a challenger. Null when someone else got there first. */
async function claimRun(db: any, room: any, userId: string) {
  const cfg = (room.config ?? {}) as RoomConfig;
  const { data } = await db.from("games_rooms")
    .update({ players: [...room.players, userId], open_match: false, config: { ...cfg, solo: false, ghost: true, joinedAt: new Date().toISOString() }, updated_at: new Date().toISOString() })
    .eq("id", room.id).eq("status", "active").eq("move_count", 1).filter("players", "eq", `{${room.players.join(",")}}`).select("*");
  const claimed = data?.[0];
  if (claimed) {
    const gs = await import("./games.server");
    const nm = await gs.namesFor(db, [userId]);
    const { notify } = await import("./notify.server");
    await notify([String(room.host)], "games", { title: "Someone's playing your run", body: `${nm.get(userId)?.name ?? "A player"} is trying to beat your score.`, path: `/games/room/${room.id}` }).catch(() => undefined);
  }
  return claimed ?? null;
}

const isOpenRun = (row: any) => row.kind === "race" && row.status === "active" && Boolean(row.config?.solo) && (row.players ?? []).length === 1;

async function startRoom(db: any, row: any) {
  const { data } = await db.from("games_rooms").update({ status: "active", started_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", row.id).eq("status", "lobby").select("*");
  const started = data?.[0];
  if (started) {
    const { notify } = await import("./notify.server");
    const others = (started.players as string[]).filter((p) => p !== started.host);
    if (others.length) await notify(others.map(String), "games", { title: started.kind === "spin" ? "Spin Draft is on" : started.kind === "showdown" ? "Stat Showdown is on" : "Race is on", body: started.kind === "spin" ? "The draft started. Watch for your pick." : started.kind === "showdown" ? "Your cards are dealt. The host calls first." : "Same puzzle, everyone at once. Go.", path: `/games/room/${started.id}` }).catch(() => undefined);
  }
  return started ?? (await load(db, row.id));
}

async function friendOrMate(db: any, me: string, other: string) {
  const gs = await import("./games.server");
  if ((await gs.friendIds(db, me)).includes(other)) return true;
  for (const l of await gs.leagueIdsOf(db, me)) if ((await gs.leagueMemberIds(db, l.id)).includes(other)) return true;
  return false;
}

async function raceConfig(sport: GameSport, game: RaceGame): Promise<RoomConfig> {
  if (game === "mystery") return { game, pool: "all" };
  if (game === "path") return { game, tier: 1, scope: "all" };
  if (game === "rank") return { game, size: 5, scope: "all" };
  if (game === "grid" || game === "chain" || game === "match") return { game, scope: "all" };
  const { statPacks } = await import("./games/knowledge");
  const packs = statPacks(sport);
  return { game, stat: (packs.find((p) => p.fantasy) ?? packs[0])!.key, scope: "all" };
}

/** Make a room: Spin Draft (NFL) or a race of a daily game. Invite people, quick match (2-player), or share the code. */
export const createRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      kind: z.enum(["spin", "race", "showdown"]),
      sport: sportZ.default("nfl"),
      game: raceZ.optional(),
      maxPlayers: z.number().int().min(2).max(8).default(2),
      invite: z.array(z.string().uuid()).max(7).default([]),
      quick: z.boolean().default(false),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`games-room:${context.userId}`, 3600, 40))) throw new Error("That's a lot of games. Try again later.");
    const sport: GameSport = data.kind === "spin" ? "nfl" : data.sport;
    if (data.kind === "race" && !data.game) throw new Error("Pick a game.");
    const config: RoomConfig = data.kind === "race" ? await raceConfig(sport, data.game!) : {};
    // Two live players race a best-of-three; a run played alone or against a posted run stays one round.
    if (data.kind === "race" && data.maxPlayers === 2) config.bestOf = 3;
    if (data.kind === "showdown") data.maxPlayers = 2;
    const quick = data.quick && data.maxPlayers === 2 && data.invite.length === 0;
    if (quick) {
      // Play now counts on the ladder once ranked is unlocked.
      const { levelInfoFor } = await import("./points.server");
      const { unlocked } = await import("./games/rewards");
      const lvl = (await levelInfoFor(db, context.userId).catch(() => null))?.level ?? 1;
      if (unlocked("ranked", lvl)) config.ranked = true;
    }
    if (quick) {
      // Join the oldest open 1v1 of the same game, if anyone's waiting.
      let q = db.from("games_rooms").select("*").eq("status", "lobby").eq("open_match", true).eq("kind", data.kind).eq("sport", sport).eq("max_players", 2).neq("host", context.userId).order("created_at", { ascending: true }).limit(5);
      if (data.kind === "race") q = q.eq("config->>game", data.game!);
      const { data: open } = await q;
      for (const room of (open ?? []) as any[]) {
        if ((room.players ?? []).length !== 1) continue;
        const { data: claimed } = await db.from("games_rooms").update({ players: [...room.players, context.userId], updated_at: new Date().toISOString() }).eq("id", room.id).eq("status", "lobby").eq("move_count", 0).filter("players", "eq", `{${room.players.join(",")}}`).select("*");
        if (claimed?.length) return viewOf(db, await startRoom(db, claimed[0]), context.userId);
      }
      if (data.kind === "race") {
        // Nobody waiting live: play a real player's finished run on the same board.
        const { data: runs } = await db.from("games_rooms").select("*").eq("status", "active").eq("open_match", true).eq("kind", "race").eq("sport", sport).eq("max_players", 2).eq("move_count", 1).eq("config->>game", data.game!).eq("config->>solo", "true").neq("host", context.userId).order("created_at", { ascending: true }).limit(5);
        for (const run of (runs ?? []) as any[]) {
          if (!isOpenRun(run)) continue;
          const claimed = await claimRun(db, run, context.userId);
          if (claimed) return viewOf(db, claimed, context.userId);
        }
      }
    }
    const invite = [...new Set(data.invite.filter((x) => x !== context.userId))].slice(0, data.maxPlayers - 1);
    for (const other of invite) if (!(await friendOrMate(db, context.userId, other))) throw new Error("You can invite friends and league mates.");
    const row = { code: makeCode(), kind: data.kind, sport, config, seed: gs.cryptoSeed(), host: context.userId, players: [context.userId], invited: invite, max_players: data.maxPlayers, open_match: quick, status: "lobby" };
    const { data: ins, error } = await db.from("games_rooms").insert(row).select("*").single();
    if (error) throw new Error(error.message);
    if (invite.length) {
      const nm = await gs.namesFor(db, [context.userId]);
      const { RACE_LABEL } = await import("./games/rooms");
      const what = data.kind === "spin" ? "Spin Draft" : data.kind === "showdown" ? "Stat Showdown" : `${RACE_LABEL[data.game!]}, best of three`;
      const { notify } = await import("./notify.server");
      await notify(invite, "games", { title: data.maxPlayers === 2 ? "1v1 challenge" : "Game invite", body: `${nm.get(context.userId)?.name ?? "A friend"} invited you to ${what}.`, path: `/games/room/${ins.id}` }).catch(() => undefined);
    }
    return viewOf(db, ins, context.userId);
  });

/** Join by code, or by id when you were invited. */
export const joinRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().min(4).max(12).optional(), id: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { data: row } = data.id
      ? await db.from("games_rooms").select("*").eq("id", data.id).maybeSingle()
      : await db.from("games_rooms").select("*").eq("code", (data.code ?? "").toUpperCase()).maybeSingle();
    if (!row) throw new Error("No game with that code.");
    if (data.id && !data.code && !(row.invited ?? []).includes(context.userId) && !(row.players ?? []).includes(context.userId)) throw new Error("Ask for the room code to join.");
    if ((row.players ?? []).includes(context.userId)) return viewOf(db, row, context.userId);
    if (isOpenRun(row)) {
      if (Number(row.move_count ?? 0) < 1) throw new Error("They're still playing their run. Try again in a minute.");
      const claimed = await claimRun(db, row, context.userId);
      if (!claimed) throw new Error("Someone else just took that one.");
      return viewOf(db, claimed, context.userId);
    }
    if (row.status !== "lobby") throw new Error("That game already started.");
    if ((row.players ?? []).length >= row.max_players) throw new Error("That room is full.");
    const next = [...row.players, context.userId];
    const { data: claimed } = await db.from("games_rooms").update({ players: next, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "lobby").filter("players", "eq", `{${row.players.join(",")}}`).select("*");
    if (!claimed?.length) throw new Error("Someone else just joined. Try again.");
    let saved = claimed[0];
    if (next.length >= row.max_players) saved = await startRoom(db, saved);
    else {
      const nm = await gs.namesFor(db, [context.userId]);
      const { notify } = await import("./notify.server");
      await notify([String(row.host)], "games", { title: "Someone joined", body: `${nm.get(context.userId)?.name ?? "A player"} joined your room (${next.length}/${row.max_players}).`, path: `/games/room/${row.id}` }).catch(() => undefined);
    }
    return viewOf(db, saved, context.userId);
  });

export const getRoom = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    let row = await load(db, data.id);
    if (!canSee(row, context.userId)) throw new Error("Game not found.");
    row = await closeLateRace(db, row);
    return viewOf(db, row, context.userId);
  });

export const roomQuery = (id: string) => queryOptions({ queryKey: ["games", "room", id], queryFn: () => getRoom({ data: { id } }), staleTime: 1_500 });

/** Host: start a room of 3+ early (needs 2 people). Or leave a lobby (host leaving closes it). */
export const roomControl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["start", "leave", "solo"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const row = await load(db, data.id);
    if (!canSee(row, context.userId)) throw new Error("Game not found.");
    if (row.status !== "lobby") {
      if (data.action === "solo") return viewOf(db, row, context.userId);
      throw new Error("That game already started.");
    }
    if (data.action === "solo") {
      // Nobody joined: play it now. The finished run waits a day for a challenger.
      if (row.host !== context.userId) throw new Error("Only the host can start.");
      if (row.kind !== "race" || row.max_players !== 2) throw new Error("That game needs another player.");
      if ((row.players ?? []).length !== 1) return viewOf(db, row, context.userId);
      const now = new Date().toISOString();
      const { data: saved } = await db.from("games_rooms").update({ status: "active", started_at: now, updated_at: now, config: { ...(row.config ?? {}), solo: true, bestOf: undefined } })
        .eq("id", row.id).eq("status", "lobby").filter("players", "eq", `{${row.players.join(",")}}`).select("*");
      return viewOf(db, saved?.[0] ?? (await load(db, row.id)), context.userId);
    }
    if (data.action === "start") {
      if (row.host !== context.userId) throw new Error("Only the host can start.");
      if ((row.players ?? []).length < 2) throw new Error("Wait for at least one more player.");
      return viewOf(db, await startRoom(db, row), context.userId);
    }
    if (row.host === context.userId) {
      const { data: saved } = await db.from("games_rooms").update({ status: "expired", updated_at: new Date().toISOString() }).eq("id", row.id).select("*");
      return viewOf(db, saved?.[0] ?? row, context.userId);
    }
    const { data: saved } = await db.from("games_rooms").update({ players: (row.players as string[]).filter((p) => p !== context.userId), invited: (row.invited as string[]).filter((p) => p !== context.userId), updated_at: new Date().toISOString() }).eq("id", row.id).select("*");
    return viewOf(db, saved?.[0] ?? row, context.userId);
  });

const spinActionZ = z.union([
  z.object({ t: z.literal("pick"), row: z.number().int().min(0), slot: z.string().max(6).optional() }),
  z.object({ t: z.literal("respin") }),
  z.object({ t: z.literal("auto") }),
]);

/** A Spin Draft move. `auto` picks for a seat that's been on the clock too long (anyone in the room). */
export const spinMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), at: z.number().int().min(0).max(400), action: spinActionZ }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const row = await load(db, data.id);
    if (!row || !(row.players ?? []).includes(context.userId)) throw new Error("Game not found.");
    if (row.kind !== "spin" || row.status !== "active") throw new Error("This draft isn't live.");
    const moves = (Array.isArray(row.actions) ? row.actions : []) as SpinAction[];
    if (data.at !== moves.length) throw new Error("The draft moved on. Refreshing.");
    const players = (row.players as string[]).map(String);
    const mySeat = players.indexOf(context.userId);
    const index = await gs.serverPack("nfl");
    const spin = await import("./games/spin");
    const state = spin.replaySpin(index, Number(row.seed), players.length, moves);
    let action: SpinAction;
    if (data.action.t === "auto") {
      const { SPIN_NUDGE_MS } = await import("./games/rooms");
      if (state.turn === null || state.turn === mySeat) throw new Error("Make your pick.");
      if (Date.now() - new Date(row.updated_at).getTime() < SPIN_NUDGE_MS) throw new Error("Give them a minute.");
      const opts = spin.pickable(index, state, state.turn);
      if (!opts.length) action = { by: state.turn, t: "respin" };
      else {
        const { makeRng, mixSeed } = await import("./games/rng");
        action = { by: state.turn, t: "pick", row: opts[makeRng(mixSeed(Number(row.seed), `auto:${moves.length}`)).int(opts.length)]! };
      }
    } else if (data.action.t === "pick") action = { by: mySeat, t: "pick", row: data.action.row, slot: data.action.slot as any };
    else action = { by: mySeat, t: "respin" };
    let next: any;
    try { next = spin.applySpin(index, state, action); } catch (e) { throw new Error(e instanceof Error ? e.message : "That move doesn't work."); }
    const all = [...moves, action];
    const patch: Record<string, unknown> = { actions: all, move_count: all.length, updated_at: new Date().toISOString() };
    let winner: string | null = null;
    let order: string[] = [];
    if (next.done) {
      const r = spin.spinResult(index, Number(row.seed), players.length, all);
      winner = r.winner === null ? null : players[r.winner]!;
      order = r.standings.map((i) => players[i]!);
      Object.assign(patch, { status: "done", result: { ...r, order }, winner });
    }
    const { data: saved } = await db.from("games_rooms").update(patch).eq("id", row.id).eq("status", "active").eq("move_count", moves.length).select("*");
    if (!saved?.length) throw new Error("The draft moved on. Refreshing.");
    if (next.done) await settle(db, saved[0], winner, order);
    else if (action.t === "pick" && next.turn !== null && next.turn !== action.by) {
      const { notify } = await import("./notify.server");
      await notify([players[next.turn]!], "games", { title: "You're on the clock", body: `Round ${next.round + 1} of ${spin.SPIN_ROUNDS} in Spin Draft.`, path: `/games/room/${row.id}` }).catch(() => undefined);
    }
    return viewOf(db, saved[0], context.userId);
  });

const showdownActionZ = z.union([
  z.object({ t: z.literal("call"), card: z.number().int().min(0).max(9), stat: z.string().max(24) }),
  z.object({ t: z.literal("answer"), card: z.number().int().min(0).max(9) }),
  z.object({ t: z.literal("auto") }),
]);

/** A Stat Showdown move. `auto` plays for a seat that's been away half a day (either player can tap it). */
export const showdownMove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), at: z.number().int().min(0).max(40), action: showdownActionZ }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const row = await load(db, data.id);
    if (!row || !(row.players ?? []).includes(context.userId)) throw new Error("Game not found.");
    if (row.kind !== "showdown" || row.status !== "active") throw new Error("This match isn't live.");
    const moves = (Array.isArray(row.actions) ? row.actions : []) as any[];
    if (data.at !== moves.length) throw new Error("The match moved on. Refreshing.");
    const players = (row.players as string[]).map(String);
    const mySeat = players.indexOf(context.userId);
    const index = await gs.serverPack(row.sport as GameSport);
    const sd = await import("./games/showdown");
    const state = sd.replayShowdown(index, Number(row.seed), moves);
    let action: any;
    if (data.action.t === "auto") {
      const { SHOWDOWN_NUDGE_MS } = await import("./games/rooms");
      if (state.turn === null || state.turn === mySeat) throw new Error("It's your move.");
      if (Date.now() - new Date(row.updated_at).getTime() < SHOWDOWN_NUDGE_MS) throw new Error("Give them time. You can play for them after 12 hours.");
      action = sd.autoMove(index, state);
      if (!action) throw new Error("Nothing to play.");
    } else action = { by: mySeat, ...data.action };
    const all = [...moves, action];
    let next: any;
    try { next = sd.replayShowdown(index, Number(row.seed), all); } catch (e) { throw new Error(e instanceof Error ? e.message : "That move doesn't work."); }
    const patch: Record<string, unknown> = { actions: all, move_count: all.length, updated_at: new Date().toISOString() };
    let winner: string | null = null;
    if (next.done) {
      winner = next.winner === null ? null : players[next.winner]!;
      Object.assign(patch, { status: "done", result: { ...sd.showdownResult(next), order: winner ? [winner, ...players.filter((p) => p !== winner)] : players }, winner });
    }
    const { data: saved } = await db.from("games_rooms").update(patch).eq("id", row.id).eq("status", "active").eq("move_count", moves.length).select("*");
    if (!saved?.length) throw new Error("The match moved on. Refreshing.");
    if (next.done) await settle(db, saved[0], winner, winner ? [winner, ...players.filter((p) => p !== winner)] : players);
    else if (next.turn !== null && next.turn !== action.by) {
      const { notify } = await import("./notify.server");
      await notify([players[next.turn]!], "games", { title: "Your move", body: next.pending ? "A stat was called on you in Stat Showdown. Pick your card." : "You call the next stat in Stat Showdown.", path: `/games/room/${row.id}` }).catch(() => undefined);
    }
    return viewOf(db, (await load(db, row.id)) ?? saved[0], context.userId);
  });

/** A race finish: the server scores what you did on the room's puzzle (never a number from the phone). */
export const raceSubmit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), submission: z.record(z.string(), z.unknown()) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    let row = await load(db, data.id);
    if (!row || !(row.players ?? []).includes(context.userId)) throw new Error("Game not found.");
    if (row.kind !== "race" || row.status !== "active") throw new Error("This race isn't live.");
    const players = (row.players as string[]).map(String);
    const seat = players.indexOf(context.userId);
    const entries = (Array.isArray(row.actions) ? row.actions : []) as RaceEntry[];
    if (entries.some((e) => e.by === seat)) return viewOf(db, row, context.userId);
    const cfg = (row.config ?? {}) as RoomConfig;
    const sub = data.submission as any;
    if (sub.game !== cfg.game || Number(sub.seed) !== Number(row.seed)) throw new Error("That isn't this room's puzzle.");
    if (cfg.game === "mystery") sub.pool = cfg.pool;
    if (cfg.game === "higher") { sub.stat = cfg.stat; sub.scope = cfg.scope; }
    if (cfg.game === "grid" || cfg.game === "chain" || cfg.game === "match") sub.scope = cfg.scope;
    if (cfg.game === "path") { sub.tier = cfg.tier ?? 1; sub.scope = cfg.scope; }
    if (cfg.game === "rank") { sub.size = cfg.size ?? 5; sub.scope = cfg.scope; }
    if (row.started_at && Date.now() < new Date(row.started_at).getTime() - 500) throw new Error("The round hasn't started yet.");
    const index = await gs.serverPack(row.sport as GameSport);
    const { scoreSubmission } = await import("./games/verify");
    const scored = scoreSubmission(index, sub);
    const clock = cfg.ghost && seat === 1 && cfg.joinedAt ? cfg.joinedAt : (row.started_at ?? row.created_at);
    const ms = Math.max(0, Date.now() - new Date(clock).getTime());
    const all = [...entries, { by: seat, score: scored.score, line: scored.line, ms }];
    if (all.length >= players.length && !(cfg.solo && players.length === 1)) {
      row = await finishRace(db, { ...row, actions: entries }, all);
      return viewOf(db, row, context.userId);
    }
    const { data: saved } = await db.from("games_rooms").update({ actions: all, move_count: all.length, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "active").eq("move_count", entries.length).select("*");
    if (!saved?.length) {
      // Someone finished at the same moment: try once more on the fresh row.
      const fresh = await load(db, row.id);
      const freshEntries = (fresh.actions ?? []) as RaceEntry[];
      if (freshEntries.some((e) => e.by === seat)) return viewOf(db, fresh, context.userId);
      const again = [...freshEntries, { by: seat, score: scored.score, line: scored.line, ms }];
      if (again.length >= ((fresh.players ?? []) as string[]).length && !(fresh.config?.solo && (fresh.players ?? []).length === 1)) return viewOf(db, await finishRace(db, fresh, again), context.userId);
      const { data: s2 } = await db.from("games_rooms").update({ actions: again, move_count: again.length, updated_at: new Date().toISOString() }).eq("id", row.id).eq("move_count", freshEntries.length).select("*");
      return viewOf(db, s2?.[0] ?? fresh, context.userId);
    }
    return viewOf(db, saved[0], context.userId);
  });

/** Rematch: one new room for the same people (the first to ask makes it, the rest join it). */
export const rematchRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const row = await load(db, data.id);
    if (!row || !(row.players ?? []).includes(context.userId)) throw new Error("Game not found.");
    if (row.status !== "done") throw new Error("Finish this one first.");
    if (row.rematch_id) {
      const next = await load(db, row.rematch_id);
      if (next && !(next.players ?? []).includes(context.userId) && next.status === "lobby") {
        const players = [...next.players, context.userId];
        const { data: saved } = await db.from("games_rooms").update({ players, updated_at: new Date().toISOString() }).eq("id", next.id).eq("status", "lobby").select("*");
        let r = saved?.[0] ?? next;
        if (players.length >= r.max_players) r = await startRoom(db, r);
        return viewOf(db, r, context.userId);
      }
      return viewOf(db, next, context.userId);
    }
    const others = (row.players as string[]).filter((p) => p !== context.userId).map(String);
    const ins = { code: makeCode(), kind: row.kind, sport: row.sport, config: { ...(row.config ?? {}), wins: undefined, played: undefined, ghost: undefined, solo: undefined, joinedAt: undefined, ranked: undefined, ...(row.kind === "race" && Number(row.max_players) === 2 ? { bestOf: 3 } : {}) }, seed: gs.cryptoSeed(), host: context.userId, players: [context.userId], invited: others, max_players: row.max_players, open_match: false, status: "lobby", rematch_of: row.id };
    const { data: created, error } = await db.from("games_rooms").insert(ins).select("*").single();
    if (error) throw new Error(error.message);
    const { data: linked } = await db.from("games_rooms").update({ rematch_id: created.id }).eq("id", row.id).is("rematch_id", null).select("id");
    if (!linked?.length) {
      // Someone asked at the same moment: use theirs.
      await db.from("games_rooms").delete().eq("id", created.id);
      const again = await load(db, row.id);
      return viewOf(db, await load(db, again.rematch_id), context.userId);
    }
    const nm = await gs.namesFor(db, [context.userId]);
    const { notify } = await import("./notify.server");
    await notify(others, "games", { title: "Rematch?", body: `${nm.get(context.userId)?.name ?? "Your rival"} wants a rematch.`, path: `/games/room/${created.id}` }).catch(() => undefined);
    return viewOf(db, created, context.userId);
  });

/** Your rooms (recent), invites waiting on you, and your multiplayer record. */
export const myRooms = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const [{ data: mine }, { data: invites }] = await Promise.all([
      db.from("games_rooms").select("*").contains("players", [context.userId]).order("updated_at", { ascending: false }).limit(30),
      db.from("games_rooms").select("*").contains("invited", [context.userId]).eq("status", "lobby").order("updated_at", { ascending: false }).limit(10),
    ]);
    const rows = [...((mine ?? []) as any[]), ...((invites ?? []) as any[]).filter((r) => !(r.players ?? []).includes(context.userId))];
    const nm = await gs.namesFor(db, [...new Set(rows.flatMap((r) => [...(r.players ?? []), r.host]).map(String))]);
    const { ladderOf } = await import("./games-ladder.server");
    const { levelInfoFor } = await import("./points.server");
    const [record, ladder, level] = await Promise.all([recordFor(db, context.userId), ladderOf(db, context.userId), levelInfoFor(db, context.userId).then((l: any) => Number(l?.level ?? 1)).catch(() => 1)]);
    return { rooms: rows.map((r) => toView(r, context.userId, nm)), record, ladder, level };
  });

export const myRoomsQuery = () => queryOptions({ queryKey: ["games", "rooms"], queryFn: () => myRooms(), staleTime: 10_000 });

async function recordFor(db: any, userId: string) {
  const { gamesRecord } = await import("./games/rooms");
  const [{ data: rooms }, { data: duels }] = await Promise.all([
    db.from("games_rooms").select("players, status, winner, result, kind").contains("players", [userId]).eq("status", "done").order("updated_at", { ascending: false }).limit(400),
    db.from("games_duels").select("a_user, b_user, winner, status").or(`a_user.eq.${userId},b_user.eq.${userId}`).eq("status", "done").order("updated_at", { ascending: false }).limit(400),
  ]);
  const rec = gamesRecord(
    userId,
    ((rooms ?? []) as any[]).map((r) => ({ players: (r.players ?? []).map(String), status: r.status, winner: r.winner ? String(r.winner) : null, order: r.result?.order, kind: r.kind, midSeries: Boolean(r.result?.series && !r.result.series.final) })),
    ((duels ?? []) as any[]).filter((d) => d.b_user && d.winner).map((d) => {
      const side = d.a_user === userId ? "a" : "b";
      return { rival: String(side === "a" ? d.b_user : d.a_user), result: d.winner === side ? ("W" as const) : ("L" as const) };
    }),
  );
  const nm = await (await import("./games.server")).namesFor(db, rec.rivals.map((r) => r.id));
  return { ...rec, rivals: rec.rivals.map((r) => ({ ...r, name: nm.get(r.id)?.name ?? "Player" })) };
}

/** Someone's multiplayer record (their profile). */
export const gamesRecordOf = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const r = await recordFor(db, data.userId);
    return { wins: r.wins, losses: r.losses, ties: r.ties, rooms: r.rooms, streak: r.streak };
  });
