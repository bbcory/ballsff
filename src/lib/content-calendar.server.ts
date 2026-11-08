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
import { addDays, adjustKind, easternDay, easternToUtc, isTradeKind, planDay, tiktokCaption, TRADE_KINDS, xPostText, type Platform, type SlotKind } from "./content-plan";
import type { LabIntel } from "./lab-boards";
import type { LabPlayer, LabPool } from "./lab";
import type { Json } from "@/integrations/supabase/types";

export const BUCKET = "social-posts";

export interface CalendarRow {
  id: string; day: string; slot: number; platform: Platform; post_time: string; post_at: string; kind: string; look: string; why: string; title: string;
  config: Json; caption: string; status: string; assignee: string | null; image_path: string | null; approved_by: string | null; approved_at: string | null;
  posted_by: string | null; posted_at: string | null; post_url: string | null; error: string | null; notes: string; reminded_at: string | null; updated_at: string;
}

export async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // content_calendar is newer than the generated types.
  return supabaseAdmin as unknown as SupabaseClient;
}

export function titleFor(kind: string) {
  return isTradeKind(kind) ? TRADE_KINDS[kind].title : templateInfo(kind as GraphicTemplate).title;
}

/* ------------------------------------------------------------- planning */

/** Add any missing slots for today through `days` ahead. Existing rows are never touched. */
export async function ensurePlan(days = 21, today = easternDay()) {
  const conn = await db();
  const rows = [];
  for (let i = 0; i <= days; i++) {
    const day = addDays(today, i);
    for (const p of planDay(day)) rows.push({ day, slot: p.slot, platform: p.platform, post_time: p.time, post_at: easternToUtc(day, p.time), kind: p.kind, look: p.look, why: p.why, title: titleFor(p.kind) });
  }
  const { error } = await conn.from("content_calendar").upsert(rows, { onConflict: "day,platform,slot", ignoreDuplicates: true });
  if (error) throw new Error(`calendar plan: ${error.message}`);
  return { slots: rows.length };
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
export function buildSlot(row: Pick<CalendarRow, "kind" | "platform" | "look" | "day">, pool: LabPool, intel: LabIntel, recent: Set<string>, now: number, picks: typeof import("./content-picks"), forecasts: import("./prediction-engine").Forecast[]) {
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
  const ids = picks.pickGraphic(template, pool.players, intel, ctx, forecasts);
  const base = starterConfig(template);
  const config: GraphicConfig = {
    ...base, ids, week: ctx.week, look: row.look as GraphicConfig["look"],
    format: row.platform === "tiktok" ? "story" : "portrait", safe: row.platform === "tiktok",
    layout: ids.length >= 3 ? "list" : "stack",
  };
  const parsed = graphicConfigSchema.safeParse(config);
  const caption = row.platform === "x" ? xPostText(kind, base.headline, names(ids)) : tiktokCaption(kind, base.headline, names(ids).map((n, i) => `${i + 1}. ${n}`));
  return { kind, config: parsed.success ? parsed.data : config, caption, error: ids.length ? null : "No player cleared the bar for this post. Pick players in the builder." };
}

/** Pick players for every planned post in the next 36 hours (and any just missed). */
export async function prepareUpcoming(now = Date.now(), onlyId?: string) {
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
  let prepared = 0;
  for (const row of rows) {
    const built = buildSlot(row, snap.pool, snap.intel, recent, now, picks, forecasts);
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
    // An approved X post publishes itself: nothing to remind.
    if (r.platform === "x" && r.status === "approved") { await conn.from("content_calendar").update({ reminded_at: new Date(now).toISOString() }).eq("id", r.id); continue; }
    const needsApproval = r.status !== "approved";
    const to = needsApproval && r.platform === "x" ? admins : r.assignee ? [r.assignee] : admins;
    const title = needsApproval && r.platform === "x" ? `Approve by ${clock(r.post_at)}: ${r.title}` : `Time to post on ${APP[r.platform]}: ${r.title}`;
    const body = needsApproval && r.platform === "x" ? "This X post publishes only after approval." : `Scheduled for ${clock(r.post_at)}. Open the calendar for the slides and caption.`;
    await notify(to, "league_announcements", { title, body, path: "/admin/creator" }).catch(() => null);
    await conn.from("content_calendar").update({ reminded_at: new Date(now).toISOString() }).eq("id", r.id);
    reminded++;
  }
  return { reminded };
}

/* ----------------------------------------------------------- publishing */

/** Post one approved X item now. */
export async function publishX(row: CalendarRow) {
  const conn = await db();
  const { postImageToX, xKeysFrom } = await import("./x-post");
  const keys = xKeysFrom(process.env as Record<string, string | undefined>);
  if (!keys) throw new Error("X isn't connected yet. Add the four X_ secrets in Lovable Cloud.");
  if (!row.image_path) throw new Error("No approved graphic saved for this post. Approve it again.");
  const { data: file, error } = await conn.storage.from(BUCKET).download(row.image_path);
  if (error || !file) throw new Error("The approved graphic is missing. Approve it again.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const posted = await postImageToX(keys, btoa(bin), row.caption);
  await conn.from("content_calendar").update({ status: "posted", posted_at: new Date().toISOString(), post_url: posted.url, error: null, image_path: null, updated_at: new Date().toISOString() }).eq("id", row.id);
  await conn.storage.from(BUCKET).remove([row.image_path]).catch(() => null);
  return posted;
}

/** Every 2 minutes: approved X posts whose time has come (up to 6 hours late). */
export async function publishDue(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("content_calendar").select("*").eq("platform", "x").eq("status", "approved").lte("post_at", new Date(now).toISOString()).gte("post_at", new Date(now - 6 * 3_600_000).toISOString()).order("post_at").limit(3);
  const rows = (data ?? []) as CalendarRow[];
  let posted = 0, failed = 0;
  for (const r of rows) {
    try { await publishX(r); posted++; } catch (e) {
      failed++;
      const message = e instanceof Error ? e.message : "X post failed.";
      const retry = /rate limit/i.test(message);
      await conn.from("content_calendar").update({ status: retry ? "approved" : "failed", error: message, updated_at: new Date().toISOString() }).eq("id", r.id);
      if (!retry) {
        const { notify } = await import("./notify.server");
        await notify(await adminIds(), "league_announcements", { title: `X post failed: ${r.title}`, body: message, path: "/admin/creator" }).catch(() => null);
      }
    }
  }
  return { due: rows.length, posted, failed };
}

/** The 30-minute job. */
export async function runContentPlan() {
  const plan = await ensurePlan();
  const prep = await prepareUpcoming();
  const reminders = await remindDue();
  return { ...plan, ...prep, ...reminders };
}
