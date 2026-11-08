import type { SupabaseClient } from "@supabase/supabase-js";

import { dueIssues, findIssues, type JobRow } from "./health-alerts";

const SENT_KEY = "health_alerts_sent";
const STALE_MS = 5 * 60_000;

/** Checks job results and live-data freshness, and pushes new problems to the site admin. */
export async function runHealthAlerts(now = Date.now()) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // job_locks is not in the generated types.
  const untyped = supabaseAdmin as unknown as SupabaseClient;
  const { data: jobs } = await untyped.from("job_locks").select("job, last_run_at, last_result");

  const staleBefore = new Date(now - STALE_MS).toISOString();
  const [{ count: live }, { count: stale }, { count: nflLive }, { count: nflStale }] = await Promise.all([
    supabaseAdmin.from("sport_games").select("id", { count: "exact", head: true }).eq("status", "in"),
    supabaseAdmin.from("sport_games").select("id", { count: "exact", head: true }).eq("status", "in").lt("updated_at", staleBefore),
    supabaseAdmin.from("nfl_games").select("id", { count: "exact", head: true }).eq("status", "in"),
    supabaseAdmin.from("nfl_games").select("id", { count: "exact", head: true }).eq("status", "in").lt("updated_at", staleBefore),
  ]);

  // Is the NFL week switchover keeping up with the app's week?
  const rollover = await (async () => {
    const { currentWeek } = await import("./lineup.server");
    const { readRolloverMarker } = await import("./nfl-rollover.server");
    const { periodStarts } = await import("./points");
    const [{ season, week }, marker] = await Promise.all([currentWeek(), readRolloverMarker()]);
    const behindWeeks = !marker || marker.season !== season ? (week > 1 ? 1 : 0) : Math.max(0, week - marker.week);
    return { behindWeeks, hoursIntoWeek: (now - periodStarts(now).week) / 3_600_000 };
  })().catch(() => undefined);

  const { staleFeeds } = await import("./event-snapshots.server");
  const staleEventFeeds = await staleFeeds().catch(() => []);

  const issues = findIssues({
    now,
    jobs: (jobs ?? []) as JobRow[],
    liveGames: (live ?? 0) + (nflLive ?? 0),
    staleLiveGames: (stale ?? 0) + (nflStale ?? 0),
    rollover,
    staleEventFeeds,
  });

  const { data: sentRow } = await supabaseAdmin.from("site_settings").select("value").eq("key", SENT_KEY).maybeSingle();
  const lastSent = (sentRow?.value ?? {}) as Record<string, string>;
  const due = dueIssues(issues, lastSent, now);
  if (!due.length) return { issues: issues.length, sent: 0 };

  const { data: admins } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  const adminIds = (admins ?? []).map((a) => a.user_id as string);
  if (adminIds.length) {
    const { notify } = await import("./notify.server");
    const title = due.length === 1 ? due[0]!.title : `${due.length} problems need a look`;
    const body = due.map((i) => (due.length === 1 ? i.body : `${i.title}: ${i.body}`)).join(" · ").slice(0, 300);
    await notify(adminIds, "league_announcements", { title, body, path: "/admin/health" }).catch((e) =>
      console.error("[health-alerts] notify failed", e),
    );
  }
  for (const i of due) console.error("[health-alerts]", i.title, i.body);

  const next = { ...lastSent };
  for (const i of due) next[i.key] = new Date(now).toISOString();
  await supabaseAdmin.from("site_settings").upsert({ key: SENT_KEY, value: next as never, updated_at: new Date(now).toISOString() });
  return { issues: issues.length, sent: due.length };
}
