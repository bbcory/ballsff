/**
 * Agent HQ nightly checks and outside reports: the pure rules (tested). Each returns an
 * AgentReport, the small row saved in site_settings as agent_report:<agent> that the HQ
 * reads (agent-hq.ts). I/O is in agent-hq-checks.server.ts. No timers of their own: the
 * nightly ones are steps in the existing cleanup job.
 */
import type { AgentReport } from "./agent-hq";
import type { SpeedRow } from "./perf-summary";

export const CHECK_RULES = {
  /** Speed: a screen is flagged when its typical time is this much above its own recent norm... */
  slowerTimes: 1.3,
  /** ...and by at least this many milliseconds... */
  slowerMs: 300,
  /** ...with at least this many timings that day and this many earlier days to compare with. */
  minTimings: 20,
  minDays: 3,
  /** Days of per-screen history kept in the report. */
  keepDays: 21,
  /** Security: one caller hitting a limit this many times in a day is a flag. */
  limitHits: 50,
  /** Release: launch code growing by this share since the last report is a flag. */
  launchGrowth: 0.05,
} as const;

/** One day of phone timings per fantasy screen: typical time (ms) and how many timings. */
export interface SpeedDay { day: string; screens: Record<string, { p50: number; n: number }> }
export interface SpeedReport extends AgentReport { days: SpeedDay[] }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)]! : 0; };
const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/**
 * Speed Scout's nightly summary. `rows` are the last day's Speed rows (phone timings only count);
 * `prev` is yesterday's report. A screen is flagged when it is slower than its own last 7 days.
 */
export function speedSummary(rows: SpeedRow[], prev: SpeedReport | null, day: string, at: string): SpeedReport {
  const screens: SpeedDay["screens"] = {};
  for (const r of rows) if (r.source === "phone" && r.samples > 0) screens[r.screen] = { p50: Math.round(r.p50), n: r.samples };
  const history = (Array.isArray(prev?.days) ? prev!.days : []).filter((d) => d && typeof d.day === "string" && d.day !== day && d.screens);
  const flags: NonNullable<AgentReport["flags"]> = [];
  for (const [screen, today] of Object.entries(screens)) {
    const past = history.slice(-7).map((d) => d.screens[screen]?.p50).filter((v): v is number => typeof v === "number");
    if (today.n < CHECK_RULES.minTimings || past.length < CHECK_RULES.minDays) continue;
    const norm = median(past);
    if (today.p50 >= norm * CHECK_RULES.slowerTimes && today.p50 - norm >= CHECK_RULES.slowerMs) {
      flags.push({ key: `slow:${screen}:${day}`, title: `${screen} got slower`, body: `Typical time ${secs(today.p50)} over ${today.n} timings, against ${secs(norm)} on its last ${past.length} days.` });
    }
  }
  const measured = Object.entries(screens).sort((a, b) => b[1].p50 - a[1].p50);
  return {
    at,
    line: flags.length ? flags[0]!.title : measured.length ? `${measured.length} screens timed last night, none slower than its norm` : "No phone timings in the last day",
    flags,
    days: [...history, { day, screens }].slice(-CHECK_RULES.keepDays),
  };
}

/** Security's nightly sweep: new role grants in the last day, and callers that kept hitting a rate limit. */
export function securitySweep(input: { grants: Array<{ role: string; created_at: string }>; limitCounts: number[] }, day: string, at: string): AgentReport {
  const count = (role: string) => input.grants.filter((g) => g.role === role).length;
  const admins = count("admin");
  const creators = count("creator");
  const over = input.limitCounts.filter((n) => n >= CHECK_RULES.limitHits).length;
  const flags: NonNullable<AgentReport["flags"]> = [];
  if (admins) flags.push({ key: `admin-grant:${day}`, title: `${admins} new admin grant${admins === 1 ? "" : "s"}`, body: "An account was given site admin in the last day. Only you should have it." });
  if (creators) flags.push({ key: `creator-grant:${day}`, title: `${creators} new creator grant${creators === 1 ? "" : "s"}`, body: "Check it is one you made (Creator Studio access)." });
  if (over) flags.push({ key: `rate-limit:${day}`, title: `${over} caller${over === 1 ? "" : "s"} kept hitting a rate limit`, body: `${CHECK_RULES.limitHits} or more blocked tries from the same caller in a day.` });
  return {
    at,
    line: flags.length ? flags[0]!.title : "No new admin or creator grants, no rate-limit spikes",
    stats: [{ label: "New admin grants", value: String(admins) }, { label: "New creator grants", value: String(creators) }, { label: "Callers over a limit", value: String(over) }],
    flags,
  };
}

export interface ReleaseInput { sha: string; ci: string; startupBytes?: number | undefined; url?: string | undefined }
export interface ReleaseReport extends AgentReport { sha: string; startupBytes: number | null }

/** Release Checker: what GitHub reported after a push to main, compared with the report before it. */
export function releaseReport(input: ReleaseInput, prev: ReleaseReport | null, at: string): ReleaseReport {
  const sha = input.sha.slice(0, 7);
  const ok = input.ci === "success";
  const bytes = typeof input.startupBytes === "number" && input.startupBytes > 0 ? Math.round(input.startupBytes) : null;
  const before = typeof prev?.startupBytes === "number" ? prev.startupBytes : null;
  const flags: NonNullable<AgentReport["flags"]> = [];
  if (!ok) flags.push({ key: `ci:${sha}`, title: "Tests or type check failed on main", body: `Push ${sha} came back "${input.ci.slice(0, 20)}" on GitHub. Don't Publish until it is green.` });
  if (bytes !== null && before !== null && before > 0 && bytes >= before * (1 + CHECK_RULES.launchGrowth)) {
    flags.push({ key: `launch:${sha}`, title: "Launch code grew", body: `${Math.round(before / 1024)} KB → ${Math.round(bytes / 1024)} KB since the push before (${Math.round((bytes / before - 1) * 100)}% more).` });
  }
  return {
    at,
    sha,
    startupBytes: bytes ?? before,
    line: flags.length ? flags[0]!.title : `Push ${sha} passed tests and type check`,
    stats: [{ label: "Last push", value: sha, at }, { label: "Tests and types", value: ok ? "Passed" : "Failed" }, ...(bytes !== null ? [{ label: "Launch code", value: `${Math.round(bytes / 1024)} KB` }] : [])],
    flags,
  };
}

/** One line of the automatic-fix log (site_settings agent_fixes, newest first, 30 kept). */
export interface FixEntry { key: string; at: string; agent: string; text: string; ok: boolean }

/** True when this fix was already tried for this problem recently: a fix runs once, then the flag stands. */
export function fixTried(log: FixEntry[], key: string, now: number, withinMs: number): boolean {
  return log.some((e) => e.key === key && now - Date.parse(e.at) < withinMs);
}

export const addFix = (log: FixEntry[], entry: FixEntry): FixEntry[] => [entry, ...log.filter((e) => e && typeof e.key === "string")].slice(0, 30);

/** The morning push: what needs the admin, in one line. Null = nothing worth a push. */
export function morningBriefing(input: { needs: number; titles: string[]; errors: number; topErrors: string[] }): { title: string; body: string } | null {
  if (input.needs > 0) {
    return { title: `${input.needs} thing${input.needs === 1 ? "" : "s"} need${input.needs === 1 ? "s" : ""} you`, body: [...input.titles.slice(0, 3), ...(input.errors ? [`${input.errors} app error${input.errors === 1 ? "" : "s"} in the last day`] : [])].join(" · ").slice(0, 300) };
  }
  if (input.errors > 0) return { title: `${input.errors} app error${input.errors === 1 ? "" : "s"} in the last day`, body: input.topErrors.slice(0, 3).join(" · ").slice(0, 300) };
  return null;
}
