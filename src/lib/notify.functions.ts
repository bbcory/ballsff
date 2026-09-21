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
  "matchup_swings",
  "weekly_recap",
  "playoffs",
  "daily_picks",
  "league_announcements",
  "game_alerts",
] as const;

export type NotifyKey = (typeof NOTIFY_KEYS)[number];

export interface NotifyPrefs extends Record<NotifyKey, boolean> {
  push_enabled: boolean;
  quiet_hours_enabled: boolean;
  quiet_start: number;
  quiet_end: number;
  timezone_offset_minutes: number;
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
  matchup_swings: true,
  weekly_recap: true,
  playoffs: true,
  daily_picks: true,
  league_announcements: true,
  game_alerts: true,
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
  matchup_swings: z.boolean(),
  weekly_recap: z.boolean(),
  playoffs: z.boolean(),
  daily_picks: z.boolean(),
  league_announcements: z.boolean(),
  game_alerts: z.boolean(),
  push_enabled: z.boolean(),
  quiet_hours_enabled: z.boolean(),
  quiet_start: z.number().int().min(0).max(23),
  quiet_end: z.number().int().min(0).max(23),
  timezone_offset_minutes: z.number().int().min(-840).max(840),
});

/** Save the whole settings screen in one go. */
export const saveNotifyPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: NotifyPrefs) => prefsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("notification_preferences")
      .upsert({ ...data, user_id: context.userId }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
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
  .inputValidator(
    (input: {
      kind: "league" | "dm";
      leagueId?: string;
      threadId?: string;
      body: string;
      mentions?: string[];
      authorName: string;
    }) =>
      z
        .object({
          kind: z.enum(["league", "dm"]),
          leagueId: z.string().uuid().optional(),
          threadId: z.string().uuid().optional(),
          body: z.string().max(4000),
          mentions: z.array(z.string().uuid()).max(30).optional(),
          authorName: z.string().max(80),
        })
        .parse(input),
  )
  .handler(async ({ data, context }) => {
    const n = await import("./notify.server");
    if (data.kind === "league" && data.leagueId) {
      await n.notifyLeagueChat({
        leagueId: data.leagueId,
        authorId: context.userId,
        authorName: data.authorName,
        body: data.body,
        mentions: data.mentions ?? [],
      });
    } else if (data.kind === "dm" && data.threadId) {
      await n.notifyDirectMessage({
        threadId: data.threadId,
        authorId: context.userId,
        authorName: data.authorName,
        body: data.body,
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
