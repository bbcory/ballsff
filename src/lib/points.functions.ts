/**
 * BB Points outside Predict: balance pill, the BB Points screen (streak,
 * challenges, levels), earning from fantasy, scores and live games, taunts,
 * and the site-admin balance adjuster. Points never have cash value.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MILESTONES, type MilestoneKey } from "./points-goals";
import { isDailySport } from "./fantasy-sports";
import { EARN, FANTASY_MAX_LEAGUES, FANTASY_MIN_MEMBERS, levelFor, levelProgressPoints, liveStreak, easternDay, easternWeekStart, periodStarts } from "./points";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function award(db: any, userId: string, amount: number, reason: string, refType: string, refId: string, capped = true) {
  const { awardOnce } = await import("./points.server");
  return awardOnce(db, userId, amount, reason, refType, refId, capped);
}

/** Your balance, level, streak and the last few earnings, for the top-bar pill. No payouts here. */
export const myPoints = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { getProgress, giftedPoints, levelPointsPaid } = await import("./points.server");
    const [{ data: w }, { data: ledger }, progress, levelPaid, gifted] = await Promise.all([
      db.rpc("predict_wallet", { _uid: context.userId }),
      // Enough recent entries to show this week's goals as well as the history list.
      db.from("predict_ledger").select("id, amount, reason, created_at").eq("user_id", context.userId)
        .order("created_at", { ascending: false }).limit(80),
      getProgress(db, context.userId),
      levelPointsPaid(db, context.userId),
      giftedPoints(db, context.userId),
    ]);
    const level = levelFor(levelProgressPoints(Number((w as any)?.lifetime_earned ?? 0), levelPaid, gifted));
    return {
      balance: Number((w as any)?.balance ?? 0),
      todayEarned: Number((w as any)?.daily_earned ?? 0),
      level,
      /** A level was reached whose rewards haven't been handed out yet. */
      levelPending: Boolean(progress && progress.grown && level.level > progress.level_paid),
      streak: progress ? liveStreak(progress.last_day, progress.streak, easternDay()) : 0,
      checkedIn: progress ? progress.last_day === easternDay() : null,
      history: (ledger ?? []).map((r: any) => ({ id: r.id as string, amount: Number(r.amount), reason: String(r.reason), at: String(r.created_at) })),
    };
  });

/** Opening the app: daily check-in streak, relaunch gift, finished challenges and level rewards. Safe to call often. */
export const claimDaily = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { syncPoints } = await import("./points.server");
    const res = await syncPoints(db, context.userId);
    return { events: res.events };
  });

/** Older app copies still call this from Scores; it now runs the daily sync. */
export const claimScoresCheckin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { syncPoints } = await import("./points.server");
    const res = await syncPoints(db, context.userId);
    return { amount: res.events.reduce((n, e) => n + e.amount, 0) };
  });

/** The full BB Points screen. Also pays anything newly earned (same as claimDaily). */
export const getPointsHub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { pointsHub } = await import("./points.server");
    return pointsHub(db, context.userId);
  });

/** Collect what your milestones have paid so far: one of them, or everything waiting. */
export const claimMilestones = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { key?: MilestoneKey }) => z.object({ key: z.enum(MILESTONES.map((m) => m.key) as [MilestoneKey, ...MilestoneKey[]]).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { collectMilestones } = await import("./points.server");
    return collectMilestones(db, context.userId, data.key);
  });

/** Who earned the most this week, and the highest levels. */
export const getPointsBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { pointsBoardFor } = await import("./points.server");
    return pointsBoardFor(db, context.userId);
  });

/** The live game page is open and visible: start the server-side watch timer. */
export const startLiveWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; gameId: string }) => z.object({ sport: z.string().min(2).max(20), gameId: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { startLiveWatchFor } = await import("./points.server");
    await startLiveWatchFor(db, context.userId, data.sport, data.gameId).catch(() => null);
    return { ok: true };
  });

/** Following a live game for a few minutes. The server checks the game is live right now. */
export const claimLiveWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; gameId: string; competition?: string }) =>
    z.object({ sport: z.string().min(2).max(20), gameId: z.string().min(1).max(40), competition: z.string().max(40).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { isSportKey } = await import("./sports-config");
    if (!isSportKey(data.sport)) return { amount: 0 };
    const { normalizeCompetition } = await import("./college-divisions");
    const db = await admin();
    const { claimLiveWatchFor } = await import("./points.server");
    const res = await claimLiveWatchFor(db, context.userId, data.sport, data.gameId, normalizeCompetition(data.sport as never, data.competition));
    return { amount: res.amount };
  });

/** Leagues this week's fantasy rewards already went to (from check-in refs "leagueId:week"). */
async function rewardedLeaguesThisWeek(db: any, userId: string): Promise<Set<string>> {
  const since = new Date(periodStarts().week).toISOString();
  const { data } = await db.from("predict_ledger").select("ref_id").eq("user_id", userId).eq("ref_type", "fantasy_week").gte("created_at", since);
  return new Set(((data ?? []) as any[]).map((r) => String(r.ref_id).split(":")[0]!));
}

/**
 * Fantasy rewards, paid once each: a weekly manager visit, roster moves,
 * trades, and last week's result (win, playoff win, title, top score, beating
 * your projection). Only leagues with 4+ teams count, and at most 3 leagues a
 * week. Safe to call on every home visit.
 */
export const claimFantasyRewards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const [{ data: league }, { data: team }, { count: teamCount }, rewarded] = await Promise.all([
      db.from("leagues").select("sport, league_format").eq("id", data.leagueId).maybeSingle(),
      // Owners and co-managers both earn their team's fantasy rewards.
      import("./team-access.server").then(({ myTeamInLeague }) => myTeamInLeague<{ id: string }>(data.leagueId, context.userId)).then((t) => ({ data: t })),
      db.from("teams_v2").select("id", { count: "exact", head: true }).eq("league_id", data.leagueId),
      rewardedLeaguesThisWeek(db, context.userId),
    ]);
    if (!league || !team) return { earned: [] as { reason: string; amount: number }[] };
    // Playoff Leagues pay through their own bracket payouts (playoff-league.server), never the weekly fantasy rewards.
    if ((league as { league_format?: string | null }).league_format === "playoff") return { earned: [] as { reason: string; amount: number }[] };
    // Small or extra leagues don't pay (stops farming with throwaway leagues).
    if (Number(teamCount ?? 0) < FANTASY_MIN_MEMBERS) return { earned: [] as { reason: string; amount: number }[] };
    if (!rewarded.has(data.leagueId) && rewarded.size >= FANTASY_MAX_LEAGUES) return { earned: [] as { reason: string; amount: number }[] };

    let week = 1;
    const results: { teamId: string; opp: string | null; pts: number; proj: number | null; playoff: boolean; title: boolean }[] = [];
    if (isDailySport(league.sport)) {
      const h = await import("./hoops.server");
      week = (await h.getHoopsWeekInfo(data.leagueId)).week;
      if (week > 1) {
        const board = await h.getHoopsScoreboard(data.leagueId, week - 1);
        for (const g of board.games as any[]) {
          const playoff = Boolean(g.isPlayoff);
          results.push({ teamId: g.home.id, opp: g.away.id, pts: Number(g.home.actual ?? 0), proj: null, playoff, title: false });
          results.push({ teamId: g.away.id, opp: g.home.id, pts: Number(g.away.actual ?? 0), proj: null, playoff, title: false });
        }
      }
    } else {
      const l = await import("./lineup.server");
      week = (await l.currentWeek()).week;
      if (week > 1) {
        const [{ data: scores }, { data: games }] = await Promise.all([
          db.from("team_week_scores").select("team_id, actual, projected, is_final").eq("league_id", data.leagueId).eq("week", week - 1),
          db.from("schedule_matchups").select("home_team_id, away_team_id, is_playoff, round_name").eq("league_id", data.leagueId).eq("week", week - 1),
        ]);
        const finals = (scores ?? []).filter((s: any) => s.is_final);
        const pts = new Map(finals.map((s: any) => [s.team_id, Number(s.actual)]));
        const proj = new Map(finals.map((s: any) => [s.team_id, Number(s.projected ?? 0)]));
        for (const g of (games ?? []) as any[]) {
          // Consolation games are saved as playoff rows but earn nothing as playoff games.
          const playoff = Boolean(g.is_playoff) && !/^consolation/i.test(String(g.round_name ?? ""));
          const title = playoff && String(g.round_name ?? "") === "Championship";
          if (pts.has(g.home_team_id)) results.push({ teamId: g.home_team_id, opp: g.away_team_id, pts: pts.get(g.home_team_id)!, proj: proj.get(g.home_team_id) ?? null, playoff, title });
          if (g.away_team_id && pts.has(g.away_team_id)) results.push({ teamId: g.away_team_id, opp: g.home_team_id, pts: pts.get(g.away_team_id)!, proj: proj.get(g.away_team_id) ?? null, playoff, title });
        }
      }
    }

    const earned: { reason: string; amount: number }[] = [];
    const push = (reason: string, amount: number) => { if (amount > 0) earned.push({ reason, amount }); };
    push("Weekly manager check-in", await award(db, context.userId, EARN.fantasyCheckin, "fantasy_checkin", "fantasy_week", `${data.leagueId}:${week}`));

    // Weekly activity bonuses: roster moves and accepted trades since last week.
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [{ count: moves }, { count: deals }] = await Promise.all([
      db.from("league_transactions").select("id", { count: "exact", head: true }).eq("team_id", team.id).gte("created_at", since),
      db.from("league_trades").select("id", { count: "exact", head: true }).in("status", ["executed", "accepted"]).gte("created_at", since)
        .or(`from_team_id.eq.${team.id},to_team_id.eq.${team.id}`),
    ]);
    if ((moves ?? 0) > 0) push("Active manager", await award(db, context.userId, EARN.fantasyMoves, "fantasy_moves", "fantasy_moves", `${data.leagueId}:${week}`));
    if ((deals ?? 0) > 0) push("Trade completed", await award(db, context.userId, EARN.fantasyTrade, "fantasy_trade", "fantasy_trade", `${data.leagueId}:${week}`));

    const mine = results.find((r) => r.teamId === team.id);
    if (mine && week > 1) {
      const ref = `${data.leagueId}:${week - 1}`;
      const opp = results.find((r) => r.teamId === mine.opp);
      if (opp && mine.pts > opp.pts) {
        // Same "fantasy_win" ref either way, so a win is never paid twice.
        if (mine.playoff) push("Playoff win", await award(db, context.userId, EARN.fantasyPlayoffWin, "fantasy_playoff_win", "fantasy_win", ref, false));
        else push("Matchup win", await award(db, context.userId, EARN.fantasyWin, "fantasy_win", "fantasy_win", ref));
        if (mine.title) push("League champion", await award(db, context.userId, EARN.fantasyTitle, "fantasy_title", "fantasy_title", ref, false));
        // A pack for the win: one a week for regular wins; playoff wins and titles pay better packs.
        const packs = await import("./pack-rewards.server");
        if (mine.title) await packs.grantPackReward(db, context.userId, "fantasyTitle", ref);
        else if (mine.playoff) await packs.grantPackReward(db, context.userId, "fantasyPlayoffWin", ref);
        else await packs.grantPackReward(db, context.userId, "fantasyWin", easternWeekStart());
      }
      const top = Math.max(...results.map((r) => r.pts));
      if (mine.pts > 0 && mine.pts === top) push("Top score of the week", await award(db, context.userId, EARN.fantasyTop, "fantasy_top", "fantasy_top", ref));
      if (mine.proj != null && mine.proj > 0 && mine.pts > mine.proj) push("Beat your projection", await award(db, context.userId, EARN.fantasyBeatProj, "fantasy_beat_proj", "fantasy_beat_proj", ref));
    }
    return { earned };
  });

/* ---------------- Taunts ---------------- */

const WEEKLY_TAUNTS = 5;
const DAILY_TAUNTS = 3;

export const sendTaunt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; itemId: string; targetUserId?: string | null; targetTeamId?: string | null; context: "matchup" | "chat"; week?: number }) =>
    z.object({
      leagueId: z.string().uuid(),
      itemId: z.string().min(1).max(60),
      targetUserId: z.string().uuid().nullable().optional(),
      targetTeamId: z.string().uuid().nullable().optional(),
      context: z.enum(["matchup", "chat"]),
      week: z.number().int().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await admin();
    const [{ data: member }, { data: owned }, { data: item }] = await Promise.all([
      db.from("league_members").select("user_id").eq("league_id", data.leagueId).eq("user_id", context.userId).maybeSingle(),
      db.from("user_inventory").select("id").eq("user_id", context.userId).eq("item_id", data.itemId).maybeSingle(),
      db.from("shop_items").select("id, name, kind, payload").eq("id", data.itemId).maybeSingle(),
    ]);
    if (!member) throw new Error("You're not in this league.");
    if (data.targetTeamId && !data.targetUserId) {
      const { data: t } = await db.from("teams_v2").select("owner_user_id").eq("id", data.targetTeamId).eq("league_id", data.leagueId).maybeSingle();
      data.targetUserId = (t as any)?.owner_user_id ?? null;
    }
    if (!item || item.kind !== "taunt") throw new Error("That isn't a taunt.");
    if (!owned) throw new Error("Grab this taunt in the shop first.");

    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    const { data: recent } = await db.from("user_taunts").select("created_at").eq("sender_id", context.userId).gte("created_at", weekAgo);
    const list = recent ?? [];
    if (list.length >= WEEKLY_TAUNTS) throw new Error(`That's your ${WEEKLY_TAUNTS} taunts for the week.`);
    if (list.filter((r: any) => r.created_at >= dayAgo).length >= DAILY_TAUNTS) throw new Error("Save some for tomorrow.");

    const { error } = await db.from("user_taunts").insert({
      league_id: data.leagueId,
      sender_id: context.userId,
      target_user_id: data.targetUserId ?? null,
      item_id: data.itemId,
      context: data.context,
      week: data.week ?? null,
    });
    if (error) throw new Error("Couldn't send that taunt.");

    const payload = (item.payload ?? {}) as { emoji?: string; line?: string };
    if (data.context === "chat") {
      const [{ data: prof }, { data: myTeam }] = await Promise.all([
        db.from("profiles").select("display_name, username").eq("user_id" as any, context.userId).maybeSingle(),
        import("./team-access.server").then(({ myTeamInLeague }) => myTeamInLeague<{ id: string; name: string }>(data.leagueId, context.userId, "id, name")).then((t) => ({ data: t })),
      ]);
      await db.from("chat_messages").insert({
        league_id: data.leagueId,
        user_id: context.userId,
        display_name: (prof as any)?.display_name || (prof as any)?.username || "Manager",
        team_name: (myTeam as any)?.name ?? "",
        body: `${payload.emoji ?? ""} ${payload.line ?? item.name}`.trim(),
        mentions: [] as never,
      } as any);
    }
    if (data.targetUserId) {
      try {
        const n = await import("./notify.server");
        const { data: prof } = await db.from("profiles").select("display_name, username").eq("user_id" as any, context.userId).maybeSingle();
        const who = (prof as any)?.display_name || (prof as any)?.username || "Your opponent";
        await n.notify([data.targetUserId], "chat_mentions", {
          title: `${payload.emoji ?? ""} ${who} sent a taunt`.trim(),
          body: payload.line ?? item.name,
          path: "/",
        } as never);
      } catch {
        /* pushes are best-effort */
      }
    }
    return { ok: true, left: WEEKLY_TAUNTS - list.length - 1 };
  });

/** Taunts you own, how many you have left this week, and taunts aimed at you lately. */
export const tauntState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [{ data: inv }, { data: items }, { data: sent }, { data: received }] = await Promise.all([
      db.from("user_inventory").select("item_id").eq("user_id", context.userId),
      db.from("shop_items").select("id, name, payload, rarity").eq("kind", "taunt").order("sort"), // includes level-only taunts (inactive, never sold)
      db.from("user_taunts").select("id").eq("sender_id", context.userId).gte("created_at", weekAgo),
      db.from("user_taunts").select("id, item_id, sender_id, created_at").eq("league_id", data.leagueId).eq("target_user_id", context.userId).gte("created_at", weekAgo).order("created_at", { ascending: false }).limit(5),
    ]);
    const owned = new Set((inv ?? []).map((r: any) => r.item_id));
    const byId = new Map((items ?? []).map((i: any) => [i.id, i]));
    const senders = [...new Set((received ?? []).map((r: any) => r.sender_id))];
    const { data: profs } = senders.length ? await db.from("profiles").select("id, display_name, username").in("id", senders) : { data: [] as any[] };
    const nameOf = new Map((profs ?? []).map((p: any) => [p.id, p.display_name || p.username || "Someone"]));
    return {
      left: Math.max(0, WEEKLY_TAUNTS - (sent?.length ?? 0)),
      owned: (items ?? []).filter((i: any) => owned.has(i.id)).map((i: any) => ({ id: i.id as string, name: i.name as string, emoji: String(i.payload?.emoji ?? "💬"), line: String(i.payload?.line ?? i.name), rarity: String(i.rarity) })),
      received: (received ?? []).map((r: any) => {
        const it: any = byId.get(r.item_id);
        return { id: r.id as string, from: nameOf.get(r.sender_id) ?? "Someone", emoji: String(it?.payload?.emoji ?? "💬"), line: String(it?.payload?.line ?? it?.name ?? "Taunt"), at: String(r.created_at) };
      }),
    };
  });

/* ---------------- Site admin: balances ---------------- */

async function assertAdmin(context: any) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

export const adminFindWallets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { search: string }) => z.object({ search: z.string().max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    let q = db.from("profiles").select("user_id, display_name, username").order("display_name", { ascending: true, nullsFirst: false }).limit(200);
    const s = data.search.trim().replace(/[%,()]/g, "");
    if (s) q = q.or(`display_name.ilike.%${s}%,username.ilike.%${s}%`);
    const { data: profs, error: profileError } = await q;
    if (profileError) throw new Error("Couldn't load the user list.");
    const ids = (profs ?? []).map((p: any) => p.user_id);
    const walletResult = ids.length
      ? await db.from("predict_wallets").select("user_id, balance").in("user_id", ids)
      : { data: [] as any[], error: null };
    if (walletResult.error) throw new Error("Couldn't load point balances.");
    const wallets = walletResult.data;
    const bal = new Map((wallets ?? []).map((w: any) => [w.user_id, Number(w.balance)]));
    return (profs ?? []).map((p: any) => ({ id: p.user_id as string, name: (p.display_name || p.username || "User") as string, username: (p.username ?? "") as string, balance: bal.get(p.user_id) ?? 0 }));
  });

export const adminAdjustPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; mode: "add" | "subtract" | "set"; amount: number; reason: string }) =>
    z.object({
      userId: z.string().uuid(),
      mode: z.enum(["add", "subtract", "set"]),
      amount: z.number().int().min(0).max(10_000_000),
      reason: z.string().trim().min(1).max(140),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: w } = await db.rpc("predict_wallet", { _uid: data.userId });
    const current = Number((w as any)?.balance ?? 0);
    const target = data.mode === "set" ? data.amount : data.mode === "add" ? current + data.amount : Math.max(0, current - data.amount);
    const diff = target - current;
    const ref = `admin:${context.userId}:${Date.now()}`;
    if (diff > 0) {
      const { error } = await db.rpc("predict_award", { _uid: data.userId, _amount: diff, _reason: `Admin: ${data.reason}`, _ref_type: "admin_adjust", _ref_id: ref, _overflow: false, _capped: false });
      if (error) throw new Error("Couldn't change that balance.");
    } else if (diff < 0) {
      const { error } = await db.rpc("predict_spend", { _uid: data.userId, _amount: -diff, _reason: `Admin: ${data.reason}`, _ref_type: "admin_adjust", _ref_id: ref });
      if (error) throw new Error("Couldn't change that balance.");
    }
    return { balance: target };
  });
