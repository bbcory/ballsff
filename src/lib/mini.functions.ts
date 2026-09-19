/**
 * Mini Games server functions.
 *
 * Every entry point checks the signed-in user, then hands point movement to
 * the database engine. Entry fees and payouts always write a ledger row.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SportKey } from "./sports-config";
import type { MiniGame } from "./mini-config";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

async function wallet(userId: string) {
  const db = await admin();
  const { data } = await db.rpc("predict_wallet", { _uid: userId });
  const row = data as any;
  return {
    balance: Number(row?.balance ?? 0),
    lifetimeEarned: Number(row?.lifetime_earned ?? 0),
    ageAck: Boolean(row?.age_ack),
  };
}

/** Player names on any roster this user owns, lowercased for matching. */
async function rosterNames(userId: string): Promise<string[]> {
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id").eq("owner_user_id", userId);
  const ids = (teams ?? []).map((t) => t.id);
  if (!ids.length) return [];
  const { data: spots } = await db.from("roster_spots").select("player_id").in("team_id", ids).limit(400);
  const playerIds = (spots ?? []).map((s) => s.player_id);
  if (!playerIds.length) return [];
  const { data: players } = await db.from("nfl_players").select("full_name").in("id", playerIds).limit(400);
  return (players ?? []).map((p) => String(p.full_name ?? "").toLowerCase()).filter(Boolean);
}

export interface MiniRunRow {
  id: string;
  game: string;
  runDate: string;
  status: string;
  correct: number;
  total: number;
  ptsDelta: number;
  paid: number;
  capped: boolean;
  entryFee: number;
  streakAfter: number | null;
  lockAt: string | null;
  prompt: any;
  answers: string[];
}

function runShape(r: any): MiniRunRow {
  return {
    id: r.id,
    game: r.game_type,
    runDate: r.run_date,
    status: r.status,
    correct: Number(r.correct ?? 0),
    total: Number(r.total ?? 0),
    ptsDelta: Number(r.pts_delta ?? 0),
    paid: Number(r.paid ?? 0),
    capped: Boolean(r.capped),
    entryFee: Number(r.entry_fee ?? 0),
    streakAfter: r.streak_after ?? null,
    lockAt: r.lock_at ?? null,
    prompt: (r.prompt ?? {}) as any,
    answers: (r.answers ?? []) as string[],
  };
}

/** Everything the hub screen needs in one call. */
export const getMiniHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { data: today } = await db.rpc("predict_today");
    const day = String(today ?? "");

    const [{ data: daily }, { data: meta }, { data: runs }, { data: recent }] = await Promise.all([
      db.from("predict_mini_daily").select("game_type, entries_used").eq("user_id", context.userId).eq("run_date", day),
      db.from("predict_mini_meta").select("*").eq("user_id", context.userId).maybeSingle(),
      db
        .from("predict_mini_runs")
        .select("*")
        .eq("user_id", context.userId)
        .in("status", ["open", "pending"])
        .order("created_at", { ascending: false })
        .limit(6),
      db
        .from("predict_mini_runs")
        .select("*")
        .eq("user_id", context.userId)
        .eq("status", "graded")
        .order("graded_at", { ascending: false })
        .limit(6),
    ]);

    const used: Record<string, number> = {};
    for (const d of daily ?? []) used[d.game_type] = Number(d.entries_used ?? 0);

    // Which sports actually have something on today.
    const { data: games } = await db
      .from("sport_games")
      .select("sport, status, start_time")
      .in("status", ["pre", "in"])
      .gte("start_time", new Date(Date.now() - 3 * 3600_000).toISOString())
      .lte("start_time", new Date(Date.now() + 30 * 3600_000).toISOString())
      .limit(200);
    const liveSports = [...new Set((games ?? []).map((g) => g.sport))];

    const streakAlive = Number((meta as any)?.streak_game_count ?? 0);
    const playedStreakToday = (used["streak"] ?? 0) > 0;
    const featured: MiniGame =
      streakAlive > 0 && !playedStreakToday
        ? "streak"
        : (games ?? []).some((g) => g.status === "in")
          ? "drive"
          : liveSports.length
            ? "quick_snap"
            : "hot_take";

    return {
      today: day,
      used,
      featured,
      liveSports,
      playStreak: Number((meta as any)?.play_streak_days ?? 0),
      streakCount: streakAlive,
      streakBest: Number((meta as any)?.streak_game_best ?? 0),
      streakPlayedToday: playedStreakToday,
      active: (runs ?? []).map(runShape),
      recent: (recent ?? []).map(runShape),
      wallet: await wallet(context.userId),
    };
  });

/** Takes the entry fee and builds the questions for one run. */
export const startMiniRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { game: MiniGame; sport: SportKey; externalId?: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const mod = await import("./mini.server");
    const fee = mod.MINI_FEES[data.game];
    const names = data.game === "quick_snap" || data.game === "start_sit" ? await rosterNames(context.userId) : [];

    let prompt: unknown = {};
    let lockAt: string | null = null;
    let total = 1;

    if (data.game === "quick_snap") {
      const built = await mod.buildQuickSnap(data.sport, names);
      if (!built) throw new Error("Not enough open questions on that slate yet.");
      prompt = built;
      lockAt = built.lockAt;
      total = 4;
    } else if (data.game === "start_sit") {
      const { data: prior } = await db
        .from("predict_mini_runs")
        .select("prompt")
        .eq("user_id", context.userId)
        .eq("game_type", "start_sit")
        .gte("run_date", new Date().toISOString().slice(0, 10))
        .limit(20);
      const usedPairs = (prior ?? []).map((p) => String((p.prompt as any)?.pairKey ?? ""));
      const built = await mod.buildStartSit(data.sport, names, usedPairs);
      if (!built) throw new Error("No fresh matchup left on tonight's slate.");
      prompt = built;
      lockAt = built.lockAt;
      total = 1;
    } else if (data.game === "drive") {
      const built = await mod.buildDrive(data.sport, data.externalId);
      if (!built) throw new Error("No upcoming game to run a Drive on.");
      prompt = built;
      lockAt = built.lockAt;
      total = 3;
    } else if (data.game === "streak") {
      const { data: already } = await db
        .from("predict_mini_runs")
        .select("id")
        .eq("user_id", context.userId)
        .eq("game_type", "streak")
        .eq("run_date", String((await db.rpc("predict_today")).data))
        .maybeSingle();
      if (already) throw new Error("Today's Streak pick is already locked.");
      const built = await mod.buildStreak(data.sport);
      if (!built) throw new Error("Nothing on the board to pick yet.");
      prompt = built;
      lockAt = built.lockAt;
      total = 1;
    } else {
      prompt = { questions: await mod.buildHotTake() };
      total = 5;
    }

    const { error: enterErr } = await db.rpc("mini_enter", {
      _uid: context.userId,
      _game: data.game,
      _fee: fee,
    });
    if (enterErr) {
      if (String(enterErr.message).includes("DAILY_LIMIT")) {
        throw new Error("That's 15 today. Come back tomorrow.");
      }
      const bank = await wallet(context.userId);
      if (bank.balance < fee) {
        throw new Error(`You need ${fee - bank.balance} more pts to play this one.`);
      }
      throw new Error(`Couldn't start that one: ${enterErr.message}`);
    }

    const { data: run, error } = await db
      .from("predict_mini_runs")
      .insert({
        user_id: context.userId,
        game_type: data.game,
        entry_fee: fee,
        prompt: prompt as never,
        total,
        lock_at: lockAt,
        status: "open",
      })
      .select("*")
      .single();
    if (error) throw error;

    return { run: runShape(run), wallet: await wallet(context.userId) };
  });

/** Locks answers in. Hot Take grades instantly; the rest wait on results. */
export const submitMiniRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { runId: string; answers: string[] }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: run } = await db
      .from("predict_mini_runs")
      .select("*")
      .eq("id", data.runId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!run || run.status !== "open") throw new Error("That one is already locked in.");

    await db
      .from("predict_mini_runs")
      .update({ answers: data.answers as never, status: "pending", locked_at: new Date().toISOString() })
      .eq("id", run.id);

    if (run.game_type === "hot_take") {
      const questions = ((run.prompt as any).questions ?? []) as { answer: number }[];
      let correct = 0;
      questions.forEach((q, i) => {
        if (String(q.answer) === data.answers[i]) correct += 1;
      });
      await db.rpc("mini_settle", { _run: run.id, _correct: correct, _survived: questions.length });
      const { data: graded } = await db.from("predict_mini_runs").select("*").eq("id", run.id).maybeSingle();
      return { instant: true, run: runShape(graded), wallet: await wallet(context.userId) };
    }

    return { instant: false, run: runShape({ ...run, status: "pending" }), wallet: await wallet(context.userId) };
  });

export const getMiniHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { data } = await db
      .from("predict_mini_runs")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(40);
    return (data ?? []).map(runShape);
  });

export interface MiniLeaderRow {
  userId: string;
  name: string;
  net: number;
  entries: number;
  me: boolean;
}

/** Weekly net mini game points among the user's league mates. */
export const getMiniBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId?: string | undefined }) => d)
  .handler(async ({ data, context }): Promise<MiniLeaderRow[]> => {
    const db = await admin();
    let ids: string[] = [];
    if (data.leagueId) {
      const { data: members } = await db.from("league_members").select("user_id").eq("league_id", data.leagueId);
      ids = (members ?? []).map((m) => m.user_id);
    } else {
      const { data: mine } = await db.from("league_members").select("league_id").eq("user_id", context.userId);
      const leagueIds = (mine ?? []).map((m) => m.league_id);
      if (leagueIds.length) {
        const { data: members } = await db.from("league_members").select("user_id").in("league_id", leagueIds);
        ids = [...new Set((members ?? []).map((m) => m.user_id))];
      }
    }
    if (!ids.includes(context.userId)) ids.push(context.userId);

    const since = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const { data: runs } = await db
      .from("predict_mini_runs")
      .select("user_id, pts_delta, status")
      .in("user_id", ids)
      .gte("run_date", since)
      .eq("status", "graded")
      .limit(2000);

    const tally = new Map<string, { net: number; entries: number }>();
    for (const r of runs ?? []) {
      const t = tally.get(r.user_id) ?? { net: 0, entries: 0 };
      t.net += Number(r.pts_delta ?? 0);
      t.entries += 1;
      tally.set(r.user_id, t);
    }
    const { data: profiles } = await db.from("profiles").select("user_id, username, display_name").in("user_id", ids);

    return [...tally.entries()]
      .filter(([, t]) => t.entries >= 1)
      .sort((a, b) => b[1].net - a[1].net)
      .slice(0, 25)
      .map(([id, t]) => {
        const p = (profiles ?? []).find((x) => x.user_id === id);
        return {
          userId: id,
          name: p?.display_name || p?.username || "Player",
          net: t.net,
          entries: t.entries,
          me: id === context.userId,
        };
      });
  });
