import { createHash } from "crypto";
import { periodText, type SportKey } from "./sports-config";
import { winChance } from "./win-probability";
import type { LiveActivitySport, LiveActivityState } from "./live-activity-contract";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function fingerprint(state: LiveActivityState) {
  const stable = { ...state, updatedAt: "" };
  return createHash("sha256").update(JSON.stringify(stable)).digest("hex");
}

function epoch(secondsFromNow: number) {
  return Math.floor(Date.now() / 1000) + secondsFromNow;
}

function realState(followId: string, row: Record<string, unknown>): LiveActivityState {
  const sport = row["sport"] as Exclude<LiveActivitySport, "fantasy">;
  const statusRaw = String(row["status"] ?? "pre");
  const delayed = /delay|postpon|suspend/i.test(String(row["status_detail"] ?? ""));
  const status = delayed ? "delayed" : statusRaw === "in" ? "live" : statusRaw === "post" ? "final" : "pregame";
  const period = periodText(sport as SportKey, Number(row["period"] ?? 0), String(row["period_label"] ?? ""));
  return {
    activityId: followId,
    sport,
    targetId: String(row["external_id"]),
    updatedAt: new Date().toISOString(),
    status,
    homeName: String(row["home_name"] ?? "Home"),
    homeCode: String(row["home_code"] ?? "HOME"),
    homeColor: String(row["home_color"] ?? ""),
    homeScore: Number(row["home_score"] ?? 0),
    awayName: String(row["away_name"] ?? "Away"),
    awayCode: String(row["away_code"] ?? "AWAY"),
    awayColor: String(row["away_color"] ?? ""),
    awayScore: Number(row["away_score"] ?? 0),
    period,
    clock: String(row["clock"] ?? ""),
    detail: String(row["status_detail"] ?? ""),
    deepLink: `/live/${encodeURIComponent(String(row["external_id"]))}?sport=${sport}`,
    staleAt: epoch(status === "live" ? 120 : 1800),
    ...(status === "final" ? { dismissAt: epoch(3600) } : {}),
  };
}

async function fantasyState(followId: string, leagueId: string, matchupId: string): Promise<LiveActivityState | null> {
  const db = await admin();
  const { data: matchup } = await db
    .from("schedule_matchups")
    .select("id, week, home_team_id, away_team_id")
    .eq("id", matchupId)
    .eq("league_id", leagueId)
    .maybeSingle();
  if (!matchup) return null;
  const { getScoreboard } = await import("./lineup.server");
  const board = await getScoreboard(leagueId, matchup.week);
  const game = board.games.find((item) => item.id === matchupId);
  if (!game) return null;
  const chance = winChance(game.home, game.away);
  return {
    activityId: followId,
    sport: "fantasy",
    targetId: matchupId,
    updatedAt: new Date().toISOString(),
    status: chance.decided ? "final" : board.live ? "live" : "pregame",
    homeName: game.home.name,
    homeCode: game.home.abbr || "HOME",
    homeColor: "",
    homeScore: game.home.actual,
    awayName: game.away.name,
    awayCode: game.away.abbr || "AWAY",
    awayColor: "",
    awayScore: game.away.actual,
    period: `Week ${matchup.week}`,
    clock: board.live ? "Live" : chance.decided ? "Final" : "Upcoming",
    detail: `${game.away.liveProjected.toFixed(1)}–${game.home.liveProjected.toFixed(1)} projected`,
    homeProjected: game.home.liveProjected,
    awayProjected: game.away.liveProjected,
    homeWinPct: chance.mine,
    deepLink: `/scores/${matchup.week}/${matchup.home_team_id}`,
    staleAt: epoch(board.live ? 600 : 3600),
    ...(chance.decided ? { dismissAt: epoch(7200) } : {}),
  };
}

async function sendLiveActivityUpdate(activityId: string, state: LiveActivityState, end: boolean) {
  const appId = process.env["ONESIGNAL_APP_ID"];
  const apiKey = process.env["ONESIGNAL_REST_API_KEY"];
  if (!appId || !apiKey) return { ok: false, configured: false, id: null as string | null };
  const event = end ? "end" : "update";
  const eventUpdates = {
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    homeProjected: state.homeProjected ?? null,
    awayProjected: state.awayProjected ?? null,
    homeWinPct: state.homeWinPct ?? null,
    period: state.period,
    clock: state.clock,
    detail: state.detail,
    status: state.status,
    updatedAt: Math.floor(new Date(state.updatedAt).getTime() / 1000),
  };
  const body = {
    event,
    event_updates: eventUpdates,
    name: `bb-${state.sport}-${state.targetId}-${event}`.slice(0, 128),
    contents: { en: `${state.awayCode} ${state.awayScore}–${state.homeScore} ${state.homeCode}` },
    priority: 5,
    ...(end && state.dismissAt ? { dismissal_date: state.dismissAt } : {}),
  };
  const response = await fetch(`https://api.onesignal.com/apps/${encodeURIComponent(appId)}/live_activities/${encodeURIComponent(activityId)}/notifications`, {
    method: "POST",
    headers: { Authorization: `Key ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`[live-activity] OneSignal ${response.status}: ${text}`);
    return { ok: false, configured: true, id: null };
  }
  const parsed = JSON.parse(text) as { id?: string };
  return { ok: true, configured: true, id: parsed.id ?? null };
}

export async function processLiveActivities(sports?: LiveActivitySport[]) {
  const db = await admin();
  let query = db.from("live_activity_follows").select("*").eq("status", "active");
  if (sports?.length) query = query.in("sport", sports);
  const { data: follows } = await query.limit(500);
  if (!follows?.length) return { active: 0, changed: 0, sent: 0, configured: Boolean(process.env["ONESIGNAL_APP_ID"] && process.env["ONESIGNAL_REST_API_KEY"]) };

  const userIds = [...new Set(follows.map((f) => f.user_id))];
  const { data: prefsRows } = await db.from("live_activity_preferences").select("*").in("user_id", userIds);
  const prefs = new Map((prefsRows ?? []).map((row) => [row.user_id, row]));
  let changed = 0;
  let sent = 0;

  for (const follow of follows) {
    const pref = prefs.get(follow.user_id);
    if (pref && (!pref.enabled || !pref[follow.sport as keyof typeof pref])) continue;
    let state: LiveActivityState | null = null;
    if (follow.sport === "fantasy" && follow.league_id && follow.matchup_id) {
      state = await fantasyState(follow.id, follow.league_id, follow.matchup_id).catch(() => null);
    } else if (follow.external_event_id) {
      const { data: game } = await db.from("sport_games").select("*").eq("sport", follow.sport).eq("competition", follow.competition ?? "").eq("external_id", follow.external_event_id).maybeSingle();
      if (game) state = realState(follow.id, game as Record<string, unknown>);
    }
    if (!state) continue;
    const fp = fingerprint(state);
    if (fp !== follow.last_fingerprint) changed += 1;
    const end = state.status === "final";
    const { data: registrations } = await db
      .from("live_activity_registrations")
      .select("id, activity_id")
      .eq("follow_id", follow.id)
      .is("revoked_at", null);
    let deliveredForFollow = 0;
    for (const registration of registrations ?? []) {
      const { data: prior } = await db
        .from("live_activity_update_log")
        .select("id")
        .eq("registration_id", registration.id)
        .eq("fingerprint", fp)
        .eq("event_kind", end ? "end" : "update")
        .maybeSingle();
      if (prior) continue;
      const result = await sendLiveActivityUpdate(registration.activity_id, state, end);
      if (!result.ok) continue;
      const { error } = await db.from("live_activity_update_log").insert({ registration_id: registration.id, fingerprint: fp, event_kind: end ? "end" : "update", provider_message_id: result.id });
      if (!error) {
        sent += 1;
        deliveredForFollow += 1;
      }
    }
    const now = new Date().toISOString();
    const deliveredFinal = end && deliveredForFollow > 0;
    await db.from("live_activity_follows").update({ last_state: JSON.parse(JSON.stringify(state)), last_fingerprint: fp, updated_at: now, ...(deliveredFinal ? { status: "ended", ended_at: now } : {}) }).eq("id", follow.id);
  }
  return { active: follows.length, changed, sent, configured: Boolean(process.env["ONESIGNAL_APP_ID"] && process.env["ONESIGNAL_REST_API_KEY"]) };
}