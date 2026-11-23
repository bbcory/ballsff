import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const NOTIFY_KEYS = [
  "chat_all",
  "chat_mentions",
  "direct_messages",
  "trades",
  "waivers",
  "player_news",
  "roster_moves",
  "draft",
  "draft_reminders",
  "lineup_reminders",
  "matchup_results",
  "weekly_recap",
  "playoffs",
  "daily_picks",
  "league_announcements",
  "game_alerts",
  "cards",
  "friend_polls",
  "lab_alerts",
  "brackets",
  "points",
  "live_picks",
  "rivalry",
  "knockout",
  "games",
  "league_pickups",
  "projection_moves",
] as const;

export type NotifyKey = (typeof NOTIFY_KEYS)[number];

export interface NotifyPrefs extends Record<NotifyKey, boolean> {
  push_enabled: boolean;
  quiet_hours_enabled: boolean;
  quiet_start: number;
  quiet_end: number;
  timezone_offset_minutes: number;
  /** IANA zone name from the phone ("America/New_York"); quiet hours follow it through daylight saving. */
  time_zone?: string | null;
}

const DEFAULTS: NotifyPrefs = {
  chat_all: false,
  chat_mentions: true,
  direct_messages: true,
  trades: true,
  waivers: true,
  player_news: true,
  roster_moves: true,
  draft: true,
  draft_reminders: true,
  lineup_reminders: true,
  matchup_results: true,
  weekly_recap: true,
  playoffs: true,
  daily_picks: true,
  league_announcements: true,
  game_alerts: true,
  cards: true,
  friend_polls: true,
  lab_alerts: true,
  brackets: true,
  points: true,
  live_picks: true,
  rivalry: true,
  knockout: true,
  games: true,
  league_pickups: false,
  projection_moves: false,
  push_enabled: true,
  quiet_hours_enabled: false,
  quiet_start: 22,
  quiet_end: 8,
  timezone_offset_minutes: 0,
};

/** The signed-in user's notification settings (defaults when never saved). */
export const getNotifyPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!data) return { prefs: DEFAULTS };
    const merged: Record<string, unknown> = { ...DEFAULTS };
    for (const key of Object.keys(DEFAULTS)) {
      const value = (data as Record<string, unknown>)[key];
      if (typeof value === "boolean" || typeof value === "number") {
        merged[key] = value;
      }
    }
    const prefs = merged as unknown as NotifyPrefs;
    return { prefs };
  });

const prefsSchema = z.object({
  chat_all: z.boolean(),
  chat_mentions: z.boolean(),
  direct_messages: z.boolean(),
  trades: z.boolean(),
  waivers: z.boolean(),
  player_news: z.boolean(),
  roster_moves: z.boolean(),
  draft: z.boolean(),
  draft_reminders: z.boolean(),
  lineup_reminders: z.boolean(),
  matchup_results: z.boolean(),
  weekly_recap: z.boolean(),
  playoffs: z.boolean(),
  daily_picks: z.boolean(),
  league_announcements: z.boolean(),
  game_alerts: z.boolean(),
  cards: z.boolean(),
  friend_polls: z.boolean(),
  lab_alerts: z.boolean(),
  brackets: z.boolean().optional().default(true),
  points: z.boolean().optional().default(true),
  live_picks: z.boolean().optional().default(true),
  rivalry: z.boolean().optional().default(true),
  knockout: z.boolean().optional().default(true),
  games: z.boolean().optional().default(true),
  league_pickups: z.boolean().optional().default(false),
  projection_moves: z.boolean().optional().default(false),
  push_enabled: z.boolean(),
  quiet_hours_enabled: z.boolean(),
  quiet_start: z.number().int().min(0).max(23),
  quiet_end: z.number().int().min(0).max(23),
  timezone_offset_minutes: z.number().int().min(-840).max(840),
  time_zone: z.string().max(64).nullable().optional(),
});

/** Save the whole settings screen in one go. */
export const saveNotifyPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: NotifyPrefs) => prefsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const upsert = (row: Record<string, unknown>) =>
      context.supabase.from("notification_preferences").upsert(row as never, { onConflict: "user_id" });
    const { validTimeZone } = await import("./notify-burst");
    const zone = data.time_zone && validTimeZone(data.time_zone) ? data.time_zone : null;
    const { time_zone: _tz, ...base } = data;
    let { error } = await upsert({ ...base, ...(zone ? { time_zone: zone } : {}), user_id: context.userId });
    // Before 0261 adds the League pickups switch, save everything else.
    if (error && /league_pickups/.test(error.message)) {
      const { league_pickups: _lp2, ...rest } = base;
      ({ error } = await upsert({ ...rest, ...(zone ? { time_zone: zone } : {}), user_id: context.userId }));
    }
    // Before migration 0211 the time_zone column doesn't exist yet.
    if (error && /time_zone/.test(error.message)) ({ error } = await upsert({ ...base, user_id: context.userId }));
    // Before 0213 adds the newer switches (brackets, points, live picks, rivalry, knockout), save the rest.
    // Before 0216 adds the Games switch, save everything else.
    if (error && /games/.test(error.message)) {
      const { games: _g, ...rest } = base;
      ({ error } = await upsert({ ...rest, ...(zone ? { time_zone: zone } : {}), user_id: context.userId }));
    }
    if (error && /brackets|points|live_picks|rivalry|knockout/.test(error.message)) {
      const { brackets: _b, points: _pt, live_picks: _lp, rivalry: _rv, knockout: _ko, ...rest } = base;
      ({ error } = await upsert({ ...rest, ...(zone ? { time_zone: zone } : {}), user_id: context.userId }));
    }
    // Before a migration adds a newer switch (Cards 0205, Lab 0210), save everything else.
    if (error && /friend_polls|lab_alerts/.test(error.message)) {
      const { friend_polls: _p, lab_alerts: _l, ...rest } = base;
      ({ error } = await upsert({ ...rest, user_id: context.userId }));
    }
    if (error && /cards/.test(error.message)) {
      const { cards: _cards, friend_polls: _p, lab_alerts: _l, ...rest } = base;
      ({ error } = await upsert({ ...rest, user_id: context.userId }));
    }
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Keep the saved time zone current (travel, daylight saving). Called once a day
 * per device; only updates people who already have a settings row.
 */
export const syncTimeZone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { timeZone: string; offset: number }) =>
    z.object({ timeZone: z.string().max(64), offset: z.number().int().min(-840).max(840) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { validTimeZone } = await import("./notify-burst");
    if (!validTimeZone(data.timeZone)) return { ok: false };
    const { error } = await context.supabase
      .from("notification_preferences")
      .update({ time_zone: data.timeZone, timezone_offset_minutes: data.offset } as never)
      .eq("user_id", context.userId);
    if (error) await context.supabase.from("notification_preferences").update({ timezone_offset_minutes: data.offset } as never).eq("user_id", context.userId);
    return { ok: true };
  });

/** Devices where this account has notifications turned on. */
export const myPushDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("push_device_tokens")
      .select("id, platform, updated_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false });
    return { devices: data ?? [] };
  });

/** Turn notifications off for one device. */
export const removePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_device_tokens")
      .delete()
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Called right after a chat message saves, so the right people get pinged. */
export const notifyChatSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { kind: "league" | "dm"; messageId: string; leagueId?: string; threadId?: string; body?: string; mentions?: string[]; authorName?: string }) =>
    z
      .object({
        kind: z.enum(["league", "dm"]),
        messageId: z.string().uuid(),
        // Older builds still send these; they're ignored — everything is read from the saved message.
        leagueId: z.string().uuid().optional(),
        threadId: z.string().uuid().optional(),
        body: z.string().max(4000).optional(),
        mentions: z.array(z.string().uuid()).max(30).optional(),
        authorName: z.string().max(80).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const n = await import("./notify.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    // The push is tied to a real message the caller just sent: text, room and mentions come from the saved row.
    const table = data.kind === "league" ? "chat_messages" : "dm_messages";
    const { data: msg } = await db.from(table).select("*").eq("id", data.messageId).maybeSingle();
    if (!msg || msg.user_id !== context.userId) return { ok: false };
    if (Date.now() - new Date(msg.created_at).getTime() > 5 * 60_000) return { ok: false };
    if (!(await n.once(`chat-push:${data.messageId}`))) return { ok: true };
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`chat-push:${context.userId}`, 60, 12))) return { ok: false };
    // The sender's name comes from their profile, never from the request, so nobody can push as someone else.
    const { data: me } = await db.from("profiles").select("display_name, username").eq("user_id", context.userId).maybeSingle();
    const authorName = String(me?.display_name || me?.username || "Someone").slice(0, 80);
    const { sanitizeShare, sharePreview } = await import("./chat-share");
    const share = sanitizeShare(msg.attachment);
    const note = String(msg.body ?? "").slice(0, 4000);
    const body = share
      ? (note ? `${note} · ${sharePreview(share)}` : sharePreview(share)).slice(0, 4000)
      : note || (msg.image_path ? "Sent a photo" : msg.attachment ? "Shared something" : "");
    if (data.kind === "league" && msg.league_id) {
      // Only active members can alert a league, and only other members can be mentioned.
      const { data: members } = await db.from("league_members").select("user_id").eq("league_id", msg.league_id).eq("status", "active");
      const ids = new Set(((members ?? []) as { user_id: string }[]).map((m) => m.user_id));
      if (!ids.has(context.userId)) return { ok: false };
      const mentions = Array.isArray(msg.mentions) ? (msg.mentions as string[]) : [];
      await n.notifyLeagueChat({
        leagueId: msg.league_id,
        authorId: context.userId,
        authorName,
        body,
        mentions: mentions.filter((id) => ids.has(id)),
      });
    } else if (data.kind === "dm" && msg.thread_id) {
      await n.notifyDirectMessage({
        threadId: msg.thread_id,
        authorId: context.userId,
        authorName,
        body,
      });
    }
    return { ok: true };
  });

/** Send yourself a test alert so you can confirm it reaches the phone. */
export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { sendPushToUsers } = await import("./push.server");
    return sendPushToUsers([context.userId], {
      title: "BB Sports",
      body: "Notifications are working.",
      path: "/",
    });
  });
