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
import { addFix, cardEconomy, contentNudge, ECONOMY_RULES, fixTried, leagueAudit, morningBriefing, releaseReport, securitySweep, speedSummary, type FixEntry, type ReleaseInput, type ReleaseReport, type SpeedReport } from "./agent-hq-checks";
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
  await logFixes([entry]);
}

/** Several fixes in one write (a batch from the GM's Assistant): one read, one write, so no entry overwrites another. */
export async function logFixes(entries: FixEntry[]) {
  if (!entries.length) return;
  let log = (await readSetting<FixEntry[]>("agent_fixes")) ?? [];
  if (!Array.isArray(log)) log = [];
  for (const e of [...entries].reverse()) log = addFix(log, e);
  await writeSetting("agent_fixes", log);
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
  const out = await clearProjectionCopies(check);
  if (!out.leagues) return 0;
  await logFix({ key, at: new Date(now).toISOString(), agent: "race", ok: out.ok, text: out.text });
  return out.leagues;
}

/**
 * Drop the saved fantasy copies of the leagues in a My Team vs Lab finding (they rebuild on the next open) and run the
 * check again. Shared by the nightly fix above and the GM's Assistant (on the site admin's tap). Returns what happened.
 */
export async function clearProjectionCopies(check?: { diffs?: Array<{ leagueId?: string }> } | null): Promise<{ ok: boolean; leagues: number; text: string }> {
  const c = check ?? (await readSetting<{ diffs?: Array<{ leagueId?: string }> }>("projection_check"));
  const leagues = [...new Set((c?.diffs ?? []).map((d) => d.leagueId).filter((id): id is string => typeof id === "string"))].slice(0, 5);
  if (!leagues.length) return { ok: false, leagues: 0, text: "no league to clear: the finding names none" };
  const s = await db();
  for (const id of leagues) await s.from("fantasy_copies").delete().eq("league_id", id).then(() => null, () => null);
  const again = await (await import("./projection-check.server")).runProjectionCheck().catch(() => null);
  const left = again && "total" in again ? again.total : null;
  const n = `${leagues.length} league${leagues.length === 1 ? "" : "s"}`;
  return { ok: left === 0, leagues: leagues.length, text: left === null ? `cleared the saved copies of ${n}; could not re-check` : `cleared the saved copies of ${n}: ${left ? `${left} projections still differ` : "My Team and the Lab match again"}` };
}

/** Nightly: League Auditor's pass over every in-season, season-long football league (leagueAudit). */
export async function nightlyLeagueAudit(now = Date.now()): Promise<number> {
  const s = await db();
  const { currentWeek } = await import("./lineup.server");
  const { week: nowWeek } = await currentWeek();
  const { data: leagues, error } = await s.from("leagues").select("id, name, league_format").eq("sport", "nfl").eq("status", "in_season").limit(200);
  if (error) throw new Error(error.message);
  const input: import("./agent-hq-checks").AuditLeague[] = [];
  for (const lg of ((leagues ?? []) as Array<{ id: string; name: string; league_format: string | null }>).filter((l) => l.league_format !== "playoff")) {
    const [teams, settings, games, scores, roster] = await Promise.all([
      s.from("teams_v2").select("id").eq("league_id", lg.id),
      s.from("league_settings").select("schedule_json").eq("league_id", lg.id).maybeSingle(),
      s.from("schedule_matchups").select("week, home_team_id, away_team_id, is_playoff").eq("league_id", lg.id).lt("week", nowWeek).limit(1000),
      s.from("team_week_scores").select("team_id, week, actual, is_final").eq("league_id", lg.id).lt("week", nowWeek).limit(1000),
      s.from("roster_spots").select("team_id, player_id").eq("league_id", lg.id).limit(1000),
    ]);
    if (teams.error || games.error || scores.error || roster.error) continue;
    const first = Number((settings.data?.schedule_json as { first_week?: unknown } | null)?.first_week);
    const holders = new Map<string, Set<string>>();
    for (const r of (roster.data ?? []) as Array<{ team_id: string; player_id: string }>) (holders.get(r.player_id) ?? holders.set(r.player_id, new Set()).get(r.player_id)!).add(r.team_id);
    input.push({
      id: lg.id,
      name: lg.name,
      teams: ((teams.data ?? []) as Array<{ id: string }>).map((t) => t.id),
      firstWeek: Number.isFinite(first) && first >= 1 ? Math.floor(first) : 1,
      nowWeek,
      matchups: ((games.data ?? []) as Array<{ week: number; home_team_id: string; away_team_id: string; is_playoff: boolean | null }>).filter((g) => !g.is_playoff && g.home_team_id && g.away_team_id).map((g) => ({ week: g.week, home: g.home_team_id, away: g.away_team_id })),
      scores: ((scores.data ?? []) as Array<{ team_id: string; week: number; actual: number; is_final: boolean | null }>).map((r) => ({ team: r.team_id, week: r.week, actual: Number(r.actual) || 0, final: r.is_final === true })),
      dupPlayers: [...holders.values()].filter((t) => t.size > 1).length,
    });
  }
  const report = leagueAudit(input, new Date(now).toISOString());
  await writeSetting("agent_report:audit", report);
  return report.flags?.length ?? 0;
}

/** Reads every page of a query (Supabase returns at most 1,000 rows a call). */
async function pages<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>, max = 20): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < max; page += 1) {
    const { data, error } = await read(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

/** Nightly: Card Economist's pass over BB Points payouts, balances, numbered cards and 30 days of pulls (cardEconomy). */
export async function nightlyCardEconomy(now = Date.now()): Promise<number> {
  const s = await db();
  const day = 24 * HOUR;
  const since = new Date(now - 15 * day).toISOString();
  const paid = await pages<{ user_id: string; amount: number; reason: string | null; created_at: string }>((a, b) => s.from("predict_ledger").select("user_id, amount, reason, created_at").gt("amount", 0).gte("created_at", since).order("created_at", { ascending: false }).range(a, b));
  const paidByDay = Array.from({ length: 15 }, () => 0);
  const lastDay = new Map<string, { amount: number; reasons: Map<string, number> }>();
  for (const r of paid) {
    const i = Math.floor((now - Date.parse(r.created_at)) / day);
    if (i < 0 || i >= 15) continue;
    paidByDay[i]! += Number(r.amount) || 0;
    if (i === 0) {
      const e = lastDay.get(r.user_id) ?? lastDay.set(r.user_id, { amount: 0, reasons: new Map() }).get(r.user_id)!;
      e.amount += Number(r.amount) || 0;
      const why = (r.reason ?? "other").slice(0, 40);
      e.reasons.set(why, (e.reasons.get(why) ?? 0) + (Number(r.amount) || 0));
    }
  }
  // Accounts are never named here: only how much and why.
  const bigEarners = [...lastDay.values()].filter((e) => e.amount >= ECONOMY_RULES.accountDay).sort((a, b) => b.amount - a.amount)
    .map((e) => ({ amount: e.amount, reasons: [...e.reasons].sort((a, b) => b[1] - a[1]).map(([why]) => why) }));
  const { count: negatives } = await s.from("predict_ledger").select("id", { count: "exact", head: true }).lt("balance_after", 0).gte("created_at", new Date(now - day).toISOString());
  const prints = await pages<{ print_run: number | null; pulled: number | null }>((a, b) => s.from("set_prints").select("print_run, pulled").not("print_run", "is", null).range(a, b));
  const oversold = prints.filter((p) => typeof p.print_run === "number" && typeof p.pulled === "number" && p.pulled > p.print_run).length;
  const opens = await pages<{ results: { cards?: Array<{ finish?: string }> } | null }>((a, b) => s.from("pack_opens").select("results").is("gift_id", null).gte("created_at", new Date(now - 30 * day).toISOString()).range(a, b), 10);
  const finishes: Record<string, number> = {};
  for (const o of opens) for (const c of o.results?.cards ?? []) if (typeof c?.finish === "string") finishes[c.finish] = (finishes[c.finish] ?? 0) + 1;
  const { FINISH_ODDS } = await import("./packs");
  const report = cardEconomy({ packs: opens.length, finishes, odds: FINISH_ODDS, paidByDay, bigEarners, negatives: negatives ?? 0, oversold }, new Date(now).toISOString());
  await writeSetting("agent_report:economy", report);
  return report.flags?.length ?? 0;
}

/** Nightly: Patch Notes and Content Studio nudges (contentNudge). Reads the What's New notes and the content calendar only. */
export async function nightlyContentNudge(now = Date.now()): Promise<number> {
  const s = await db();
  const { data: note } = await s.from("app_updates").select("published_at").eq("status", "published").order("published_at", { ascending: false }).limit(1).maybeSingle();
  const since = new Date(now - 45 * 24 * HOUR).toISOString().slice(0, 10);
  const rows = await pages<{ platform: string | null; status: string | null; post_at: string | null; posted_at: string | null; day: string | null }>((a, b) => s.from("content_calendar").select("platform, status, post_at, posted_at, day").gte("day", since).range(a, b), 10);
  const { data: lastPosted } = await s.from("content_calendar").select("platform, posted_at").not("posted_at", "is", null).order("posted_at", { ascending: false }).limit(200);
  const by = new Map<string, { platform: string; lastPostedAt: string | null; pastDue: number; failed: number; next7: number }>();
  const get = (p: string) => by.get(p) ?? by.set(p, { platform: p, lastPostedAt: null, pastDue: 0, failed: 0, next7: 0 }).get(p)!;
  for (const r of (lastPosted ?? []) as Array<{ platform: string | null; posted_at: string }>) { const e = get(r.platform ?? "other"); if (!e.lastPostedAt) e.lastPostedAt = r.posted_at; }
  const done = new Set(["posted", "skipped", "failed"]);
  const weekAhead = new Date(now + 7 * 24 * HOUR).toISOString();
  for (const r of rows) {
    const e = get(r.platform ?? "other");
    const when = r.post_at ? Date.parse(r.post_at) : NaN;
    if (r.status === "failed" && Number.isFinite(when) && now - when < 30 * 24 * HOUR) e.failed += 1;
    if (!done.has(r.status ?? "") && !r.posted_at && Number.isFinite(when) && when < now - 2 * HOUR) e.pastDue += 1;
    if (!done.has(r.status ?? "") && r.post_at && r.post_at >= new Date(now).toISOString() && r.post_at < weekAhead) e.next7 += 1;
  }
  const out = contentNudge({ lastNoteAt: (note as { published_at?: string } | null)?.published_at ?? null, platforms: [...by.values()].filter((p) => p.platform !== "other").sort((a, b) => a.platform.localeCompare(b.platform)) }, now);
  // Patch Notes' own report now comes from the What's New Writer desk (agent-desks.server runWhatsNewWriter).
  await writeSetting("agent_report:content", out.content);
  return out.content.flags?.length ?? 0;
}

/** GitHub's report after a push to main (hook release-report). */
export async function saveRelease(input: ReleaseInput, now = Date.now()): Promise<ReleaseReport> {
  const report = releaseReport(input, await readSetting<ReleaseReport>("agent_report:release"), new Date(now).toISOString());
  await writeSetting("agent_report:release", report);
  return report;
}

/** Calls one of the app's own job endpoints the way the scheduler does. The job's own lease stops overlaps. */
export async function callHook(origin: string, job: string, now: number): Promise<{ ok: boolean; text: string }> {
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
