import { pagedQuery } from "@/lib/paged-read";
import { liveStreak } from "./games/rewards";
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DAILY_GAMES, GAME_KEYS, GAME_SPORTS, type GameKey, type GameSport } from "@/lib/games/sports";

/**
 * Games: start a run (the server deals the seed), submit it (replayed and
 * scored on the server before anything is stored, ranked or paid), the home
 * screen summary, leaderboards, Daily Grid rarity and 1v1 duels.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

const sportZ = z.enum(GAME_SPORTS as unknown as [GameSport, ...GameSport[]]);
const gameZ = z.enum(GAME_KEYS as unknown as [GameKey, ...GameKey[]]);

export interface GamesHome {
  level: number;
  levelName: string;
  progress: number;
  streak: number;
  /** The streak is alive but today's daily hasn't been played: it ends at midnight Eastern. */
  streakAtRisk: boolean;
  bestStreak: number;
  badges: string[];
  perfect: Record<string, string>;
  /** Today's finished dailies: sport → game → line. */
  today: Record<string, Record<string, { line: string; score: number }>>;
  recent: Array<{ id: string; sport: GameSport; game: GameKey; mode: string; line: string; score: number; day: string; variant: string }>;
  duelsWaiting: number;
  leagues: Array<{ id: string; name: string }>;
  sound: boolean;
}

export const getGamesHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<GamesHome> => {
    const gs = await import("./games.server");
    const { levelInfoFor } = await import("./points.server");
    const db = await gs.gamesAdmin();
    const day = gs.easternToday();
    const [progress, lvl, todayRuns, recent, duels, leagues] = await Promise.all([
      gs.getProgress(db, context.userId),
      levelInfoFor(db, context.userId).catch(() => null),
      db.from("games_runs").select("sport, game, line, score").eq("user_id", context.userId).eq("mode", "daily").eq("status", "done").eq("day", day),
      db.from("games_runs").select("id, sport, game, mode, line, score, day, variant").eq("user_id", context.userId).eq("status", "done").order("finished_at", { ascending: false }).limit(20),
      db.from("games_duels").select("id, a_user, b_user, actions, status").or(`a_user.eq.${context.userId},b_user.eq.${context.userId}`).in("status", ["waiting", "active"]).limit(50),
      gs.leagueIdsOf(db, context.userId).catch(() => []),
    ]);
    const today: GamesHome["today"] = {};
    for (const r of (todayRuns.data ?? []) as any[]) {
      (today[r.sport] ??= {})[r.game] = { line: String(r.line ?? ""), score: Number(r.score ?? 0) };
    }
    const { duelTurnOf } = await import("./games/duel-turn");
    const waiting = ((duels.data ?? []) as any[]).filter((d) => d.status === "active" && duelTurnOf(d, context.userId)).length;
    const { levelTier } = await import("./points");
    return {
      level: lvl?.level ?? 1,
      levelName: lvl ? levelTier(lvl.level) : "Rookie",
      progress: lvl?.progress ?? 0,
      ...(() => {
        const live = liveStreak(progress.last_day ?? null, day, progress.streak ?? 0);
        return { streak: live.streak, streakAtRisk: live.atRisk };
      })(),
      bestStreak: progress.best_streak ?? 0,
      badges: progress.badges ?? [],
      perfect: progress.perfect ?? {},
      today,
      recent: ((recent.data ?? []) as any[]).map((r) => ({ id: String(r.id), sport: r.sport, game: r.game, mode: String(r.mode), line: String(r.line ?? ""), score: Number(r.score ?? 0), day: String(r.day), variant: String(r.variant ?? "") })),
      duelsWaiting: waiting,
      leagues,
      sound: progress.sound !== false,
    };
  });

export const gamesHomeQuery = () => queryOptions({ queryKey: ["games", "home"], queryFn: () => getGamesHome(), staleTime: 30_000 });

/** Start a run: Daily uses today's shared seed; Unlimited gets a fresh server seed. */
export const beginRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: sportZ, game: gameZ, mode: z.enum(["daily", "unlimited"]), variant: z.string().max(40).default(""), fresh: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const { dailySeed } = await import("./games/rng");
    const db = await gs.gamesAdmin();
    const day = gs.easternToday();
    if (data.mode === "daily" && !DAILY_GAMES.includes(data.game)) throw new Error("That game has no daily.");
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`games-begin:${context.userId}`, 60, 40))) throw new Error("Slow down a little — try again in a minute.");
    if (data.mode === "daily") {
      const { data: existing } = await db.from("games_runs").select("id, seed, status, line, score, detail").eq("user_id", context.userId).eq("game", data.game).eq("sport", data.sport).eq("mode", "daily").eq("day", day).maybeSingle();
      if (existing) return { runId: String(existing.id), seed: Number(existing.seed), day, done: existing.status === "done", line: String(existing.line ?? ""), score: Number(existing.score ?? 0), avoid: [] as number[] };
      const seed = dailySeed(day, data.game, data.sport);
      const { data: row, error } = await db.from("games_runs").insert({ user_id: context.userId, sport: data.sport, game: data.game, mode: "daily", variant: data.variant, day, seed, status: "open" }).select("id").single();
      if (error) throw new Error(error.message);
      return { runId: String(row.id), seed, day, done: false, line: "", score: 0, avoid: [] as number[] };
    }
    // Resume an unfinished Unlimited run of the same game (a refresh or a trip back) unless a new one was asked for.
    if (!data.fresh) {
      const { data: openRun } = await db
        .from("games_runs")
        .select("id, seed")
        .eq("user_id", context.userId)
        .eq("game", data.game)
        .eq("sport", data.sport)
        .eq("mode", "unlimited")
        .eq("variant", data.variant)
        .eq("status", "open")
        .gte("created_at", new Date(Date.now() - 86_400_000).toISOString())
        .order("created_at", { ascending: false })
        .limit(1);
      const hit = (openRun ?? [])[0];
      if (hit) {
        const progress = await gs.getProgress(db, context.userId);
        return { runId: String(hit.id), seed: Number(hit.seed), day, done: false, line: "", score: 0, avoid: data.game === "perfect" ? (progress.recent?.[data.sport] ?? []).slice(0, 50) : [] };
      }
    }
    const seed = gs.cryptoSeed();
    const { data: row, error } = await db.from("games_runs").insert({ user_id: context.userId, sport: data.sport, game: data.game, mode: "unlimited", variant: data.variant, day, seed, status: "open" }).select("id").single();
    if (error) throw new Error(error.message);
    const progress = await gs.getProgress(db, context.userId);
    return { runId: String(row.id), seed, day, done: false, line: "", score: 0, avoid: data.game === "perfect" ? (progress.recent?.[data.sport] ?? []).slice(0, 50) : [] };
  });

/** Submit a finished run. The server replays it from the seed and the choices. */
export const submitRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        runId: z.string().uuid(),
        submission: z.record(z.unknown()),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const raw = JSON.stringify(data.submission);
    if (raw.length > 20_000) throw new Error("That run is too big to check.");
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { data: run } = await db.from("games_runs").select("*").eq("id", data.runId).eq("user_id", context.userId).maybeSingle();
    if (!run) throw new Error("Run not found.");
    if (run.status === "done") return { already: true, line: String(run.line), score: Number(run.score), detail: JSON.stringify(run.detail ?? {}), paid: [] as Array<{ label: string; amount: number }>, streak: null as number | null, newBadges: [] as string[], rank: null as number | null };
    const sub = data.submission as any;
    const sport = run.sport as GameSport;
    const game = run.game as GameKey;
    if (sub.game !== game) throw new Error("That isn't this run's game.");
    // The seed must be the one the server dealt.
    const seed = game === "perfect" || game === "builder" ? Number(sub.config?.seed) : Number(sub.seed);
    if (seed !== Number(run.seed)) throw new Error("That run doesn't match its seed.");
    const { levelInfoFor } = await import("./points.server");
    const lvl = (await levelInfoFor(db, context.userId).catch(() => null))?.level ?? 1;
    const rewards = await import("./games/rewards");
    if (game === "perfect") {
      const mode = String(sub.config?.mode ?? "");
      if (run.mode === "daily" && (mode !== "daily" || sub.config?.era !== "all" || sub.config?.playoffs)) throw new Error("Daily runs use the daily rules.");
      if (run.mode !== "daily" && mode === "daily") throw new Error("That's the daily mode.");
      if (!rewards.modeUnlocked(mode as any, lvl)) throw new Error("That mode isn't unlocked yet.");
      if (sub.config?.extraSkip && !rewards.unlocked("extraSkip", lvl)) throw new Error("The second re-spin unlocks at Level 15.");
      if (sub.config?.sport !== sport) throw new Error("Wrong sport.");
      if (!Array.isArray(sub.actions) || sub.actions.length > 40) throw new Error("That draft doesn't check out.");
    }
    if (game === "builder") {
      if (sub.config?.career && !rewards.unlocked("career", lvl)) throw new Error("Career mode unlocks at Level 10.");
      if (sub.config?.sport !== sport || !Array.isArray(sub.actions) || sub.actions.length > 30) throw new Error("That build doesn't check out.");
    }
    if (game === "rank" && Number(sub.size) === 10) {
      if (run.mode === "daily") throw new Error("The daily is a top 5.");
      if (!rewards.unlocked("rank10", lvl)) throw new Error("Blind Rank 10 unlocks at Level 20.");
    }
    if (run.mode === "daily") {
      if (game === "path" && Number(sub.tier) !== 1) throw new Error("Daily Career Path uses the Starters pool.");
      // Dailies use today's players; runs started before that change (no scope sent) still count.
      if (game === "mystery" && sub.pool !== "current" && sub.pool !== "all") throw new Error("Daily Mystery Player uses today's players.");
      if (sub.scope !== undefined && sub.scope !== "now" && game !== "mystery") throw new Error("Dailies use today's players.");
      if (game === "higher") {
        const { dailyHigherStat } = await import("./games/knowledge");
        if (sub.stat !== dailyHigherStat(sport, Number(run.seed))) throw new Error("Daily Higher or Lower uses today's stat.");
      }
    }
    const index = await gs.serverPack(sport);
    const { scoreSubmission } = await import("./games/verify");
    let scored;
    try {
      scored = scoreSubmission(index, sub);
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : "That run doesn't check out.");
    }
    const variant = game === "perfect" ? String(sub.config?.mode ?? "") : game === "builder" ? String(sub.config?.version ?? "") : game === "higher" ? String(sub.stat ?? "") : String(run.variant ?? "");
    const { data: won } = await db
      .from("games_runs")
      .update({ status: "done", submission: sub, score: scored.score, line: scored.line, detail: scored.detail, variant, finished_at: new Date().toISOString() })
      .eq("id", run.id)
      .eq("status", "open")
      .select("id");
    if (!won?.length) return { already: true, line: scored.line, score: scored.score, detail: JSON.stringify(scored.detail), paid: [] as Array<{ label: string; amount: number }>, streak: null as number | null, newBadges: [] as string[], rank: null as number | null };
    if (game === "grid" && run.mode === "daily") {
      for (const c of (scored.detail["cells"] as Array<{ cell: number; p: number; ok: boolean }>) ?? []) {
        if (c.ok) await db.rpc("games_grid_bump", { _day: run.day, _sport: sport, _v: index.pack.v, _cell: c.cell, _player: c.p });
      }
    }
    if (game === "perfect" && run.mode !== "daily") {
      const { replayRun } = await import("./games/perfect");
      try {
        const st = replayRun(index, sub.config, sub.actions);
        await gs.rememberSpins(db, context.userId, sport, st.dealt);
      } catch {
        /* already verified; remembering spins is best-effort */
      }
    }
    const settled = await gs.settleRun(db, context.userId, { id: String(run.id), sport, game, mode: run.mode, day: String(run.day) }, scored);
    await db.from("games_runs").update({ points: settled.paid.reduce((n, p) => n + p.amount, 0) }).eq("id", run.id);
    let rank: number | null = null;
    if (run.mode === "daily") {
      const { count } = await db.from("games_runs").select("id", { count: "exact", head: true }).eq("game", game).eq("sport", sport).eq("mode", "daily").eq("day", run.day).eq("status", "done").gt("score", scored.score);
      rank = Number(count ?? 0) + 1;
    }
    return { already: false, line: scored.line, score: scored.score, detail: JSON.stringify(scored.detail), paid: settled.paid, streak: settled.streak as number | null, newBadges: settled.newBadges, rank };
  });

export interface BoardRow {
  rank: number;
  userId: string;
  name: string;
  username: string;
  score: number;
  line: string;
  me: boolean;
}

/** Leaderboards: today (the Daily), this week (sum of dailies, 7 days) or all time (best single run). */
export const getLeaderboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ sport: sportZ, game: gameZ, period: z.enum(["today", "week", "all"]), scope: z.string().max(60).default("everyone") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const day = gs.easternToday();
    let members: string[] | null = null;
    if (data.scope === "friends") members = [context.userId, ...(await gs.friendIds(db, context.userId))];
    else if (data.scope.startsWith("league:")) {
      const id = data.scope.slice(7);
      const mine = await gs.leagueIdsOf(db, context.userId);
      if (!mine.some((l) => l.id === id)) throw new Error("Not your league.");
      members = await gs.leagueMemberIds(db, id);
    }
    let q = db.from("games_runs").select("user_id, score, line, day").eq("game", data.game).eq("sport", data.sport).eq("status", "done");
    if (data.period === "today") q = q.eq("mode", "daily").eq("day", day);
    else if (data.period === "week") q = q.eq("mode", "daily").gte("day", gs.easternToday(Date.now() - 6 * 86_400_000));
    if (members) q = q.in("user_id", members.slice(0, 200));
    const { data: rows } = await pagedQuery(q.order("score", { ascending: false }), 2000);
    const best = new Map<string, { score: number; line: string }>();
    for (const r of (rows ?? []) as any[]) {
      const id = String(r.user_id);
      const cur = best.get(id);
      const score = Number(r.score ?? 0);
      if (data.period === "week") best.set(id, { score: (cur?.score ?? 0) + score, line: "" });
      else if (!cur || score > cur.score) best.set(id, { score, line: String(r.line ?? "") });
    }
    const ordered = [...best.entries()].sort((a, b) => b[1].score - a[1].score);
    const names = await gs.namesFor(db, ordered.slice(0, 50).map(([id]) => id).concat([context.userId]));
    const toRow = ([id, v]: [string, { score: number; line: string }], i: number): BoardRow => ({
      rank: i + 1,
      userId: id,
      name: names.get(id)?.name ?? "Player",
      username: names.get(id)?.username ?? "",
      score: Math.round(v.score * 1000) / 1000,
      line: data.period === "week" ? `${Math.round(v.score * 10) / 10}` : v.line,
      me: id === context.userId,
    });
    const top = ordered.slice(0, 50).map(toRow);
    const mineIdx = ordered.findIndex(([id]) => id === context.userId);
    const me = mineIdx >= 0 ? toRow(ordered[mineIdx]!, mineIdx) : null;
    return { rows: top, me, total: ordered.length };
  });

/** How many people used each player in each square of today's Daily Grid. */
export const getGridRarity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: sportZ, day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { PACK_VERSION } = await import("./games/pack");
    const { data: rows } = await pagedQuery(db.from("games_grid_answers").select("cell, player, n").eq("day", data.day).eq("sport", data.sport).eq("pack_version", PACK_VERSION), 5000);
    const cells: Record<string, Record<string, number>> = {};
    const totals: Record<string, number> = {};
    for (const r of (rows ?? []) as any[]) {
      (cells[String(r.cell)] ??= {})[String(r.player)] = Number(r.n);
      totals[String(r.cell)] = (totals[String(r.cell)] ?? 0) + Number(r.n);
    }
    return { cells, totals };
  });

/** Sound on/off for Games (saved to the account). */
export const setGamesSound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    await gs.getProgress(db, context.userId);
    await db.from("games_progress").update({ sound: data.on }).eq("user_id", context.userId);
    return { ok: true };
  });

/** True when you haven't played any of today's dailies yet (the dot on the Games tab). */
export const getGamesDot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gs = await import("./games.server");
    const db = await gs.gamesAdmin();
    const { count, error } = await db.from("games_runs").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("mode", "daily").eq("status", "done").eq("day", gs.easternToday());
    if (error) return false;
    return Number(count ?? 0) === 0;
  });
