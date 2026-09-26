import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isLiveActivitySport, type LiveActivitySport } from "./live-activity-contract";

type RealTarget = { sport: Exclude<LiveActivitySport, "fantasy">; competition?: string; externalEventId: string };
type FantasyTarget = { sport: "fantasy"; leagueId: string; matchupId: string };

export const getLiveActivityFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: RealTarget | FantasyTarget) => data)
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("live_activity_follows")
      .select("id, status")
      .eq("user_id", context.userId)
      .eq("sport", data.sport)
      .eq("status", "active");
    query = data.sport === "fantasy"
      ? query.eq("league_id", data.leagueId).eq("matchup_id", data.matchupId)
      : query.eq("competition", data.competition ?? "").eq("external_event_id", data.externalEventId);
    const { data: follow } = await query.maybeSingle();
    return { follow: follow ?? null };
  });

export const startLiveActivityFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: RealTarget | FantasyTarget) => data)
  .handler(async ({ data, context }) => {
    if (!isLiveActivitySport(data.sport)) throw new Error("Unsupported sport.");
    if (data.sport === "fantasy") {
      const { data: member } = await context.supabase
        .from("league_members")
        .select("user_id")
        .eq("league_id", data.leagueId)
        .eq("user_id", context.userId)
        .eq("status", "active")
        .maybeSingle();
      if (!member) throw new Error("You are not in this league.");
      const { data: matchup } = await context.supabase
        .from("schedule_matchups")
        .select("id")
        .eq("id", data.matchupId)
        .eq("league_id", data.leagueId)
        .maybeSingle();
      if (!matchup) throw new Error("Matchup not found.");
    } else {
      const { data: game } = await context.supabase
        .from("sport_games")
        .select("external_id")
        .eq("sport", data.sport)
        .eq("competition", data.competition ?? "")
        .eq("external_id", data.externalEventId)
        .maybeSingle();
      if (!game) throw new Error("Game not found.");
    }

    let existing = context.supabase
      .from("live_activity_follows")
      .select("id")
      .eq("user_id", context.userId)
      .eq("sport", data.sport)
      .eq("status", "active");
    existing = data.sport === "fantasy"
      ? existing.eq("league_id", data.leagueId).eq("matchup_id", data.matchupId)
      : existing.eq("competition", data.competition ?? "").eq("external_event_id", data.externalEventId);
    const { data: found } = await existing.maybeSingle();
    if (found) return { followId: found.id };

    const createQuery = data.sport === "fantasy"
      ? context.supabase.from("live_activity_follows").insert({
          user_id: context.userId,
          sport: "fantasy",
          league_id: data.leagueId,
          matchup_id: data.matchupId,
        })
      : context.supabase.from("live_activity_follows").insert({
          user_id: context.userId,
          sport: data.sport,
          competition: data.competition ?? "",
          external_event_id: data.externalEventId,
        });
    const { data: created, error } = await createQuery.select("id").single();
    if (error) throw error;
    return { followId: created.id };
  });

export const stopLiveActivityFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { followId: string }) => data)
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const { error } = await context.supabase
      .from("live_activity_follows")
      .update({ status: "ended", ended_at: now, updated_at: now })
      .eq("id", data.followId)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const registerLiveActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { followId: string; activityId: string; pushToken: string; expiresAt?: string }) => data)
  .handler(async ({ data, context }) => {
    const { data: follow } = await context.supabase
      .from("live_activity_follows")
      .select("id")
      .eq("id", data.followId)
      .eq("user_id", context.userId)
      .eq("status", "active")
      .maybeSingle();
    if (!follow) throw new Error("Live Activity follow not found.");
    const { error } = await context.supabase.from("live_activity_registrations").upsert({
      user_id: context.userId,
      follow_id: data.followId,
      activity_id: data.activityId.slice(0, 200),
      push_token: data.pushToken.slice(0, 512),
      expires_at: data.expiresAt ?? null,
      revoked_at: null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,activity_id" });
    if (error) throw error;
    return { ok: true };
  });

export const getLiveActivityPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("live_activity_preferences").select("*").eq("user_id", context.userId).maybeSingle();
    return { prefs: data ?? { user_id: context.userId, enabled: true, nfl: true, nba: true, mlb: true, nhl: true, soccer: true, ncaaf: true, ncaam: true, ncaaw: true, fantasy: true } };
  });

export const saveLiveActivityPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: Record<LiveActivitySport | "enabled", boolean>) => data)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("live_activity_preferences").upsert({ user_id: context.userId, ...data, updated_at: new Date().toISOString() });
    if (error) throw error;
    return { ok: true };
  });