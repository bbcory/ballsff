import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const target = z.object({ sport: z.string().min(2).max(10), competition: z.string().max(40).optional().default(""), externalGameId: z.string().min(1).max(64) });

export const getGameAlertPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof target>) => target.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("game_alert_prefs")
      .select("events, team_code")
      .eq("user_id", context.userId)
      .eq("sport", data.sport)
      .eq("competition", data.competition)
      .eq("external_game_id", data.externalGameId)
      .maybeSingle();
    const [{ data: device }, { data: notification }] = await Promise.all([
      context.supabase.from("push_device_tokens").select("id").eq("user_id", context.userId).limit(1).maybeSingle(),
      context.supabase.from("notification_preferences").select("push_enabled,game_alerts").eq("user_id", context.userId).maybeSingle(),
    ]);
    return {
      events: (row?.events as string[] | undefined) ?? null,
      teamCode: (row?.team_code as string | null) ?? null,
      ready: Boolean(device) && notification?.push_enabled !== false && notification?.game_alerts !== false,
      hasDevice: Boolean(device),
    };
  });

export const saveGameAlertPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.infer<typeof target> & { events: string[]; teamCode?: string | null }) =>
    target
      .extend({
        events: z.array(z.enum(["start", "score", "first_down", "red_zone", "turnover", "card", "lineup", "extra_time", "penalties", "period_end", "close", "final"])).max(12),
        teamCode: z.string().max(8).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.events.length === 0) {
      await context.supabase
        .from("game_alert_prefs")
        .delete()
        .eq("user_id", context.userId)
        .eq("sport", data.sport)
        .eq("competition", data.competition)
        .eq("external_game_id", data.externalGameId);
      return { ok: true, on: false };
    }
    const { error } = await context.supabase.from("game_alert_prefs").upsert(
      {
        user_id: context.userId,
        sport: data.sport,
        competition: data.competition,
        external_game_id: data.externalGameId,
        events: data.events,
        team_code: data.teamCode ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,sport,competition,external_game_id" },
    );
    if (error) throw new Error("Couldn't save your alerts.");
    return { ok: true, on: true };
  });
