/**
 * Content calendar I/O. Plans every post three weeks ahead from content-plan.ts,
 * picks players for the next day and a half with content-picks.ts (from the
 * public Lab snapshot, PPR), reminds whoever is assigned, and publishes
 * approved X posts at their time. Graphics are rendered in the browser (the
 * same exporter as Download), saved privately at approval, and posted later.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { graphicConfigSchema, starterConfig, templateInfo, type GraphicConfig, type GraphicTemplate } from "@/components/creator/graphic-model";
import type { TradePost } from "./creator-config";
import { addDays, adjustKind, easternDay, easternToUtc, isTradeKind, planDay, slotTitle, tiktokCaption, TRADE_KINDS, xPostText, type Platform, type SlotKind } from "./content-plan";
import { isAppKind, isFanKind, type AppKind, type FanMode } from "./app-post-kinds";
import type { LabIntel } from "./lab-boards";
import type { LabPlayer, LabPool } from "./lab";
import type { Json } from "@/integrations/supabase/types";

export const BUCKET = "social-posts";

export interface CalendarRow {
  id: string; day: string; slot: number; platform: Platform; sport: string; lane: string; post_time: string; post_at: string; kind: string; look: string; why: string; title: string;
  config: Json; caption: string; status: string; assignee: string | null; image_path: string | null; approved_by: string | null; approved_at: string | null;
  posted_by: string | null; posted_at: string | null; post_url: string | null; error: string | null; notes: string; reminded_at: string | null; updated_at: string;
}

export async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // content_calendar is newer than the generated types.
  return supabaseAdmin as unknown as SupabaseClient;
}

export function titleFor(kind: string, sport = "nfl") {
  return slotTitle(kind, sport) || (isTradeKind(kind) ? TRADE_KINDS[kind].title : templateInfo(kind as GraphicTemplate).title);
}

/* ------------------------------------------------------------- planning */

/** Add any missing slots for today through `days` ahead. Existing rows are never touched. */
export async function ensurePlan(days = 21, today = easternDay()) {
  const conn = await db();
  const rows = [];
  for (let i = 0; i <= days; i++) {
    const day = addDays(today, i);
    for (const p of planDay(day)) rows.push({ day, slot: p.slot, platform: p.platform, sport: p.sport, lane: p.lane, post_time: p.time, post_at: easternToUtc(day, p.time), kind: p.kind, look: p.look, why: p.why, title: titleFor(p.kind, p.sport) });
  }
  let { error } = await conn.from("content_calendar").upsert(rows, { onConflict: "day,platform,slot", ignoreDuplicates: true });
  // Before 0202 (sport/lane columns) is applied, still plan the days.
  if (error && (error.code === "42703" || /sport|lane/.test(error.message ?? ""))) {
    ({ error } = await conn.from("content_calendar").upsert(rows.map(({ sport: _s, lane: _l, ...r }) => r), { onConflict: "day,platform,slot", ignoreDuplicates: true }));
  }
  if (error) throw new Error(`calendar plan: ${error.message}`);
  const replanned = await replanUntouched(rows, conn).catch(() => 0);
  return { slots: rows.length, replanned };
}

/**
 * When the plan itself changes (a new kind of post, a moved time), days that
 * were planned earlier keep their old slots, because the upsert never touches
 * existing rows. A day nobody has worked yet (every regular slot still planned
 * or ready, nobody assigned) is re-laid from the current plan instead.
 */
async function replanUntouched(rows: Array<{ day: string; slot: number; platform: string; kind: string; post_time: string }>, conn: SupabaseClient) {
  const days = [...new Set(rows.map((r) => r.day))];
  if (!days.length) return 0;
  const { data } = await conn.from("content_calendar").select("id, day, slot, platform, kind, post_time, status, assignee").in("day", days).lt("slot", 100);
  const have = (data ?? []) as Array<{ id: string; day: string; slot: number; platform: string; kind: string; post_time: string; status: string; assignee: string | null }>;
  const sig = (r: { slot: number; platform: string; kind: string; post_time: string }) => `${r.slot}|${r.platform}|${r.kind}|${r.post_time.slice(0, 5)}`;
  let n = 0;
  for (const day of days) {
    const want = rows.filter((r) => r.day === day), cur = have.filter((r) => r.day === day);
    if (!cur.length || want.map(sig).sort().join(",") === cur.map(sig).sort().join(",")) continue;
    if (cur.some((r) => !["planned", "ready"].includes(r.status) || r.assignee)) continue;
    const { error } = await conn.from("content_calendar").delete().in("id", cur.map((r) => r.id)).in("status", ["planned", "ready"]);
    if (error) continue;
    const { error: insErr } = await conn.from("content_calendar").upsert(want, { onConflict: "day,platform,slot", ignoreDuplicates: true });
    if (!insErr) n++;
  }
  return n;
}

async function snapshot(): Promise<{ pool: LabPool; intel: LabIntel } | null> {
  const conn = await db();
  const { data } = await conn.from("public_lab_snapshots").select("pool,intel").eq("preset", "ppr").maybeSingle();
  return data ? { pool: data.pool as LabPool, intel: data.intel as LabIntel } : null;
}

const RECAP = new Set(["booms", "duds", "top_performers", "shock", "superlatives"]);

function idsOf(config: unknown): string[] {
  if (!config || typeof config !== "object") return [];
  const c = config as { ids?: unknown; a?: unknown; b?: unknown };
  return [c.ids, c.a, c.b].flatMap((v) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []));
}

/** Build one post's setup: players, headline, size, look and default caption. */
export function buildSlot(row: Pick<CalendarRow, "kind" | "platform" | "look" | "day">, pool: LabPool, intel: LabIntel, recent: Set<string>, now: number, picks: typeof import("./content-picks"), forecasts: import("./prediction-engine").Forecast[], exclude?: Set<string>, market?: Map<string, import("./waiver-picks").MarketSignal>) {
  const kind = adjustKind(row.kind as SlotKind, pool.week);
  const byId = new Map(pool.players.map((p) => [p.id, p]));
  const names = (ids: string[]) => ids.map((id) => byId.get(id)?.name).filter((n): n is string => Boolean(n));
  const ctx = { now, recent, week: RECAP.has(kind) ? intel.lastWeek ?? pool.week : pool.week };
  const seed = Math.floor(Date.parse(`${row.day}T00:00:00Z`) / 86_400_000) + (row.platform === "tiktok" ? 7 : 0);
  if (isTradeKind(kind)) {
    const t = picks.pickTrade(kind, pool.players, intel, ctx, seed, forecasts);
    if (!t) return { kind, config: null, caption: "", error: "No trade cleared the bar today. Build one in the Trade grade desk." };
    const config: TradePost = { kind: "trade_post", preset: "ppr", a: t.a, b: t.b, headline: t.headline, caption: "", look: row.look as NonNullable<TradePost["look"]>, format: row.platform === "tiktok" ? "story" : "portrait" };
    const line = `${names(t.a).join(" + ")} for ${names(t.b).join(" + ")}`;
    const caption = row.platform === "x" ? xPostText(kind, t.headline, [], line) : tiktokCaption(kind, t.headline, [line]);
    return { kind, config, caption, error: null };
  }
  const template = kind as GraphicTemplate;
  const slate = picks.pickSlate(template, pool.players, intel, { ...ctx, format: row.platform === "tiktok" ? "story" : "portrait", ...(exclude ? { exclude } : {}), ...(market ? { market } : {}) }, forecasts);
  const ids = slate.ids;
  const base = starterConfig(template);
  const config: GraphicConfig = {
    ...base, ids, week: ctx.week, look: row.look as GraphicConfig["look"],
    format: row.platform === "tiktok" ? "story" : "portrait", safe: row.platform === "tiktok",
    layout: "editorial", calls: slate.calls, whys: slate.whys, groups: slate.groups,
  };
  const parsed = graphicConfigSchema.safeParse(config);
  const lines = ids.map((id, i) => `${i + 1}. ${names([id])[0] ?? ""}${slate.calls[id] ? ` — ${slate.calls[id]}` : ""}`);
  const caption = row.platform === "x" ? xPostText(kind, base.headline, names(ids)) : tiktokCaption(kind, base.headline, lines);
  return { kind, config: parsed.success ? parsed.data : config, caption, error: slate.issues.length ? slate.issues.join(" ") : null };
}

/* ------------------------------------------------ app and other-sport posts */

interface AppData { games: import("./app-posts").GameLite[] | null; pulls: import("./app-posts").PullLite[] | null; daily: Map<string, import("./app-posts").DailyPlayerLite[]> }

const SCORE_SPORTS = ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaab", "wnba"];

async function gamesAround(now: number) {
  const conn = await db();
  const today = easternDay(now), yesterday = addDays(today, -1);
  const { data } = await conn.from("sport_games").select("sport, away_code, home_code, away_score, home_score, status, status_detail, period, start_time, away_rank, home_rank, leaders, game_date").in("game_date", [yesterday, today]).in("sport", SCORE_SPORTS).limit(400);
  return (data ?? []).map((g: Record<string, unknown>) => ({
    sport: String(g["sport"]), away: String(g["away_code"]), home: String(g["home_code"]), awayScore: Number(g["away_score"] ?? 0), homeScore: Number(g["home_score"] ?? 0),
    status: String(g["status"]), detail: String(g["status_detail"] ?? ""), period: Number(g["period"] ?? 0), start: (g["start_time"] as string | null) ?? null,
    awayRank: (g["away_rank"] as number | null) ?? null, homeRank: (g["home_rank"] as number | null) ?? null, day: String(g["game_date"]),
    leaders: Array.isArray(g["leaders"]) ? (g["leaders"] as { player?: string; stat?: string; team?: string }[]).filter((l) => l.player && l.stat).map((l) => ({ player: String(l.player), stat: String(l.stat), team: l.team ?? "" })) : [],
  }));
}

async function dailyPool(sport: string, data: AppData) {
  const hit = data.daily.get(sport);
  if (hit) return hit;
  const { getLabDaily } = await import("./lab-daily.server");
  const lab = await getLabDaily(sport as "nba" | "nhl" | "mlb" | "ncaaf");
  const list: import("./app-posts").DailyPlayerLite[] = lab.players.map((p) => ({
    id: p.id, name: p.name, team: p.team, pos: p.pos, injury: p.injury, season: p.season, last5: p.last5, gp: p.gp, rostered: p.rostered, proj: p.proj,
    rank: p.rank, recent: p.recent, lastPlayed: p.lastPlayed ?? null, change: p.change, next: p.next ? { date: p.next.date } : null,
    use: p.use ? { now: p.use.now, before: p.use.before } : null,
    ...(typeof p.trade === "number" ? { trade: p.trade } : {}),
  }));
  data.daily.set(sport, list);
  return list;
}

/** Build an app post or an other-sport fantasy post. */
export async function buildAppSlot(row: Pick<CalendarRow, "kind" | "platform" | "look" | "day" | "sport">, data: AppData, recent: Set<string>, now: number) {
  const A = await import("./app-posts");
  const format = row.platform === "tiktok" ? "story" : "portrait";
  const base = { kind: "app_post" as const, caption: "", ids: [] as string[], look: row.look as import("./app-posts").AppPost["look"], format: format as "story" | "portrait", rows: [], games: [], bullets: [] };
  const cap = (headline: string, lines: string[], kind: string) => row.platform === "x" ? xPostText(kind as SlotKind, headline, [], lines.slice(0, 3).join(" · "), row.sport) : tiktokCaption(kind as SlotKind, headline, lines, row.sport);
  if (isFanKind(row.kind)) {
    const pool = await dailyPool(row.sport, data);
    let breakoutIds: string[] = [];
    if (row.kind === "fan_breakouts") {
      const { getLabDaily } = await import("./lab-daily.server");
      const { dailyBreakouts, pickBoard } = await import("./breakout-model");
      const { usageLabel } = await import("./lab-daily");
      const lab = await getLabDaily(row.sport as "nba" | "nhl" | "mlb" | "ncaaf");
      const b = pickBoard(dailyBreakouts(lab.players, "next", (p) => usageLabel(row.sport as "nba", p)));
      breakoutIds = [...b.safe, ...b.bold].map((x) => x.id);
    }
    const { ids, rows } = A.fantasyRows(row.kind as FanMode, pool, recent, breakoutIds, 4, { sport: row.sport, today: easternDay(now) });
    const label = A.SPORT_LABEL[row.sport] ?? row.sport.toUpperCase();
    const headline = A.FAN_KINDS[row.kind as FanMode].title;
    const config = { ...base, type: "list" as const, sport: row.sport, headline, kicker: `${label} fantasy · Last 5 games`, rows, ids, cta: `${label} fantasy, free on BB Sports.` };
    return { config, ids, caption: cap(`${label} fantasy: ${headline.toLowerCase()}`, rows.map((r, i) => `${i + 1}. ${r.title}`), row.kind), error: rows.length ? null : `No ${label} players cleared the bar today.` };
  }
  const kind = row.kind as AppKind;
  if (kind === "app_scores" || kind === "app_tonight") {
    const all = data.games ?? (data.games = await gamesAround(now));
    const yesterday = addDays(easternDay(now), -1), today = easternDay(now);
    const games = kind === "app_scores" ? A.scoresPost(all.filter((g) => (g as { day?: string }).day === yesterday || ((g as { day?: string }).day === today && g.status === "post"))) : A.tonightPost(all.filter((g) => (g as { day?: string }).day === today));
    const sports = [...new Set(games.map((g) => A.SPORT_LABEL[g.sport] ?? g.sport.toUpperCase()))].join(" · ");
    const headline = kind === "app_scores" ? "Last night's best finishes" : "Tonight's must-watch games";
    const config = { ...base, type: "scores" as const, sport: "all", headline, kicker: `${sports || "Live scores"} · BB Sports Live`, games, cta: kind === "app_scores" ? "Live scores, win odds and every play. Free on BB Sports." : "Follow every play live on BB Sports." };
    const lines = games.map((g) => g.as !== null ? `${g.away} ${g.as}, ${g.home} ${g.hs}${g.status.includes("OT") ? " (OT)" : ""}` : `${g.away} at ${g.home}, ${g.status}`);
    return { config, ids: [], caption: cap(headline, lines, kind), error: games.length ? null : kind === "app_scores" ? "No finished games yesterday." : "No games on today's slate yet." };
  }
  if (kind === "app_cards") {
    if (!data.pulls) {
      const { topPulls } = await import("./packs.server");
      const { FINISH_LABEL } = await import("./packs");
      const conn = await db();
      const { pulls } = await topPulls(conn, 10).catch(() => ({ pulls: [] as Awaited<ReturnType<typeof topPulls>>["pulls"] }));
      data.pulls = pulls.map((p) => ({ name: p.card.name, team: p.card.team, finish: p.card.finish, finishLabel: FINISH_LABEL[p.card.finish] ?? String(p.card.finish), serial: p.card.serial, printRun: p.card.printRun, setName: p.card.setName, cardType: p.card.cardType, bbScore: p.card.bbScore }));
    }
    const rows = A.pullRows(data.pulls);
    const headline = "Today's rarest pulls";
    const config = { ...base, type: "list" as const, sport: "all", headline, kicker: "BB Sports Cards · Packs opened today", rows, cta: "One free pack every day. Collect on BB Sports." };
    return { config, ids: [], caption: cap(headline, rows.map((r) => `${r.title} (${r.tag.toLowerCase()})`), kind), error: rows.length ? null : "No standout pulls yet today. Try again tonight." };
  }
  if (kind === "app_games") {
    const G = await import("./games-posts");
    const { GAME_SPORTS } = await import("./games/sports");
    const { serverPack } = await import("./games.server");
    // The week's Games posts take turns: Monday TikTok, Friday X, Friday TikTok.
    const w = new Date(`${row.day}T12:00:00Z`).getUTCDay();
    const slot = w === 5 ? (row.platform === "x" ? 1 : 2) : 0;
    const plan = G.gamesPostPlan(row.day, GAME_SPORTS, slot);
    const post = G.buildGamesPost(await serverPack(plan.sport), plan.game, row.day);
    const config = { ...base, type: (post.rows.length ? "list" : "feature") as "list" | "feature", sport: post.sport, headline: post.headline.slice(0, 100), kicker: post.kicker.slice(0, 80), bullets: post.bullets.map((b) => b.slice(0, 120)).slice(0, 4), rows: post.rows, cta: post.cta, ask: post.ask.slice(0, 120) };
    const caption = row.platform === "x" ? xPostText(kind, post.headline, [], post.lines.join(" · "), row.sport, post.ask) : tiktokCaption(kind, post.headline, post.lines, row.sport, post.ask);
    return { config, ids: [], caption, error: null };
  }
  if (kind === "app_live") {
    const { streamOn, liveTeaser } = await import("./stream-plan");
    const slot = streamOn(row.day);
    if (!slot) return { config: null, ids: [], caption: "", error: "No stream is planned this day." };
    const t = liveTeaser(slot);
    const config = { ...base, type: "feature" as const, sport: "nfl", headline: t.headline, kicker: t.kicker, bullets: t.bullets, cta: t.cta, ask: t.ask };
    return { config, ids: [], caption: tiktokCaption(kind, t.headline, t.lines, "nfl", t.ask), error: null };
  }
  // app_feature: rotate through What's New highlights by day.
  const { RECENT_HIGHLIGHTS, visibleHighlights } = await import("./whats-new");
  const { ballerShown, admin } = await import("./baller.server");
  const { readRebuildPublic } = await import("./rebuild-flag.server");
  const rebuildOn = (await readRebuildPublic().catch(() => ({ enabled: false }))).enabled;
  const highlights = visibleHighlights(RECENT_HIGHLIGHTS, await ballerShown(await admin()), rebuildOn);
  const idx = Math.floor(Date.parse(`${row.day}T00:00:00Z`) / 86_400_000) % Math.max(1, highlights.length);
  const f = A.featureFromHighlight(highlights[idx] ?? "BB Sports: live scores, fantasy and the Lab in one app");
  const config = { ...base, type: "feature" as const, sport: "all", headline: f.headline, kicker: "New on BB Sports", bullets: f.bullets, cta: "Free on the App Store: BB Sports." };
  return { config, ids: [], caption: cap(f.headline, f.bullets, kind), error: null };
}

/**
 * What other NFL managers are doing right now, keyed by Lab player id:
 * Sleeper's trending adds over the last 48 hours and ESPN's week-over-week
 * roster change. Either source failing just leaves it out.
 */
export async function nflMarket(players: LabPlayer[]): Promise<Map<string, import("./waiver-picks").MarketSignal>> {
  const out = new Map<string, import("./waiver-picks").MarketSignal>();
  const [trending, espn] = await Promise.all([
    fetch("https://api.sleeper.app/v1/players/nfl/trending/add?lookback_hours=48&limit=100", { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8_000) })
      .then((r) => (r.ok ? r.json() as Promise<Array<{ player_id?: string; count?: number }>> : []))
      .catch(() => [] as Array<{ player_id?: string; count?: number }>),
    import("./market-roster.server").then((m) => m.readMarketRoster("nfl")).catch(() => null),
  ]);
  const adds = new Map((Array.isArray(trending) ? trending : []).filter((t) => t.player_id && typeof t.count === "number").map((t) => [String(t.player_id), t.count!]));
  const changes = espn?.players ?? {};
  for (const p of players) {
    const a = p.sleeperId ? adds.get(p.sleeperId) : undefined;
    const c = p.espnId ? changes[p.espnId]?.change : undefined;
    if (a === undefined && (c === undefined || c === null)) continue;
    out.set(p.id, { adds: a ?? null, change: c ?? null });
  }
  return out;
}

/** Pick players for every planned post in the next 36 hours (and any just missed). */
export async function prepareUpcoming(now = Date.now(), onlyId?: string, options: { different?: boolean } = {}) {
  const conn = await db();
  let q = conn.from("content_calendar").select("*");
  q = onlyId ? q.eq("id", onlyId) : q.eq("status", "planned").gte("post_at", new Date(now - 3_600_000).toISOString()).lte("post_at", new Date(now + 36 * 3_600_000).toISOString());
  const { data } = await q.order("post_at").limit(80);
  const rows = (data ?? []) as CalendarRow[];
  if (!rows.length) return { prepared: 0 };
  const snap = await snapshot();
  if (!snap) return { prepared: 0, error: "no Lab snapshot" };

  // Nobody repeats within three days of posts.
  const { data: near } = await conn.from("content_calendar").select("id, config").gte("day", addDays(easternDay(now), -3)).lte("day", addDays(easternDay(now), 2)).not("config", "is", null);
  const recent = new Set<string>();
  for (const r of near ?? []) if (!rows.some((x) => x.id === r.id)) for (const id of idsOf(r.config)) recent.add(id);

  const picks = await import("./content-picks");
  const { buildForecasts } = await import("./prediction-engine");
  const forecasts = buildForecasts(snap.pool.players as LabPlayer[], snap.intel);
  // Other managers' adds, read once and only when an NFL graphic is being filled.
  const market = rows.some((r) => !isAppKind(r.kind) && !isFanKind(r.kind)) ? await nflMarket(snap.pool.players as LabPlayer[]).catch(() => undefined) : undefined;
  let prepared = 0;
  const appData: AppData = { games: null, pulls: null, daily: new Map() };
  for (const row of rows) {
    if (isAppKind(row.kind) || isFanKind(row.kind)) {
      const built = await buildAppSlot(row, appData, recent, now).catch((e) => ({ config: null, ids: [] as string[], caption: "", error: e instanceof Error ? e.message : "Couldn't build this post." }));
      for (const id of built.ids) recent.add(id);
      await conn.from("content_calendar").update({ title: built.config?.headline ?? row.title, config: built.config, caption: built.caption, error: built.error, status: "ready", updated_at: new Date().toISOString() }).eq("id", row.id);
      prepared++;
      continue;
    }
    // "New picks" on an already-filled post asks for different players.
    const exclude = options.different ? new Set(idsOf(row.config)) : undefined;
    const built = buildSlot(row, snap.pool, snap.intel, recent, now, picks, forecasts, exclude, market);
    for (const id of idsOf(built.config)) recent.add(id);
    await conn.from("content_calendar").update({
      kind: built.kind, title: built.config && "headline" in built.config ? built.config.headline : titleFor(built.kind),
      config: built.config, caption: built.caption, error: built.error, status: "ready", updated_at: new Date().toISOString(),
    }).eq("id", row.id);
    prepared++;
  }
  return { prepared };
}

/* ------------------------------------------------------------ reminders */

async function adminIds() {
  const conn = await db();
  const { data } = await conn.from("user_roles").select("user_id").eq("role", "admin");
  return (data ?? []).map((r) => r.user_id as string);
}

const APP: Record<string, string> = { x: "X", tiktok: "TikTok", instagram: "Instagram" };
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

/** 20 minutes before a post: remind whoever has the job (admins when nobody is assigned). */
export async function remindDue(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("content_calendar").select("*").is("reminded_at", null).in("status", ["ready", "submitted", "approved"]).gte("post_at", new Date(now).toISOString()).lte("post_at", new Date(now + 20 * 60_000).toISOString());
  const rows = (data ?? []) as CalendarRow[];
  if (!rows.length) return { reminded: 0 };
  const { notify } = await import("./notify.server");
  const admins = await adminIds();
  let reminded = 0;
  for (const r of rows) {
    // An approved X post publishes itself, and the admin's own TikToks are scheduled in his posting sessions: nothing to remind.
    if ((r.platform === "x" && r.status === "approved") || (r.platform !== "x" && !r.assignee)) { await conn.from("content_calendar").update({ reminded_at: new Date(now).toISOString() }).eq("id", r.id); continue; }
    const needsApproval = r.status !== "approved";
    const to = needsApproval && r.platform === "x" ? admins : r.assignee ? [r.assignee] : admins;
    const title = needsApproval && r.platform === "x" ? `Approve by ${clock(r.post_at)}: ${r.title}` : `Time to post on ${APP[r.platform]}: ${r.title}`;
    const body = needsApproval && r.platform === "x" ? "This X post publishes only after approval." : `Scheduled for ${clock(r.post_at)}. Open the calendar for the slides and caption.`;
    await notify(to, "league_announcements", { title, body, path: `/admin/creator?tab=calendar&post=${r.id}` }).catch(() => null);
    await conn.from("content_calendar").update({ reminded_at: new Date(now).toISOString() }).eq("id", r.id);
    reminded++;
  }
  return { reminded };
}

/* ----------------------------------------------------------- publishing */

/** Thrown when someone else (the timer, another tap) is already sending this post. */
export class AlreadySending extends Error {
  constructor() {
    super("This post is already being sent.");
  }
}

/**
 * Post one approved X item now. The row is claimed first (approved/failed →
 * posting) in one conditional update, so the timer, "Publish now" and approving
 * a late post can never send the same post twice.
 */
/** Marks a post mid-send when the table can't hold "posting" yet (before 0222). */
const SENDING = "Sending to X…";

export async function publishX(row: CalendarRow) {
  const conn = await db();
  const { postImageToX, xKeysFrom } = await import("./x-post");
  const keys = xKeysFrom(process.env as Record<string, string | undefined>);
  if (!keys) throw new Error("X isn't connected yet. Add the four X_ secrets in Lovable Cloud.");
  if (!row.image_path) throw new Error("No approved graphic saved for this post. Approve it again.");
  let { data: claimed, error: claimErr } = await conn
    .from("content_calendar")
    .update({ status: "posting", updated_at: new Date().toISOString() })
    .eq("id", row.id)
    .in("status", ["approved", "failed"])
    .select("id")
    .maybeSingle();
  // Before 0222 the table didn't allow "posting" (23514), which made every send look "already sending" and fail silently.
  // Claim with a status the old table allows instead, marked so nothing else picks it up.
  if (claimErr?.code === "23514") {
    ({ data: claimed, error: claimErr } = await conn
      .from("content_calendar")
      .update({ status: "submitted", error: SENDING, updated_at: new Date().toISOString() })
      .eq("id", row.id)
      .in("status", ["approved", "failed"])
      .select("id")
      .maybeSingle());
  }
  if (claimErr) throw new Error(`Couldn't start sending: ${claimErr.message}`);
  if (!claimed) throw new AlreadySending();
  let posted: Awaited<ReturnType<typeof postImageToX>>;
  try {
    const { data: file, error } = await conn.storage.from(BUCKET).download(row.image_path);
    if (error || !file) throw new Error("The approved graphic is missing. Approve it again.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    posted = await postImageToX(keys, btoa(bin), row.caption);
  } catch (e) {
    // Not sent: hand the post back so it can be retried (callers decide approved vs failed).
    await conn.from("content_calendar").update({ status: "approved", updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "posting");
    await conn.from("content_calendar").update({ status: "approved", error: null, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", "submitted").eq("error", SENDING);
    throw e;
  }
  const { error: saveErr } = await conn.from("content_calendar").update({ status: "posted", posted_at: new Date().toISOString(), post_url: posted.url, error: null, image_path: null, updated_at: new Date().toISOString() }).eq("id", row.id);
  if (saveErr) {
    // It's live on X; never let it be sent again. Keep the link so the admin can see it.
    await conn.from("content_calendar").update({ status: "posted", post_url: posted.url, error: `Posted, but saving failed: ${saveErr.message}`.slice(0, 400) }).eq("id", row.id);
  }
  await conn.storage.from(BUCKET).remove([row.image_path]).catch(() => null);
  return posted;
}

/** How late a post may still go out, by kind: previews go stale fast, recaps and evergreen posts don't. */
export function lateWindowMs(kind: string) {
  if (/preview|tonight|slate|start_sit|lineup|gameday|kickoff/i.test(kind)) return 30 * 60_000;
  if (/live|moment/i.test(kind)) return 3 * 3_600_000;
  return 6 * 3_600_000;
}

/** Every 2 minutes: approved X posts whose time has come (up to 6 hours late). */
export async function publishDue(now = Date.now()) {
  const conn = await db();
  // A send that died halfway (worker stopped) stays "posting": flag it instead of risking a double post.
  const { data: stuck } = await conn.from("content_calendar").select("id, title").eq("platform", "x").eq("status", "posting").lt("updated_at", new Date(now - 15 * 60_000).toISOString());
  const { data: stuckOld } = await conn.from("content_calendar").select("id, title").eq("platform", "x").eq("status", "submitted").eq("error", SENDING).lt("updated_at", new Date(now - 15 * 60_000).toISOString());
  for (const r of (stuckOld ?? []) as { id: string; title: string }[]) {
    await conn.from("content_calendar").update({ status: "failed", error: "Sending was interrupted. Check X before posting it again.", updated_at: new Date(now).toISOString() }).eq("id", r.id).eq("status", "submitted");
  }
  for (const r of (stuck ?? []) as { id: string; title: string }[]) {
    await conn.from("content_calendar").update({ status: "failed", error: "Sending was interrupted. Check X before posting it again.", updated_at: new Date(now).toISOString() }).eq("id", r.id).eq("status", "posting");
  }
  const { data } = await conn.from("content_calendar").select("*").eq("platform", "x").eq("status", "approved").lte("post_at", new Date(now).toISOString()).gte("post_at", new Date(now - 7 * 86_400_000).toISOString()).order("post_at").limit(20);
  const all = (data ?? []) as CalendarRow[];
  // Past its window (a "tonight" preview hours late): mark it missed and tell the admin instead of posting.
  const rows: CalendarRow[] = [];
  for (const r of all) {
    if (now - Date.parse(r.post_at) <= lateWindowMs(r.kind)) { rows.push(r); continue; }
    await conn.from("content_calendar").update({ status: "failed", error: "Missed: too late to post this one. Reschedule it or post it now if it still fits.", updated_at: new Date(now).toISOString() }).eq("id", r.id).eq("status", "approved");
    const { notify } = await import("./notify.server");
    await notify(await adminIds(), "league_announcements", { title: `X post missed: ${r.title}`, body: "It was too late to go out. Open the calendar to reschedule it.", path: `/admin/creator?tab=calendar&post=${r.id}` }).catch(() => null);
  }
  // Hand-scheduled TikToks (TikTok Studio) count as posted once their time passes; then the session push, if one is due.
  const scheduled = await settleScheduled(now).catch(() => 0);
  const session = await sessionPush(now).catch(() => ({ session: 0 }));
  await streamReminder(now).catch(() => null);
  let posted = 0, failed = 0;
  for (const r of rows.slice(0, 3)) {
    try { await publishX(r); posted++; } catch (e) {
      if (e instanceof AlreadySending) continue;
      failed++;
      const message = e instanceof Error ? e.message : "X post failed.";
      const retry = /rate limit/i.test(message);
      await conn.from("content_calendar").update({ status: retry ? "approved" : "failed", error: message, updated_at: new Date().toISOString() }).eq("id", r.id);
      if (!retry) {
        const { notify } = await import("./notify.server");
        await notify(await adminIds(), "league_announcements", { title: `X post failed: ${r.title}`, body: message, path: `/admin/creator?tab=calendar&post=${r.id}` }).catch(() => null);
      }
    }
  }
  return { due: rows.length, posted, failed, scheduled, ...session };
}

/* ----------------------------------------------------- posting sessions */

/** Scheduled in TikTok Studio and past their time: posted. */
export async function settleScheduled(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("content_calendar").select("id, post_at").eq("status", "scheduled").lte("post_at", new Date(now).toISOString()).limit(50);
  let n = 0;
  for (const r of (data ?? []) as { id: string; post_at: string }[]) {
    await conn.from("content_calendar").update({ status: "posted", posted_at: r.post_at, updated_at: new Date(now).toISOString() }).eq("id", r.id).eq("status", "scheduled");
    n++;
  }
  return n;
}

/**
 * At the start of each posting session (posting-sessions.ts: weekday mornings
 * 7:30, Saturday 2:30 AM, Sunday 6:45 PM): one push to the admin with what the
 * session holds, opening the calendar's session card. Recap posts in the
 * window are re-picked first so a Sunday-night recap uses the latest data.
 */
export async function sessionPush(now = Date.now()) {
  const { sessionPushDue } = await import("./posting-sessions");
  const s = sessionPushDue(now, easternDay(now));
  if (!s) return { session: 0 };
  const { once, notify } = await import("./notify.server");
  const conn = await db();
  const { data: stale } = await conn.from("content_calendar").select("id, kind").eq("status", "ready").gte("post_at", s.startsAt).lt("post_at", s.endsAt).in("kind", [...RECAP]);
  if (!(await once(`posting-session:${s.key}`))) return { session: 0 };
  for (const r of (stale ?? []) as { id: string }[]) await prepareUpcoming(now, r.id).catch(() => null);
  const { data } = await conn.from("content_calendar").select("platform, status, post_at, assignee").gte("post_at", s.startsAt).lt("post_at", s.endsAt).in("status", ["ready", "submitted", "approved"]);
  const rows = (data ?? []) as Array<{ platform: string; status: string; post_at: string; assignee: string | null }>;
  const tiktok = rows.filter((r) => r.platform === "tiktok" && !r.assignee);
  const x = rows.filter((r) => r.platform === "x" && r.status !== "approved");
  if (!tiktok.length && !x.length) return { session: 0 };
  const first = tiktok.map((r) => r.post_at).sort()[0];
  await notify(await adminIds(), "league_announcements", {
    title: tiktok.length ? `Posting time: ${tiktok.length} TikTok${tiktok.length === 1 ? "" : "s"} to schedule` : `Posting time: ${x.length} X post${x.length === 1 ? "" : "s"} to approve`,
    body: [tiktok.length && first ? `First one goes at ${clock(first)}.` : "", x.length && tiktok.length ? `Plus ${x.length} X post${x.length === 1 ? "" : "s"} to approve.` : "", "Tap Start session: approve, download the pack, schedule in TikTok Studio."].filter(Boolean).join(" "),
    path: "/admin/creator?tab=calendar&session=1",
  }).catch(() => null);
  return { session: tiktok.length + x.length };
}

/**
 * Backup trigger for the X poster, called every minute from the live-scores
 * job (which is known to run): if an approved X post is due, run the same
 * publishDue under the same "social-publish" lock, so a missing or broken
 * 2-minute schedule can never leave approved posts sitting. One cheap count
 * when nothing is due.
 */
export async function kickXPublisher(now = Date.now()) {
  const conn = await db();
  const { count } = await conn
    .from("content_calendar")
    .select("id", { count: "exact", head: true })
    .eq("platform", "x")
    .eq("status", "approved")
    .lte("post_at", new Date(now).toISOString());
  if (!count) return { kicked: false as const };
  const { runJob } = await import("./job-guard.server");
  const out = await runJob("social-publish", 110_000, () => publishDue(now));
  return out.skipped ? { kicked: false as const } : { kicked: true as const, ...out.result };
}

/**
 * Admin: send every failed X post from the last 7 days again. A post that was
 * marked Missed (too late) is moved to now first, so it's inside its window.
 */
export async function retryFailedX(now = Date.now()) {
  const conn = await db();
  const { data } = await conn
    .from("content_calendar")
    .select("id, post_at, kind, image_path")
    .eq("platform", "x")
    .eq("status", "failed")
    .gte("post_at", new Date(now - 7 * 86_400_000).toISOString());
  const rows = (data ?? []) as Array<{ id: string; post_at: string; kind: string; image_path: string | null }>;
  let queued = 0, needsApproval = 0;
  for (const r of rows) {
    // No saved graphic: it has to be approved again (the graphic is made at approval).
    if (!r.image_path) {
      await conn.from("content_calendar").update({ status: "ready", error: "Approve this one again — its graphic wasn't saved.", updated_at: new Date(now).toISOString() }).eq("id", r.id).eq("status", "failed");
      needsApproval++;
      continue;
    }
    const late = now - Date.parse(r.post_at) > lateWindowMs(r.kind);
    await conn.from("content_calendar").update({
      status: "approved", error: null, updated_at: new Date(now).toISOString(),
      ...(late ? { post_at: new Date(now).toISOString() } : {}),
    }).eq("id", r.id).eq("status", "failed");
    queued++;
  }
  if (!queued) return { queued, needsApproval, due: 0, posted: 0, failed: 0 };
  const { runJob } = await import("./job-guard.server");
  const out = await runJob("social-publish", 110_000, () => publishDue(now));
  return { queued, needsApproval, ...(out.skipped ? { due: queued, posted: 0, failed: 0 } : out.result) };
}

/* --------------------------------------------------------- big moments */

const MOMENTS_PER_DAY = 6;

function etClock(ms: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24, m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return { h, m, text: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}

/** Every sport BB Scores exist for. Named in the query so it can use its index (it took 4.7 s without). */
const MOMENT_FEED_SPORTS = ["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "wnba", "nhl", "mlb", "ncaabsb", "soccer"] as const;

/**
 * Every 10 minutes: when a finished game has a huge individual night (a rare
 * BB Score, or any of the per-sport milestone and combination rules in
 * app-posts.bigMoment), add a "Big moment" post for X and TikTok and push
 * the admin to approve it. At most six a day; each performance only once.
 */
export async function watchMoments(now = Date.now()) {
  const conn = await db();
  const today = easternDay(now), yesterday = addDays(today, -1);
  const { data } = await conn.from("player_game_scores").select("athlete_id, athlete_name, team_code, sport, bb_score, headline, stat_line, external_game_id, game_date, updated_at").eq("is_final", true).in("sport", [...MOMENT_FEED_SPORTS]).in("game_date", [yesterday, today]).gte("bb_score", 60).gte("updated_at", new Date(now - 18 * 3_600_000).toISOString()).order("bb_score", { ascending: false }).limit(80);
  const rows = (data ?? []) as Array<{ athlete_id: string; athlete_name: string; team_code: string; sport: string; bb_score: number; headline: string; stat_line: Record<string, number> | null; external_game_id: string }>;
  if (!rows.length) return { moments: 0 };
  const A = await import("./app-posts");
  const { count } = await conn.from("content_calendar").select("id", { count: "exact", head: true }).eq("day", today).eq("kind", "app_moment");
  let room = Math.max(0, MOMENTS_PER_DAY - (count ?? 0));
  if (!room) return { moments: 0 };
  const { once, notify } = await import("./notify.server");
  const admins = await adminIds();
  let made = 0;
  for (const r of rows) {
    if (!room) break;
    const moment = A.bigMoment(r.sport, r.stat_line ?? {}, Number(r.bb_score));
    if (!moment) continue;
    const reason = moment.reason;
    if (!(await once(`moment-post:${r.sport}:${r.external_game_id}:${r.athlete_id}`))) continue;
    const { data: g } = await conn.from("sport_games").select("away_code, home_code, away_score, home_score").eq("sport", r.sport).eq("external_id", r.external_game_id).maybeSingle();
    const result = g ? `Final: ${g.away_code} ${g.away_score}, ${g.home_code} ${g.home_score}` : "Final";
    const hero = A.momentHero({ name: r.athlete_name, team: r.team_code, headline: r.headline, bb: Number(r.bb_score) }, moment, result);
    const label = A.SPORT_LABEL[r.sport] ?? r.sport.toUpperCase();
    // X only (TikTok was too much to schedule by hand): it goes out 25 minutes after it's found; late at night it waits for the morning.
    const late = etClock(now).h >= 23 || etClock(now).h < 7;
    const day = late && etClock(now).h >= 23 ? addDays(today, 1) : today;
    const xTime = late ? "08:52" : etClock(now + 25 * 60_000).text;
    const { count: n } = await conn.from("content_calendar").select("id", { count: "exact", head: true }).eq("day", day).gte("slot", 100);
    const headline = `${r.athlete_name} ${hero.heat === "Historic" ? "made history" : hero.heat === "On fire" ? "was on fire" : "went off"}`;
    for (const [i, platform, time] of [[0, "x", xTime]] as const) {
      const config = { kind: "app_post", type: "moment", sport: r.sport, headline: headline.slice(0, 100), kicker: `${label} · ${reason}`.slice(0, 80), caption: "", rows: [], games: [], bullets: [], ids: [r.athlete_id], hero, cta: "Every game graded live. Free on BB Sports.", look: "headline", format: "portrait" };
      const caption = xPostText("app_moment", `${r.athlete_name}: ${r.headline}`, [], `${reason}. ${result}. BB Score ${hero.score}.`, r.sport);
      await conn.from("content_calendar").insert({ day, slot: 100 + (n ?? 0) + i, platform, sport: r.sport, lane: "app", post_time: time, post_at: easternToUtc(day, time), kind: "app_moment", look: config.look, why: "Big moment: posted while people are still talking about it", title: headline.slice(0, 100), config, caption, status: "ready" });
    }
    await notify(admins, "league_announcements", { title: `Big moment: ${r.athlete_name}`, body: `${r.headline} (${reason}). The X post is ready to approve. It goes out at ${xTime} ET.`, path: "/admin/creator?tab=calendar&review=1" }).catch(() => null);
    room--; made++;
  }
  return { moments: made };
}

/** The 30-minute job. */
/**
 * Once a day at about 8 AM ET: one push to the admin with how many of today's
 * posts are waiting on him. It opens the review queue, so a morning's approvals
 * take one tap to start instead of one push per post.
 */
export async function morningDigest(now = Date.now()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date(now)));
  if (hour < 8 || hour >= 12) return { digest: 0 };
  const conn = await db();
  const today = easternDay(now);
  const { data: mark } = await conn.from("site_settings").select("value").eq("key", "content_digest").maybeSingle();
  if ((mark?.value as { day?: string } | null)?.day === today) return { digest: 0 };
  const { data } = await conn.from("content_calendar").select("platform, post_at").eq("day", today).in("status", ["ready", "submitted"]).gte("post_at", new Date(now).toISOString());
  const rows = (data ?? []) as Array<{ platform: string; post_at: string }>;
  await conn.from("site_settings").upsert({ key: "content_digest", value: { day: today } as never, updated_at: new Date(now).toISOString() });
  if (!rows.length) return { digest: 0 };
  const x = rows.filter((r) => r.platform === "x").length, other = rows.length - x;
  const first = rows.map((r) => r.post_at).sort()[0]!;
  const { notify } = await import("./notify.server");
  await notify(await adminIds(), "league_announcements", {
    title: `${rows.length} post${rows.length === 1 ? "" : "s"} to approve today`,
    body: `${[x ? `${x} on X` : "", other ? `${other} on TikTok` : ""].filter(Boolean).join(", ")}. First one goes at ${clock(first)} ET. Tap to review them in a row.`,
    path: "/admin/creator?tab=calendar&review=1",
  }).catch(() => null);
  return { digest: rows.length };
}

export async function runContentPlan() {
  // Big moments are X only: clear out any TikTok ones left from before (same as 0224, in case that update didn't apply).
  await (await db()).from("content_calendar").update({ status: "skipped", updated_at: new Date().toISOString() }).eq("kind", "app_moment").neq("platform", "x").in("status", ["planned", "ready", "submitted", "approved"]).then(() => null, () => null);
  const plan = await ensurePlan();
  const prep = await prepareUpcoming();
  const reminders = await remindDue();
  // The morning approval digest is replaced by the posting-session push (sessionPush, every 2 minutes in publishDue).
  return { ...plan, ...prep, ...reminders };
}

/**
 * 15 minutes before a planned TikTok LIVE (stream-plan.ts): one push, only
 * when that day's teaser was approved, scheduled or posted.
 */
export async function streamReminder(now = Date.now()) {
  const { streamOn, clock12 } = await import("./stream-plan");
  const today = easternDay(now);
  const slot = streamOn(today);
  if (!slot) return 0;
  const startMs = Date.parse(easternToUtc(today, slot.time));
  if (now < startMs - 20 * 60_000 || now > startMs - 5 * 60_000) return 0;
  const conn = await db();
  const { data } = await conn.from("content_calendar").select("id").eq("day", today).eq("kind", "app_live").in("status", ["approved", "scheduled", "posted"]).limit(1);
  if (!(data ?? []).length) return 0;
  const { once, notify } = await import("./notify.server");
  if (!(await once(`stream-reminder:${today}`))) return 0;
  await notify(await adminIds(), "league_announcements", {
    title: `Going live at ${clock12(slot.time)}: ${slot.title}`,
    body: "Open TikTok LIVE Studio, pin bbsports.app/ask in the chat, and talk through the questions as they come in.",
    path: "/admin/creator?tab=queue",
  }).catch(() => null);
  return 1;
}
