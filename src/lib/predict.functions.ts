/**
 * Predict server functions.
 *
 * Every entry point verifies the signed-in user first, then hands the work to
 * the database engine. Points are never adjusted anywhere else.
 */

import { pagedQuery } from "@/lib/paged-read";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SportKey } from "./sports-config";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The site-admin switch hides Predict screens; this enforces it on the server too. */
async function requirePredictOn() {
  const { predictEnabledServer } = await import("./predict-flag.functions");
  if (!(await predictEnabledServer())) throw new Error("Predict is turned off.");
}

export interface Wallet {
  balance: number;
  lifetimeEarned: number;
  ageAck: boolean;
  onboarded: boolean;
  checkinStreak: number;
  lastCheckin: string | null;
  dailyEarned: number;
  freeStreak: number;
  playStreak: number;
  bestFreeStreak: number;
  bestPlayStreak: number;
  today: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function walletShape(row: any, today: string): Wallet {
  return {
    balance: Number(row?.balance ?? 0),
    lifetimeEarned: Number(row?.lifetime_earned ?? 0),
    ageAck: Boolean(row?.age_ack),
    onboarded: Boolean(row?.onboarded),
    checkinStreak: Number(row?.checkin_streak ?? 0),
    lastCheckin: row?.last_checkin_date ?? null,
    dailyEarned: Number(row?.daily_earned ?? 0),
    freeStreak: Number(row?.free_streak ?? 0),
    playStreak: Number(row?.play_streak ?? 0),
    bestFreeStreak: Number(row?.best_free_streak ?? 0),
    bestPlayStreak: Number(row?.best_play_streak ?? 0),
    today,
  };
}

async function loadWallet(userId: string): Promise<Wallet> {
  const db = await admin();
  const { data, error } = await db.rpc("predict_wallet", { _uid: userId });
  if (error) throw error;
  const { data: today } = await db.rpc("predict_today");
  return walletShape(data, String(today ?? ""));
}

export interface MarketRow {
  id: string;
  sport: string;
  gameKey: string;
  kind: string;
  title: string;
  subtitle: string;
  playerId: string;
  playerName: string;
  line: number | null;
  sideA: string;
  sideB: string;
  sideAKey: string;
  sideBKey: string;
  multA: number;
  multB: number;
  lockAt: string;
  status: string;
  resultSide: string;
  settleValue: number | null;
  myPick: { side: string; mode: string; stake: number; result: string; pts: number } | null;
}

export interface SlateGame {
  key: string;
  sport: string;
  startTime: string;
  home: { code: string; name: string; logo: string; score: number };
  away: { code: string; name: string; logo: string; score: number };
  status: string;
  markets: MarketRow[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function marketShape(m: any, pick: any): MarketRow {
  return {
    id: m.id,
    sport: m.sport,
    gameKey: m.external_game_id,
    kind: m.kind,
    title: m.title,
    subtitle: m.subtitle,
    playerId: m.player_id,
    playerName: m.player_name,
    line: m.line === null ? null : Number(m.line),
    sideA: m.side_a,
    sideB: m.side_b,
    sideAKey: m.side_a_key,
    sideBKey: m.side_b_key,
    multA: Number(m.mult_a),
    multB: Number(m.mult_b),
    lockAt: m.lock_at,
    status: m.status,
    resultSide: m.result_side ?? "",
    settleValue: m.settle_value === null || m.settle_value === undefined ? null : Number(m.settle_value),
    myPick: pick
      ? {
          // Picks are stored as "a"/"b"; screens compare against the side keys.
          side: pick.side === "b" ? m.side_b_key : m.side_a_key,
          mode: pick.mode,
          stake: Number(pick.stake ?? 0),
          result: pick.result ?? "",
          pts: Number(pick.pts_delta ?? 0),
        }
      : null,
  };
}

/** Wallet plus the day's board for one sport. */
export const getPredictBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: SportKey }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    const { syncSlate } = await import("./predict.server");
    try {
      await syncSlate(data.sport);
    } catch {
      /* the board still renders from whatever is already posted */
    }

    const { data: markets } = await db
      .from("predict_markets")
      .select("*")
      .eq("sport", data.sport)
      .in("status", ["open", "locked"])
      .order("lock_at", { ascending: true })
      .limit(160);

    const ids = (markets ?? []).map((m) => m.id);
    const { data: picks } = ids.length
      ? await db.from("predict_picks").select("*").eq("user_id", context.userId).in("market_id", ids)
      : { data: [] as any[] };
    const pickBy = new Map((picks ?? []).map((p) => [p.market_id, p]));

    const gameKeys = [...new Set((markets ?? []).map((m) => m.external_game_id))];
    const { data: games } = gameKeys.length
      ? await db
          .from("sport_games")
          .select(
            "external_id, start_time, status, home_code, home_name, home_logo, home_score, away_code, away_name, away_logo, away_score",
          )
          .eq("sport", data.sport)
          .in("external_id", gameKeys)
      : { data: [] as any[] };

    const byGame = new Map<string, SlateGame>();
    for (const g of games ?? []) {
      byGame.set(g.external_id, {
        key: g.external_id,
        sport: data.sport,
        startTime: g.start_time,
        status: g.status,
        home: { code: g.home_code, name: g.home_name, logo: g.home_logo ?? "", score: Number(g.home_score ?? 0) },
        away: { code: g.away_code, name: g.away_name, logo: g.away_logo ?? "", score: Number(g.away_score ?? 0) },
        markets: [],
      });
    }
    for (const m of markets ?? []) {
      const game = byGame.get(m.external_game_id);
      if (!game) continue;
      game.markets.push(marketShape(m, pickBy.get(m.id)));
    }

    const slate = [...byGame.values()]
      .filter((g) => g.markets.length)
      .sort((a, b) => (a.startTime < b.startTime ? -1 : 1));

    return { wallet: await loadWallet(context.userId), slate };
  });

export const getWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    return loadWallet(context.userId);
  });

/** One-time age acknowledgement, remembered on the account. */
export const ackPredictAge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    const db = await admin();
    await db.rpc("predict_wallet", { _uid: context.userId });
    await db
      .from("predict_wallets")
      .update({ age_ack: true, onboarded: true })
      .eq("user_id", context.userId);
    return loadWallet(context.userId);
  });

/** Daily check-in. Returns the points paid and the new wallet. */
export const claimCheckin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data, error } = await db.rpc("predict_checkin", { _uid: context.userId });
    if (error) throw error;
    const paid = Number((data as { paid?: number } | null)?.paid ?? 0);
    return { paid, wallet: await loadWallet(context.userId) };
  });

export const placePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { marketId: string; mode: "free" | "play"; side: string; stake?: number }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    // The board hands back side keys ("over", "away", …) but picks are stored
    // as the market's A/B slot, which is also what grading compares against.
    const { data: market } = await db
      .from("predict_markets")
      .select("side_a_key, side_b_key")
      .eq("id", data.marketId)
      .maybeSingle();
    if (!market) throw new Error("That one is no longer on the board.");
    const slot =
      data.side === "a" || data.side === "b"
        ? data.side
        : data.side === market.side_b_key
          ? "b"
          : data.side === market.side_a_key
            ? "a"
            : "";
    if (!slot) throw new Error("Pick a side first.");

    const { error } = await db.rpc("predict_place_pick", {
      _uid: context.userId,
      _market: data.marketId,
      _mode: data.mode,
      _side: slot,
      _stake: data.stake ?? 0,
      _boost: 1,
    });
    if (error) {
      const msg = String(error.message ?? "");
      if (msg.includes("NOT_ENOUGH_POINTS")) throw new Error("Not enough points for that play.");
      if (msg.includes("LOCKED")) throw new Error("That one is locked.");
      if (msg.includes("ALREADY")) throw new Error("You already made this pick.");
      if (msg.includes("BAD_STAKE") || msg.includes("MIN_STAKE")) throw new Error("Minimum play is 25 points.");
      if (msg.includes("STAKE_TOO_BIG") || msg.includes("MAX_STAKE"))
        throw new Error("That's over your max play.");
      if (msg.includes("NO_MARKET")) throw new Error("That one is no longer on the board.");
      throw new Error("Couldn't lock that in. Try again.");
    }
    return loadWallet(context.userId);
  });

export interface PickRow {
  id: string;
  sport: string;
  kind: string;
  mode: string;
  title: string;
  subtitle: string;
  sideLabel: string;
  stake: number;
  multiplier: number;
  potential: number;
  status: string;
  result: string;
  pts: number;
  lockAt: string;
  settleValue: number | null;
  createdAt: string;
}

export const getMyPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { filter?: "open" | "graded" | "all" }) => d)
  .handler(async ({ data, context }): Promise<PickRow[]> => {
    await requirePredictOn();
    const db = await admin();
    let q = db
      .from("predict_picks")
      .select("*, predict_markets(title, subtitle, lock_at, settle_value)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(120);
    if (data.filter === "open") q = q.eq("status", "open");
    if (data.filter === "graded") q = q.eq("status", "graded");
    const { data: rows } = await q;
    return (rows ?? []).map((p: any) => ({
      id: p.id,
      sport: p.sport,
      kind: p.kind,
      mode: p.mode,
      title: p.predict_markets?.title ?? "",
      subtitle: p.predict_markets?.subtitle ?? "",
      sideLabel: p.side_label,
      stake: Number(p.stake ?? 0),
      multiplier: Number(p.multiplier ?? 0),
      potential: Number(p.potential_return ?? 0),
      status: p.status,
      result: p.result ?? "",
      pts: Number(p.pts_delta ?? 0),
      lockAt: p.predict_markets?.lock_at ?? "",
      settleValue:
        p.predict_markets?.settle_value === null || p.predict_markets?.settle_value === undefined
          ? null
          : Number(p.predict_markets.settle_value),
      createdAt: p.created_at,
    }));
  });

export interface AccuracySplit {
  graded: number;
  wins: number;
  pct: number;
}

/** Record, Sharp Score and recent form. */
export const getAccuracy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    const db = await admin();
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data: rows } = await db
      .from("predict_picks")
      .select("mode, result, kind, sport, pts_delta, created_at")
      .eq("user_id", context.userId)
      .eq("status", "graded")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500);

    const list = (rows ?? []).filter((r) => r.result === "win" || r.result === "loss");
    const split = (mode?: string): AccuracySplit => {
      const sub = mode ? list.filter((r) => r.mode === mode) : list;
      const wins = sub.filter((r) => r.result === "win").length;
      return { graded: sub.length, wins, pct: sub.length ? Math.round((wins / sub.length) * 100) : 0 };
    };

    const bySport: Record<string, AccuracySplit> = {};
    for (const r of list) {
      const s = bySport[r.sport] ?? { graded: 0, wins: 0, pct: 0 };
      s.graded += 1;
      if (r.result === "win") s.wins += 1;
      s.pct = Math.round((s.wins / s.graded) * 100);
      bySport[r.sport] = s;
    }

    const all = split();
    const net = list.reduce((sum, r) => sum + Number(r.pts_delta ?? 0), 0);
    const building = all.graded < 8;
    const sharp = building
      ? null
      : Math.max(0, Math.min(100, Math.round(all.pct * 1.1 + Math.min(20, list.length / 5) + (net > 0 ? 8 : -8))));

    return {
      free: split("free"),
      play: split("play"),
      all,
      bySport,
      net,
      building,
      sharp,
      recent: list.slice(0, 12).map((r) => r.result),
      wallet: await loadWallet(context.userId),
    };
  });

export interface LeaderRow {
  userId: string;
  name: string;
  avatar: string | null;
  points: number;
  wins: number;
  graded: number;
  pct: number;
  me: boolean;
}

/** Site, league or friends board over a window of days. */
export const getPredictLeaders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { scope: "site" | "league" | "friends"; leagueId?: string; days?: number }) => d)
  .handler(async ({ data, context }): Promise<LeaderRow[]> => {
    await requirePredictOn();
    const db = await admin();
    const days = data.days ?? 7;
    const since = new Date(Date.now() - days * 86_400_000).toISOString();

    let userIds: string[] | null = null;
    if (data.scope === "league" && data.leagueId) {
      const { data: members } = await db
        .from("league_members")
        .select("user_id")
        .eq("league_id", data.leagueId)
        .eq("hidden", false);
      userIds = (members ?? []).map((m) => m.user_id);
    } else if (data.scope === "friends") {
      const { data: mine } = await db.from("user_follows").select("followed_id").eq("follower_id", context.userId);
      const ids = (mine ?? []).map((r: any) => r.followed_id);
      const { data: back } = ids.length
        ? await db.from("user_follows").select("follower_id").eq("followed_id", context.userId).in("follower_id", ids)
        : { data: [] as any[] };
      userIds = [...new Set([...(back ?? []).map((r) => r.follower_id), context.userId])];
    }

    let q = pagedQuery(db
      .from("predict_picks")
      .select("user_id, result, pts_delta")
      .eq("status", "graded")
      .gte("created_at", since), 5000);
    if (userIds) {
      if (!userIds.length) return [];
      q = q.in("user_id", userIds);
    }
    const { data: picks } = await q;

    const tally = new Map<string, { points: number; wins: number; graded: number }>();
    for (const p of picks ?? []) {
      const t = tally.get(p.user_id) ?? { points: 0, wins: 0, graded: 0 };
      t.points += Number(p.pts_delta ?? 0);
      if (p.result === "win") t.wins += 1;
      if (p.result === "win" || p.result === "loss") t.graded += 1;
      tally.set(p.user_id, t);
    }

    const top = [...tally.entries()].sort((a, b) => b[1].points - a[1].points).slice(0, 50);
    const ids = top.map(([id]) => id);
    const { data: profiles } = ids.length
      ? await db.from("profiles").select("id, display_name, username, avatar_path").in("id", ids)
      : { data: [] as any[] };
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

    return top.map(([id, t]) => {
      const p = byId.get(id);
      return {
        userId: id,
        name: p?.display_name || p?.username || "Player",
        avatar: p?.avatar_path ?? null,
        points: t.points,
        wins: t.wins,
        graded: t.graded,
        pct: t.graded ? Math.round((t.wins / t.graded) * 100) : 0,
        me: id === context.userId,
      };
    });
  });

/* ------------------------------------------------------------ mini games */

export const startMiniGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { game: "quick_snap" | "drive" | "hot_take"; sport: SportKey }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    const mod = await import("./predict.server");
    const fee = mod.MINI_FEES[data.game];

    const { data: today } = await db.rpc("predict_today");
    const { count } = await db
      .from("predict_mini_runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .eq("game_type", data.game)
      .eq("run_date", String(today));
    if ((count ?? 0) >= 5) throw new Error("You've played that one enough today. Come back tomorrow.");

    let prompt: unknown;
    let lockAt: string | null = null;
    if (data.game === "quick_snap") {
      const built = await mod.buildQuickSnap(data.sport);
      if (!built) throw new Error("Not enough open questions right now.");
      prompt = built;
      lockAt = built.lockAt;
    } else if (data.game === "drive") {
      const built = await mod.buildDrive(data.sport);
      if (!built) throw new Error("No upcoming game to run a Drive on.");
      prompt = built;
      lockAt = built.lockAt;
    } else {
      prompt = { questions: await mod.buildHotTake() };
    }

    const { error: spendErr } = await db.rpc("predict_spend", {
      _uid: context.userId,
      _amount: fee,
      _reason: `mini_${data.game}`,
      _ref_type: "mini",
    });
    if (spendErr) throw new Error("Not enough points to enter.");

    const { data: run, error } = await db
      .from("predict_mini_runs")
      .insert({
        user_id: context.userId,
        game_type: data.game,
        run_date: String(today),
        entry_fee: fee,
        prompt: prompt as never,
        total: data.game === "hot_take" ? 5 : data.game === "drive" ? 3 : 4,
        lock_at: lockAt,
        status: "open",
      })
      .select("id, prompt, total, game_type")
      .single();
    if (error) throw error;
    return { run, wallet: await loadWallet(context.userId) };
  });

export const submitMiniGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { runId: string; answers: string[] }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data: run } = await db
      .from("predict_mini_runs")
      .select("*")
      .eq("id", data.runId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!run || run.status !== "open") throw new Error("That run is already in.");

    await db
      .from("predict_mini_runs")
      .update({ answers: data.answers as never, status: "pending" })
      .eq("id", run.id);

    if (run.game_type === "hot_take") {
      const questions = ((run.prompt as any)?.questions ?? []) as { answer: number }[];
      let correct = 0;
      questions.forEach((q, i) => {
        if (String(q.answer) === data.answers[i]) correct += 1;
      });
      await db.rpc("predict_grade_mini", { _run: run.id, _correct: correct });
      return { instant: true, correct, total: questions.length, wallet: await loadWallet(context.userId) };
    }
    return { instant: false, correct: 0, total: run.total, wallet: await loadWallet(context.userId) };
  });

export const getMiniHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data } = await db
      .from("predict_mini_runs")
      .select("id, game_type, run_date, correct, total, status, pts_delta, entry_fee")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(30);
    return data ?? [];
  });

/* ----------------------------------------------------------------- shop */

export const getShop = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data: items } = await db
      .from("predict_shop_items")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true });
    const { data: owned } = await db
      .from("predict_user_items")
      .select("item_slug, equipped")
      .eq("user_id", context.userId);
    return {
      items: items ?? [],
      owned: owned ?? [],
      wallet: await loadWallet(context.userId),
    };
  });

export const buyShopItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { slug: string }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data: item } = await db
      .from("predict_shop_items")
      .select("slug, cost, active")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!item || !item.active) throw new Error("That one isn't available.");

    const { data: already } = await db
      .from("predict_user_items")
      .select("item_slug")
      .eq("user_id", context.userId)
      .eq("item_slug", data.slug)
      .maybeSingle();
    if (already) throw new Error("You already own that.");

    const { error } = await db.rpc("predict_spend", {
      _uid: context.userId,
      _amount: Number(item.cost),
      _reason: "shop",
      _ref_type: "shop",
      _ref_id: data.slug,
    });
    if (error) throw new Error("Not enough points yet.");

    await db.from("predict_user_items").insert({ user_id: context.userId, item_slug: data.slug });
    return loadWallet(context.userId);
  });

export const equipShopItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { slug: string; kind: string; on: boolean }) => d)
  .handler(async ({ data, context }) => {
    await requirePredictOn();
    const db = await admin();
    const { data: sameKind } = await db
      .from("predict_shop_items")
      .select("slug")
      .eq("kind", data.kind);
    const slugs = (sameKind ?? []).map((s) => s.slug);
    if (slugs.length) {
      await db
        .from("predict_user_items")
        .update({ equipped: false })
        .eq("user_id", context.userId)
        .in("item_slug", slugs);
    }
    if (data.on) {
      await db
        .from("predict_user_items")
        .update({ equipped: true })
        .eq("user_id", context.userId)
        .eq("item_slug", data.slug);
    }
    return { ok: true };
  });
