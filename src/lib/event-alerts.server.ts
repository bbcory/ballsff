/**
 * Push alerts for NASCAR, F1, golf and tennis events. Uses the same per-game
 * prefs (game_alert_prefs, keyed by event id) and dedupe log (game_alert_log)
 * as team sports. What changed since the last pass is decided by pure
 * eventAlertChanges() against a small stored state per event.
 */
import type { EventDetail } from "./event-sports-types";
import { eventAlertChanges, eventAlertState, type EventAlertState } from "./event-alerts";
import { notify } from "./notify.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function claimLog(sport: string, competition: string, id: string, kind: string, ref: string) {
  const db = await admin();
  const key = { sport, competition, external_game_id: id, kind, ref };
  const { data: existing } = await db.from("game_alert_log").select("id,status,attempted_at").match(key).maybeSingle();
  if (existing?.status === "sent") return null;
  if (existing?.status === "pending" && Date.now() - new Date(existing.attempted_at).getTime() < 2 * 60_000) return null;
  if (existing) {
    await db.from("game_alert_log").update({ status: "pending", attempted_at: new Date().toISOString() }).eq("id", existing.id);
    return existing.id as string;
  }
  const { data, error } = await db.from("game_alert_log").insert({ ...key, status: "pending" }).select("id").maybeSingle();
  return error ? null : ((data?.id as string | undefined) ?? null);
}

export async function runEventAlerts(details: EventDetail[]) {
  if (details.length === 0) return { sent: 0 };
  const db = await admin();
  let sent = 0;
  for (const d of details) {
    const { data: prefs } = await db
      .from("game_alert_prefs")
      .select("user_id, events, competition")
      .eq("sport", d.sport)
      .eq("external_game_id", d.id);
    const subs = (prefs ?? []) as Array<{ user_id: string; events: string[]; competition: string }>;
    if (subs.length === 0) continue;

    const stateKey = `alerts:${d.sport}:${d.id}`;
    const { data: row } = await db.from("event_snapshots").select("payload").eq("key", stateKey).maybeSingle();
    const prev = (row?.payload as EventAlertState | null) ?? null;
    const next = eventAlertState(d, prev);
    const changes = eventAlertChanges(prev, next, d);
    await db
      .from("event_snapshots")
      .upsert({ key: stateKey, sport: d.sport, kind: "alerts", payload: next, fetched_at: new Date().toISOString(), ok_at: new Date().toISOString() }, { onConflict: "key" })
      .then(() => null, () => null);
    // The first pass only records where things stand; nothing is "new" yet.
    if (!prev) continue;

    const competition = subs[0]?.competition ?? "";
    for (const c of changes) {
      const users = subs.filter((s) => (s.events ?? []).includes(c.event)).map((s) => s.user_id);
      if (users.length === 0) continue;
      const logId = await claimLog(d.sport, competition, d.id, c.event, c.ref);
      if (!logId) continue;
      try {
        const result = await notify(users, "game_alerts", {
          title: c.title,
          body: c.body,
          path: `/live/event/${d.sport}/${encodeURIComponent(d.id)}${competition ? `?competition=${encodeURIComponent(competition)}` : ""}`,
        });
        const n = result.sent ?? 0;
        sent += n;
        await db.from("game_alert_log").update({ status: n > 0 ? "sent" : "failed", sent_count: n }).eq("id", logId);
      } catch (e) {
        await db.from("game_alert_log").update({ status: "failed", last_error: e instanceof Error ? e.message.slice(0, 500) : "push failed" }).eq("id", logId);
      }
    }
  }
  return { sent };
}
