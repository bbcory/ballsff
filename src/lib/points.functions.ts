/**
 * BB Points outside Predict: balance pill, earning from fantasy and scores,
 * taunts, and the site-admin balance adjuster. Points never have cash value.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isDailySport, type DailySport } from "./fantasy-sports";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function alreadyPaid(db: any, userId: string, refType: string, refId: string) {
  const { data } = await db.from("predict_ledger").select("id").eq("user_id", userId).eq("ref_type", refType).eq("ref_id", refId).limit(1);
  return Boolean(data?.length);
}

async function award(db: any, userId: string, amount: number, reason: string, refType: string, refId: string) {
  if (await alreadyPaid(db, userId, refType, refId)) return 0;
  const { data } = await db.rpc("predict_award", { _uid: userId, _amount: amount, _reason: reason, _ref_type: refType, _ref_id: refId });
  return Number(data ?? 0);
}

/** Your balance plus the last few earnings, for the top-bar pill. */
export const myPoints = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const [{ data: w }, { data: ledger }] = await Promise.all([
      db.rpc("predict_wallet", { _uid: context.userId }),
      // Enough recent entries to show this week's goals as well as the history list.
      db.from("predict_ledger").select("id, amount, reason, created_at").eq("user_id", context.userId)
        .order("created_at", { ascending: false }).limit(80),
    ]);
    return {
      balance: Number((w as any)?.balance ?? 0),
      todayEarned: Number((w as any)?.daily_earned ?? 0),
      history: (ledger ?? []).map((r: any) => ({ id: r.id as string, amount: Number(r.amount), reason: String(r.reason), at: String(r.created_at) })),
    };
  });

/** Small daily reward for opening Scores, paid once per Eastern day. */
export const claimScoresCheckin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { easternDayKey } = await import("./sports-config");
    const amount = await award(db, context.userId, 5, "scores_checkin", "scores_day", easternDayKey());
    return { amount };
  });

/**
 * Fantasy rewards, paid once each: a weekly manager visit, last week's win,
 * and last week's top score in the league. Safe to call on every home visit.
 */
export const claimFantasyRewards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const [{ data: league }, { data: team }] = await Promise.all([
      db.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle(),
      // Owners and co-managers both earn their team's fantasy rewards.
      import("./team-access.server").then(({ myTeamInLeague }) => myTeamInLeague<{ id: string }>(data.leagueId, context.userId)).then((t) => ({ data: t })),
    ]);
    if (!league || !team) return { earned: [] as { reason: string; amount: number }[] };

    let week = 1;
    const results: { teamId: string; opp: string | null; pts: number }[] = [];
    if (isDailySport(league.sport)) {
      const h = await import("./hoops.server");
      week = (await h.getHoopsWeekInfo(data.leagueId)).week;
      if (week > 1) {
        const board = await h.getHoopsScoreboard(data.leagueId, week - 1);
        for (const g of board.games as any[]) {
          results.push({ teamId: g.home.id, opp: g.away.id, pts: Number(g.home.actual ?? 0) });
          results.push({ teamId: g.away.id, opp: g.home.id, pts: Number(g.away.actual ?? 0) });
        }
      }
    } else {
      const l = await import("./lineup.server");
      week = (await l.currentWeek()).week;
      if (week > 1) {
        const [{ data: scores }, { data: games }] = await Promise.all([
          db.from("team_week_scores").select("team_id, actual, is_final").eq("league_id", data.leagueId).eq("week", week - 1),
          db.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", data.leagueId).eq("week", week - 1),
        ]);
        const pts = new Map((scores ?? []).filter((s: any) => s.is_final).map((s: any) => [s.team_id, Number(s.actual)]));
        for (const g of games ?? []) {
          if (pts.has(g.home_team_id)) results.push({ teamId: g.home_team_id, opp: g.away_team_id, pts: pts.get(g.home_team_id)! });
          if (g.away_team_id && pts.has(g.away_team_id)) results.push({ teamId: g.away_team_id, opp: g.home_team_id, pts: pts.get(g.away_team_id)! });
        }
      }
    }

    const earned: { reason: string; amount: number }[] = [];
    const push = (reason: string, amount: number) => { if (amount > 0) earned.push({ reason, amount }); };
    push("Weekly manager check-in", await award(db, context.userId, 15, "fantasy_checkin", "fantasy_week", `${data.leagueId}:${week}`));

    // Weekly activity bonuses: roster moves and accepted trades since last week.
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [{ count: moves }, { count: deals }] = await Promise.all([
      db.from("league_transactions").select("id", { count: "exact", head: true }).eq("team_id", team.id).gte("created_at", since),
      db.from("league_trades").select("id", { count: "exact", head: true }).eq("status", "accepted").gte("created_at", since)
        .or(`from_team_id.eq.${team.id},to_team_id.eq.${team.id}`),
    ]);
    if ((moves ?? 0) > 0) push("Active manager", await award(db, context.userId, 10, "fantasy_moves", "fantasy_moves", `${data.leagueId}:${week}`));
    if ((deals ?? 0) > 0) push("Trade completed", await award(db, context.userId, 20, "fantasy_trade", "fantasy_trade", `${data.leagueId}:${week}`));

    const mine = results.find((r) => r.teamId === team.id);
    if (mine && week > 1) {
      const opp = results.find((r) => r.teamId === mine.opp);
      if (opp && mine.pts > opp.pts) push("Matchup win", await award(db, context.userId, 40, "fantasy_win", "fantasy_win", `${data.leagueId}:${week - 1}`));
      const top = Math.max(...results.map((r) => r.pts));
      if (mine.pts > 0 && mine.pts === top) push("Top score of the week", await award(db, context.userId, 25, "fantasy_top", "fantasy_top", `${data.leagueId}:${week - 1}`));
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
      db.from("shop_items").select("id, name, payload, rarity").eq("kind", "taunt").eq("active", true).order("sort"),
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
