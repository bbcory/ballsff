/**
 * Agent HQ: the nightly checks, the morning briefing, the release report and the two safe
 * automatic fixes. Rules are pure (agent-hq-checks.ts, agent-hq.ts); this file only reads and
 * writes. Everything is saved in site_settings (agent_report:<agent>, agent_fixes), so there
 * is no new table, and nothing here adds a timer: the nightly parts are steps in the cleanup
 * job, the re-run rides on the 5-minute health check and the briefing replaces the daily
 * error push. No paid API is called anywhere in this file.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { HQ_JOBS, buildHq, errorWatch, jobView, runTarget, type JobRunRow } from "./agent-hq";
import { addFix, fixTried, morningBriefing, releaseReport, securitySweep, speedSummary, type FixEntry, type ReleaseInput, type ReleaseReport, type SpeedReport } from "./agent-hq-checks";
import type { SpeedSample } from "./perf-summary";

const HOUR = 3_600_000;

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

async function readSetting<T>(key: string): Promise<T | null> {
  const { data } = await (await db()).from("site_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T | undefined) ?? null;
}

async function writeSetting(key: string, value: unknown) {
  const { error } = await (await db()).from("site_settings").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

const easternDay = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));

async function logFix(entry: FixEntry) {
  const log = (await readSetting<FixEntry[]>("agent_fixes")) ?? [];
  await writeSetting("agent_fixes", addFix(Array.isArray(log) ? log : [], entry));
}

/** Nightly: Speed Scout's per-screen summary of the last day's phone timings, kept 21 days. */
export async function nightlySpeed(now = Date.now()): Promise<number> {
  const s = await db();
  const since = new Date(now - 24 * HOUR).toISOString();
  const rows: SpeedSample[] = [];
  // Phone timings only (a few hundred a day), read in pages so a busy day is never cut short.
  for (let page = 0; page < 5; page += 1) {
    const { data, error } = await s.from("perf_samples").select("source, screen, path, ms, build_ms, detail").eq("source", "phone").gte("at", since).order("at", { ascending: false }).range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as SpeedSample[]));
    if ((data ?? []).length < 1000) break;
  }
  const { summarizeSpeed } = await import("./perf-summary");
  const report = speedSummary(summarizeSpeed(rows), await readSetting<SpeedReport>("agent_report:speed"), easternDay(now), new Date(now).toISOString());
  await writeSetting("agent_report:speed", report);
  return report.flags?.length ?? 0;
}

/** Nightly: Security's sweep of new role grants and rate-limit hits. Counts only; no caller is named. */
export async function nightlySecurity(now = Date.now()): Promise<number> {
  const s = await db();
  const since = new Date(now - 24 * HOUR).toISOString();
  const { data: grants, error } = await s.from("user_roles").select("role, created_at").gte("created_at", since).limit(200);
  if (error) throw new Error(error.message);
  const perKey = new Map<string, number>();
  for (let page = 0; page < 5; page += 1) {
    const { data, error: e2 } = await s.from("rate_limit_hits").select("key").gte("hit_at", since).range(page * 1000, page * 1000 + 999);
    if (e2) break; // the table is optional: the sweep still reports grants
    for (const r of (data ?? []) as Array<{ key: string }>) perKey.set(r.key, (perKey.get(r.key) ?? 0) + 1);
    if ((data ?? []).length < 1000) break;
  }
  const report = securitySweep({ grants: ((grants ?? []) as Array<{ role: string; created_at: string }>).map((g) => ({ role: String(g.role), created_at: g.created_at })), limitCounts: [...perKey.values()] }, easternDay(now), new Date(now).toISOString());
  await writeSetting("agent_report:sec", report);
  return report.flags?.length ?? 0;
}

/**
 * Nightly, after the My Team vs Lab check: when the two disagree, drop the saved fantasy copies of the
 * leagues involved (they rebuild on the next open) and check again. Once per week's finding; if they
 * still disagree the flag stands for the admin.
 */
export async function nightlyProjectionFix(now = Date.now()): Promise<number> {
  const check = await readSetting<{ week?: number; total?: number; diffs?: Array<{ leagueId?: string }> }>("projection_check");
  if (!check || typeof check.week !== "number" || (check.total ?? 0) < 5) return 0;
  const key = `copies:${check.week}`;
  const log = (await readSetting<FixEntry[]>("agent_fixes")) ?? [];
  if (fixTried(Array.isArray(log) ? log : [], key, now, 6 * 24 * HOUR)) return 0;
  const leagues = [...new Set((check.diffs ?? []).map((d) => d.leagueId).filter((id): id is string => typeof id === "string"))].slice(0, 5);
  if (!leagues.length) return 0;
  const s = await db();
  for (const id of leagues) await s.from("fantasy_copies").delete().eq("league_id", id).then(() => null, () => null);
  const again = await (await import("./projection-check.server")).runProjectionCheck().catch(() => null);
  const left = again && "total" in again ? again.total : null;
  await logFix({ key, at: new Date(now).toISOString(), agent: "race", ok: left === 0, text: left === null ? `cleared the saved copies of ${leagues.length} league${leagues.length === 1 ? "" : "s"}; could not re-check` : `cleared the saved copies of ${leagues.length} league${leagues.length === 1 ? "" : "s"}: ${left ? `${left} projections still differ` : "My Team and the Lab match again"}` });
  return leagues.length;
}

/** GitHub's report after a push to main (hook release-report). */
export async function saveRelease(input: ReleaseInput, now = Date.now()): Promise<ReleaseReport> {
  const report = releaseReport(input, await readSetting<ReleaseReport>("agent_report:release"), new Date(now).toISOString());
  await writeSetting("agent_report:release", report);
  return report;
}

/** Calls one of the app's own job endpoints the way the scheduler does. The job's own lease stops overlaps. */
async function callHook(origin: string, job: string, now: number): Promise<{ ok: boolean; text: string }> {
  const target = runTarget(job, now);
  if (!target) return { ok: false, text: "this job can't be run by hand" };
  const { data } = await (await db()).from("job_config").select("value").eq("key", "job_token").maybeSingle();
  const token = (data as { value?: string } | null)?.value;
  if (!token) return { ok: false, text: "job sign-in is not set up" };
  try {
    const res = await fetch(`${origin}${target.path}`, { method: "POST", headers: { "Content-Type": "application/json", "x-job-token": token }, body: JSON.stringify(target.body), signal: AbortSignal.timeout(25_000) });
    if (!res.ok) return { ok: false, text: `the job answered ${res.status}` };
    const body = (await res.json().catch(() => null)) as { skipped?: unknown } | null;
    return { ok: true, text: body?.skipped ? "already running, so it was left alone" : "ran" };
  } catch (e) {
    // A slow job is still running on the server: the next HQ refresh shows how it ended.
    if (e instanceof Error && e.name === "TimeoutError") return { ok: true, text: "started; it is still running" };
    return { ok: false, text: "couldn't reach the job" };
  }
}

/** Site admin taps "Run now" on a job in the HQ. */
export async function runJobNow(job: string): Promise<{ ok: boolean; text: string }> {
  const { getRequest } = await import("@tanstack/react-start/server");
  const origin = new URL((getRequest() as unknown as Request).url).origin;
  const def = HQ_JOBS.find((d) => d.job === job);
  const out = await callHook(origin, job, Date.now());
  if (def) await logFix({ key: `manual:${job}:${Date.now()}`, at: new Date().toISOString(), agent: def.agent, ok: out.ok, text: `run by hand: ${def.label} (${out.text})` }).catch(() => null);
  return out;
}

/**
 * Rides on the 5-minute health check: a job the HQ rules call stopped is called once more, the way the
 * scheduler would. One try per job every 6 hours; after that the flag stands for the admin.
 */
export async function rerunStoppedJobs(origin: string, now = Date.now()): Promise<number> {
  const { data } = await (await db()).from("job_locks").select("job, last_run_at, last_duration_ms, last_result, locked_until").limit(500);
  const rows = new Map(((data ?? []) as JobRunRow[]).map((r) => [r.job, r]));
  const stopped = HQ_JOBS.filter((d) => d.job !== "health-alerts" && rows.has(d.job) && jobView(d, rows.get(d.job), now).state === "late" && runTarget(d.job, now));
  if (!stopped.length) return 0;
  const log = (await readSetting<FixEntry[]>("agent_fixes")) ?? [];
  let tried = 0;
  for (const def of stopped.slice(0, 2)) {
    const key = `rerun:${def.job}`;
    if (fixTried(Array.isArray(log) ? log : [], key, now, 6 * HOUR)) continue;
    const out = await callHook(origin, def.job, now);
    await logFix({ key, at: new Date(now).toISOString(), agent: def.agent, ok: out.ok, text: `re-ran ${def.label} after it stopped (${out.text})` });
    tried += 1;
  }
  return tried;
}

/** The 8:13 AM ET push: what needs the admin (opens the HQ), or yesterday's errors when nothing else does. */
export async function sendMorningBriefing(adminIds: string[], now = Date.now()): Promise<{ sent: number; needs: number; errors: number }> {
  const read = await (await import("./agent-hq.server")).readAgentHq();
  let settings: Record<string, unknown> | null = null;
  try { settings = read.settingsJson ? (JSON.parse(read.settingsJson) as Record<string, unknown>) : null; } catch { settings = null; }
  const state = buildHq({ jobs: read.jobs, settings, errors: read.errors, speed: undefined, lockedOut: read.lockedOut, feedbackNew: read.feedbackNew, lastNoteAt: read.noteRead ? read.lastNoteAt : undefined }, now);
  const watch = errorWatch(read.errors ?? [], now);
  const brief = morningBriefing({ needs: state.totals.needs, titles: state.flags.map((f) => f.title), errors: watch.total, topErrors: watch.packs.map((p) => p.title) });
  if (!brief || !adminIds.length) return { sent: 0, needs: state.totals.needs, errors: watch.total };
  const { notify } = await import("./notify.server");
  const res = await notify(adminIds, "league_announcements", { title: brief.title, body: brief.body, path: "/admin/hq" });
  return { sent: res.sent, needs: state.totals.needs, errors: watch.total };
}
