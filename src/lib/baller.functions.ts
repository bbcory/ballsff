import { pagedQuery } from "@/lib/paged-read";
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BallerAnswer, BallerMode, Suggestion, UsageLeft } from "@/lib/baller";

/**
 * Ask the Big Baller: the only client→server bridge for the assistant.
 * Daily limits and the monthly hard stop are checked here before any model
 * call; site admins skip the daily limits (spend still counts).
 */

type J = any;

export interface BallerMessage {
  id: string;
  role: "user" | "assistant";
  mode: BallerMode;
  body: string;
  answer: BallerAnswer | null;
  actionStatus: "pending" | "done" | "dismissed" | "failed" | null;
  rating: -1 | 1 | null;
  createdAt: string;
}

const toMessage = (r: Record<string, J>): BallerMessage => ({
  id: String(r["id"]),
  role: r["role"] === "assistant" ? "assistant" : "user",
  mode: r["mode"] === "deep" ? "deep" : "quick",
  body: String(r["body"] ?? ""),
  answer: (r["answer"] as BallerAnswer | null) ?? null,
  actionStatus: (r["action_status"] as BallerMessage["actionStatus"]) ?? null,
  rating: r["rating"] === 1 ? 1 : r["rating"] === -1 ? -1 : null,
  createdAt: String(r["created_at"]),
});

async function usageToday(db: J, userId: string) {
  const { easternDayKey } = await import("@/lib/sports-config");
  const day = easternDayKey();
  const { data } = await db.from("baller_usage").select("quick, deep").eq("user_id", userId).eq("day", day).maybeSingle();
  return { day, quick: Number(data?.quick ?? 0), deep: Number(data?.deep ?? 0) };
}

/** The opening screen: league picker, greeting, questions worth asking, what's left today. */
export const getBallerHome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid().nullable().default(null) }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/baller.server");
    const b = await import("@/lib/baller");
    const db = await s.admin();
    const probe = await db.from("baller_usage").select("day").limit(1);
    if (probe.error) return { ready: false as const };
    const [settings, unlimited, used, spendOk] = await Promise.all([
      s.ballerSettings(db),
      s.isSiteAdmin(db, context.userId),
      usageToday(db, context.userId),
      s.canSpend(db, "quick"),
    ]);
    const { listUserLeagues } = await import("@/lib/engine.server");
    const leagues = (await listUserLeagues(context.userId))
      .filter((l) => l.myTeamId && l.status !== "setup" && l.status !== "drafting")
      .map((l) => ({ id: l.id, name: l.name, team: l.myTeamName ?? "", sport: l.sport, isTest: l.isTest }));
    const pick = leagues.find((l) => l.id === data.leagueId) ?? leagues.find((l) => !l.isTest) ?? leagues[0] ?? null;
    let suggestions: Suggestion[] = [];
    let line = "Ask me anything about your team.";
    let week: number | null = null;
    let team = pick?.team ?? "";
    if (pick && settings.enabled) {
      try {
        const ctx = await s.buildContext(context.userId, pick.id);
        suggestions = b.suggestQuestions(ctx);
        line = b.greetingLine(ctx);
        week = ctx.week;
        team = ctx.team;
      } catch (e) {
        console.error("[baller] home context", e);
      }
    }
    const { data: chats } = await db.from("baller_chats").select("id, title, league_id, pinned, updated_at").eq("user_id", context.userId).order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(30);
    return {
      ready: true as const,
      enabled: settings.enabled,
      resting: !spendOk,
      leagues,
      leagueId: pick?.id ?? null,
      team,
      week,
      line,
      suggestions,
      usage: unlimited ? b.usageLeft(used, true) : usageWithLimits(used, settings),
      chats: ((chats ?? []) as J[]).map((c) => ({ id: String(c.id), title: String(c.title || "Chat"), leagueId: (c.league_id as string | null) ?? null, pinned: Boolean(c.pinned), updatedAt: String(c.updated_at) })),
    };
  });

function usageWithLimits(used: { quick: number; deep: number }, limits: { quick: number; deep: number }): UsageLeft {
  const quick = Math.max(0, limits.quick - used.quick);
  const deep = Math.max(0, limits.deep - used.deep);
  return { quick, deep, low: quick <= 3 || deep <= 1 };
}

export const getBallerChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ chatId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await import("@/lib/baller.server");
    const db = await admin();
    const { data: chat } = await db.from("baller_chats").select("id, title, league_id").eq("id", data.chatId).eq("user_id", context.userId).maybeSingle();
    if (!chat) throw new Error("Chat not found.");
    const { data: rows } = await db.from("baller_messages").select("*").eq("chat_id", data.chatId).order("created_at").limit(200);
    return { chat: { id: String(chat.id), title: String(chat.title), leagueId: (chat.league_id as string | null) ?? null }, messages: ((rows ?? []) as J[]).map(toMessage) };
  });

/** Ask a question. Takes one of today's questions first and gives it back if the call fails. */
export const askBaller = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      leagueId: z.string().uuid(),
      chatId: z.string().uuid().nullable().default(null),
      question: z.string().trim().min(2).max(500),
      mode: z.enum(["quick", "deep"]).default("quick"),
      tagged: z.array(z.string().min(1).max(40)).max(4).default([]),
      /** Work out the league from the question (leagueId is then only the fallback). */
      auto: z.boolean().default(false),
    }).parse(d),
  )
  .handler(async ({ data: input, context }) => {
    const s = await import("@/lib/baller.server");
    const db = await s.admin();
    // Auto: the question decides the league (named league/team, a player on their team there,
    // the format, the sport); with nothing to go on it stays on the one sent.
    let data = input;
    let why: import("@/lib/baller").LeagueWhy = "default";
    if (input.auto) {
      try {
        const { pickLeague } = await import("@/lib/baller");
        const { listUserLeagues } = await import("@/lib/engine.server");
        const mine = (await listUserLeagues(context.userId)).filter((l) => l.myTeamId && l.status !== "setup" && l.status !== "drafting");
        if (mine.length > 1) {
          const { data: spots } = await db.from("roster_spots").select("team_id, nfl_players(full_name)").in("team_id", mine.map((l) => l.myTeamId)).limit(900);
          const names = new Map<string, string[]>();
          for (const r of (spots ?? []) as J[]) { const n = r.nfl_players?.full_name; if (typeof n === "string") (names.get(String(r.team_id)) ?? (names.set(String(r.team_id), []), names.get(String(r.team_id))!)).push(n); }
          const got = pickLeague(input.question, mine.map((l) => ({ id: l.id, name: l.name, team: l.myTeamName ?? "", sport: l.sport, dynasty: l.isDynasty, knockout: l.isKnockout, rostered: names.get(String(l.myTeamId)) ?? [] })), input.leagueId);
          if (got) { data = { ...input, leagueId: got.id }; why = got.why; }
        }
      } catch (e) {
        console.error("[baller] league pick", e);
      }
    }
    const settings = await s.ballerSettings(db);
    const unlimited = await s.isSiteAdmin(db, context.userId);
    if (!settings.enabled && !unlimited) throw new Error("Big Baller is off right now.");
    if (!(await s.canSpend(db, data.mode))) throw new Error("Big Baller is resting until the 1st.");

    const ctx = await s.buildContext(context.userId, data.leagueId);
    const { easternDayKey } = await import("@/lib/sports-config");
    const day = easternDayKey();
    const limit = unlimited ? -1 : data.mode === "deep" ? settings.deep : settings.quick;
    const { data: taken, error: takeErr } = await db.rpc("baller_take", { _uid: context.userId, _day: day, _mode: data.mode, _limit: limit });
    if (takeErr) throw new Error("Big Baller is getting set up. Try again soon.");
    if (Number(taken) < 0) throw new Error(data.mode === "deep" ? "That's your deep breakdowns for today. Back at midnight." : "That's your questions for today. Back at midnight.");

    // The chat this belongs to (yours only).
    let chatId = data.chatId;
    if (chatId) {
      const { data: own } = await db.from("baller_chats").select("id, league_id").eq("id", chatId).eq("user_id", context.userId).maybeSingle();
      // A question about a different league starts a new chat: earlier answers were about another team.
      if (!own || (own.league_id && own.league_id !== data.leagueId)) chatId = null;
    }
    const history = chatId
      ? (((await db.from("baller_messages").select("role, body").eq("chat_id", chatId).order("created_at", { ascending: false }).limit(6)).data ?? []) as Array<{ role: string; body: string }>).reverse()
      : [];

    let result: Awaited<ReturnType<typeof s.callBaller>>;
    try {
      result = await s.callBaller(data.mode, ctx, data.question, history, data.tagged);
    } catch (e) {
      await db.rpc("baller_refund", { _uid: context.userId, _day: day, _mode: data.mode });
      // The person gets their question back, but tokens already spent still count toward the $90 cap.
      const spent = Number((e as { ballerMicros?: number })?.ballerMicros ?? 0);
      if (spent > 0) await s.recordSpend(db, data.mode, spent).catch(() => null);
      // The site admin sees why right in the message (everyone else gets the plain line).
      if (unlimited) {
        const f = await s.lastFailure(db).catch(() => null);
        const b = await import("@/lib/baller");
        if (f && Date.now() - new Date(f.at).getTime() < 90_000) throw new Error(`${e instanceof Error ? e.message : "Failed."} Admin note: ${b.explainFailure(f)} (${f.status}: ${f.message.slice(0, 140)})`);
      }
      throw e;
    }
    await s.recordSpend(db, data.mode, result.micros);

    if (!chatId) {
      const { data: chat } = await db.from("baller_chats").insert({ user_id: context.userId, league_id: data.leagueId, title: data.question.slice(0, 70) }).select("id").single();
      chatId = String(chat.id);
    } else {
      await db.from("baller_chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId);
    }
    const a = result.answer;
    const summary = [a.verdict, ...a.reasons, a.text].filter(Boolean).join(" ").slice(0, 1200);
    const rows = [
      // Both rows carry the SAME columns. When two rows in one insert have different columns, the
      // database client sends the missing ones as empty rather than using the column defaults,
      // and tokens/cost are required: the whole insert was refused and the answer vanished.
      { chat_id: chatId, user_id: context.userId, role: "user", mode: data.mode, body: data.question, answer: null, action_status: null, tokens_in: 0, tokens_out: 0, cost_micros: 0 },
      {
        chat_id: chatId, user_id: context.userId, role: "assistant", mode: data.mode, body: summary, answer: a,
        action_status: a.action ? "pending" : null,
        tokens_in: Number(result.usage["input_tokens"] ?? 0) + Number(result.usage["cache_read_input_tokens"] ?? 0) + Number(result.usage["cache_creation_input_tokens"] ?? 0),
        tokens_out: Number(result.usage["output_tokens"] ?? 0),
        cost_micros: result.micros,
      },
    ];
    const { data: saved, error: saveErr } = await db.from("baller_messages").insert(rows).select("*");
    // The answer was already paid for: if saving it fails, still show it (it just won't be in past chats) and tell the admin page why.
    const kept = ((saved ?? []) as J[]).length === 2
      ? (saved as J[])
      : rows.map((r, i) => ({ ...r, id: `unsaved-${Date.now()}-${i}`, created_at: new Date(Date.now() + i).toISOString() }));
    if (saveErr || ((saved ?? []) as J[]).length !== 2) await s.noteFailure(0, JSON.stringify({ error: { type: "save_failed", message: `The answer came back but couldn't be saved: ${String(saveErr?.message ?? "no rows returned").slice(0, 180)}` } }));
    const used = await usageToday(db, context.userId);
    const b = await import("@/lib/baller");
    return {
      chatId,
      league: { id: data.leagueId, name: ctx.league, team: ctx.team, why },
      messages: kept.map(toMessage).sort((x, y) => (x.role === "user" ? -1 : y.role === "user" ? 1 : 0)),
      usage: unlimited ? b.usageLeft(used, true) : usageWithLimits(used, settings),
    };
  });

/** The @ tag picker: players matching a name in this league's sport, with who owns them. */
export const searchBallerPlayers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), q: z.string().trim().min(2).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/baller.server");
    const t = await import("@/lib/baller-tools.server");
    const ctx = await s.buildContext(context.userId, data.leagueId);
    return { players: await t.tagSearch(ctx, data.q) };
  });

export const rateBallerMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ messageId: z.string().uuid(), rating: z.union([z.literal(1), z.literal(-1)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await import("@/lib/baller.server");
    const db = await admin();
    await db.from("baller_messages").update({ rating: data.rating }).eq("id", data.messageId).eq("user_id", context.userId).eq("role", "assistant");
    return { ok: true };
  });

/**
 * Do the lineup swap an answer offered, after the person tapped Set lineup.
 * Re-checked against the lineup as it is now; nothing happens if it's no longer legal.
 */
export const runBallerAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ messageId: z.string().uuid(), decision: z.enum(["do", "dismiss"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/baller.server");
    const b = await import("@/lib/baller");
    const db = await s.admin();
    const { data: msg } = await db.from("baller_messages").select("id, chat_id, answer, action_status").eq("id", data.messageId).eq("user_id", context.userId).maybeSingle();
    if (!msg || msg.action_status !== "pending") throw new Error("That suggestion isn't available anymore.");
    if (data.decision === "dismiss") {
      await db.from("baller_messages").update({ action_status: "dismissed" }).eq("id", msg.id);
      return { status: "dismissed" as const };
    }
    const { data: chat } = await db.from("baller_chats").select("league_id").eq("id", msg.chat_id).maybeSingle();
    const leagueId = String(chat?.league_id ?? "");
    const action = (msg.answer as BallerAnswer | null)?.action;
    if (!leagueId || !action) throw new Error("That suggestion isn't available anymore.");
    s.forgetContext(context.userId, leagueId);
    const ctx = await s.buildContext(context.userId, leagueId);
    // Re-run the same legality check on today's lineup.
    const again = b.checkAnswer({ verdict: "", reasons: [], player_ids: [], action: { type: "swap", start_id: action.startId, bench_id: action.benchId } }, ctx).action;
    if (!again) {
      await db.from("baller_messages").update({ action_status: "failed" }).eq("id", msg.id);
      throw new Error("Your lineup changed or a game started, so I didn't touch it.");
    }
    const starter = ctx.roster.find((p) => p.id === again.benchId)!;
    const benchP = ctx.roster.find((p) => p.id === again.startId)!;
    const { isDailySport } = await import("@/lib/fantasy-sports");
    try {
      if (isDailySport(ctx.sport)) {
        const h = await import("@/lib/hoops.server");
        const current = await h.getHoopsTeamWeek(leagueId, ctx.teamId, ctx.week);
        const dayKey = current.lineupId.split(":").at(-1) ?? "";
        const slots = current.slots.map((sl: J) => ({
          slot: sl.slot, index: sl.index,
          playerId: sl.slotId === starter.slotId ? benchP.id : sl.slotId === benchP.slotId ? starter.id : sl.player?.id ?? null,
        }));
        await h.saveHoopsLineup(leagueId, context.userId, ctx.teamId, dayKey, slots);
      } else {
        const l = await import("@/lib/lineup.server");
        const tw = await l.getTeamWeek(leagueId, ctx.teamId, ctx.week);
        const assignments = (tw.slots as J[]).map((sl) => ({
          slotId: String(sl.slotId),
          playerId: sl.slotId === starter.slotId ? benchP.id : sl.slotId === benchP.slotId ? starter.id : sl.player?.id ?? null,
        }));
        await l.saveLineup(leagueId, ctx.teamId, ctx.week, assignments, { userId: context.userId, source: "baller" });
      }
    } catch (e) {
      await db.from("baller_messages").update({ action_status: "failed" }).eq("id", msg.id);
      throw e instanceof Error ? e : new Error("Couldn't change your lineup.");
    }
    s.forgetContext(context.userId, leagueId);
    await db.from("baller_messages").update({ action_status: "done" }).eq("id", msg.id);
    return { status: "done" as const, label: `${benchP.name} is in at ${again.slot}. ${starter.name} moved to your bench.` };
  });

export const pinBallerChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ chatId: z.string().uuid(), pinned: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { admin } = await import("@/lib/baller.server");
    const db = await admin();
    await db.from("baller_chats").update({ pinned: data.pinned }).eq("id", data.chatId).eq("user_id", context.userId);
    return { ok: true };
  });

/* ------------------------------------------------------------- site admin */

export const getBallerAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("@/lib/baller.server");
    const b = await import("@/lib/baller");
    const db = await s.admin();
    if (!(await s.isSiteAdmin(db, context.userId))) throw new Error("Site admin only.");
    const month = b.monthKey();
    const [spend, settings] = await Promise.all([s.monthSpend(db, month), s.ballerSettings(db)]);
    const start = `${month}-01T05:00:00Z`;
    // Counts and costs only — message text is never read here.
    const { data: rows } = await pagedQuery(db.from("baller_messages").select("user_id, mode, rating, cost_micros").eq("role", "assistant").gte("created_at", start), 20000);
    const list = (rows ?? []) as Array<{ user_id: string; mode: string; rating: number | null; cost_micros: number }>;
    const rated = list.filter((r) => r.rating != null);
    const mine = list.filter((r) => r.user_id === context.userId);
    const failure = await s.lastFailure(db).catch(() => null);
    const byMode = (m: string) => list.filter((r) => r.mode === m);
    const sum = (xs: typeof list) => xs.reduce((t, r) => t + Number(r.cost_micros ?? 0), 0);
    const now = new Date();
    const dayOfMonth = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", day: "numeric" }).format(now));
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return {
      month,
      spentMicros: spend.costMicros,
      capUsd: b.MONTHLY_CAP_USD,
      paceMicros: Math.round((spend.costMicros / Math.max(1, dayOfMonth)) * daysInMonth),
      alerts: [...b.SPEND_ALERTS_USD],
      quick: { count: byMode("quick").length, micros: sum(byMode("quick")) },
      deep: { count: byMode("deep").length, micros: sum(byMode("deep")) },
      people: new Set(list.map((r) => r.user_id)).size,
      helpfulPct: rated.length ? Math.round((rated.filter((r) => r.rating === 1).length / rated.length) * 100) : null,
      mine: { count: mine.length, deep: mine.filter((r) => r.mode === "deep").length, micros: sum(mine) },
      settings,
      connected: Boolean(process.env["ANTHROPIC_API_KEY"]),
      failure: failure ? { at: failure.at, status: failure.status, message: failure.message, fix: b.explainFailure(failure) } : null,
    };
  });

export const saveBallerSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ enabled: z.boolean(), quick: z.number().int().min(0).max(50), deep: z.number().int().min(0).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("@/lib/baller.server");
    const db = await s.admin();
    if (!(await s.isSiteAdmin(db, context.userId))) throw new Error("Site admin only.");
    await db.from("site_settings").upsert({ key: "baller", value: data, updated_at: new Date().toISOString() }, { onConflict: "key" });
    return { ok: true };
  });

/**
 * Is the Big Baller shown in the app? Only when he's switched on in
 * /admin/baller AND the ANTHROPIC_API_KEY secret is set — so he can't show up
 * half-working. No sign-in needed (the public welcome reads it too); returns
 * only a yes/no.
 */
export const getBallerStatus = createServerFn({ method: "GET" }).handler(async () => {
  const s = await import("@/lib/baller.server");
  return { on: await s.ballerShown(await s.admin()) };
});

export const ballerStatusQuery = queryOptions({
  queryKey: ["baller", "status"],
  queryFn: () => getBallerStatus(),
  staleTime: 5 * 60_000,
});

export const ballerHomeQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["baller", "home", leagueId],
    queryFn: () => getBallerHome({ data: { leagueId } }),
    staleTime: 60_000,
  });

export const ballerAdminQuery = queryOptions({
  queryKey: ["baller", "admin"],
  queryFn: () => getBallerAdmin(),
  staleTime: 30_000,
});
