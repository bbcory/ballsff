import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CRON_ALIASES, HQ_AGENTS, HQ_JOBS, HQ_RULES, allowedSilenceMs, buildHq, hqLinkFor, jobView, nextFire, parseCron, prevFire, type HqInput, type JobDef, type JobRunRow } from "../src/lib/agent-hq";
import { EXPECTED_JOBS } from "../src/lib/health-alerts";

const MIN = 60_000;
const HOUR = 60 * MIN;
const at = (s: string) => Date.parse(s);
const iso = (t: number) => new Date(t).toISOString();
/** Tuesday Dec 15, 2026, 3:00:30 PM UTC. */
const NOW = at("2026-12-15T15:00:30Z");

const def = (job: string): JobDef => HQ_JOBS.find((d) => d.job === job)!;
const run = (job: string, lastRun: number | null, extra: Partial<JobRunRow> = {}): JobRunRow => ({ job, last_run_at: lastRun === null ? null : iso(lastRun), last_duration_ms: 1200, last_result: "ok", locked_until: null, ...extra });

/** Every recorded job finished right on its latest scheduled minute. */
function healthyRows(now = NOW): JobRunRow[] {
  return HQ_JOBS.filter((d) => d.recorded).map((d) => {
    const prev = d.crons.map((c) => prevFire(parseCron(c), now)).reduce<number | null>((m, x) => (x !== null && (m === null || x > m) ? x : m), null);
    return run(d.job, prev ?? now - 24 * HOUR);
  });
}

const healthy = (over: Partial<HqInput> = {}): HqInput => ({
  jobs: healthyRows(),
  settings: {
    scoring_check: { week: 14, checkedAt: iso(NOW - 5 * HOUR), compared: 12, diffs: [] },
    projection_check: { week: 15, checkedAt: iso(NOW - 5 * HOUR), compared: 180, total: 0, diffs: [] },
    nfl_week_rollover: { season: 2026, week: 15, rolledAt: iso(NOW - 10 * HOUR), errors: [] },
    health_alerts_sent: {},
  },
  errors: [],
  speed: [],
  lockedOut: [],
  feedbackNew: 0,
  lastNoteAt: iso(NOW - 3 * 24 * HOUR),
  ...over,
});

const agent = (s: ReturnType<typeof buildHq>, id: string) => s.agents.find((a) => a.id === id)!;

describe("agent hq: schedules", () => {
  it("reads steps, ranges and lists", () => {
    const s = parseCron("3-59/5 * * * *");
    expect(s.min[3] && s.min[8] && s.min[58]).toBe(true);
    expect(s.min[0] || s.min[59]).toBe(false);
    expect(parseCron("5 10,11 * * 2").hour.flatMap((on, h) => (on ? [h] : []))).toEqual([10, 11]);
    expect(parseCron("0 0 * * 7").dow[0]).toBe(true);
    expect(() => parseCron("* * * *")).toThrow();
    expect(() => parseCron("61 * * * *")).toThrow();
  });

  it("finds the last and next run of simple schedules", () => {
    const five = parseCron("*/5 * * * *");
    expect(iso(prevFire(five, NOW)!)).toBe("2026-12-15T15:00:00.000Z");
    expect(iso(nextFire(five, NOW)!)).toBe("2026-12-15T15:05:00.000Z");
    const nightly = parseCron("17 9 * * *");
    expect(iso(prevFire(nightly, NOW)!)).toBe("2026-12-15T09:17:00.000Z");
    expect(iso(nextFire(nightly, NOW)!)).toBe("2026-12-16T09:17:00.000Z");
    expect(iso(prevFire(nightly, at("2026-12-15T09:16:59Z"))!)).toBe("2026-12-14T09:17:00.000Z");
  });

  it("handles schedules that only run on some days and hours", () => {
    const pff = parseCron("*/10 11-12 * * 2,3"); // Tuesday and Wednesday, 11:00–12:50 UTC
    expect(iso(prevFire(pff, NOW)!)).toBe("2026-12-15T12:50:00.000Z");
    expect(iso(nextFire(pff, NOW)!)).toBe("2026-12-16T11:00:00.000Z");
    expect(iso(prevFire(pff, at("2026-12-14T08:00:00Z"))!)).toBe("2026-12-09T12:50:00.000Z"); // a Monday looks back to last Wednesday
    const notTuesday = parseCron("7,37 * * * 0,1,3,4,5,6");
    expect(iso(prevFire(notTuesday, NOW)!)).toBe("2026-12-14T23:37:00.000Z");
    expect(iso(nextFire(notTuesday, NOW)!)).toBe("2026-12-16T00:07:00.000Z");
  });
});

describe("agent hq: roster", () => {
  it("seats all 17 agents once", () => {
    expect(HQ_AGENTS).toHaveLength(17);
    expect(new Set(HQ_AGENTS.map((a) => a.id)).size).toBe(17);
  });

  it("gives every job a real agent and a unique name", () => {
    const ids = new Set(HQ_AGENTS.map((a) => a.id));
    expect(HQ_JOBS.every((d) => ids.has(d.agent))).toBe(true);
    expect(new Set(HQ_JOBS.map((d) => d.job)).size).toBe(HQ_JOBS.length);
    for (const d of HQ_JOBS) for (const c of d.crons) expect(() => parseCron(c)).not.toThrow();
  });

  it("covers every scheduled job in docs/move/cron-jobs.sql, with the same schedule", () => {
    const sql = readFileSync("docs/move/cron-jobs.sql", "utf8");
    const scheduled = [...sql.matchAll(/cron\.schedule\('([^']+)',\s*'([^']+)'/g)].map((m) => ({ name: m[1]!, cron: m[2]! }));
    expect(scheduled.length).toBeGreaterThanOrEqual(47);
    const missing = scheduled.filter((s) => !HQ_JOBS.find((d) => d.job === (CRON_ALIASES[s.name] ?? s.name))?.crons.includes(s.cron));
    expect(missing).toEqual([]);
  });

  it("knows every job the health alerts watch", () => {
    for (const job of Object.keys(EXPECTED_JOBS)) expect(def(job)?.recorded).toBe(true);
  });

  it("only links to Site Admin screens", () => {
    for (const a of HQ_AGENTS) for (const l of a.links) expect(l.to.startsWith("/admin")).toBe(true);
  });
});

describe("agent hq: one job", () => {
  it("is fine when it finished on schedule, and says when it runs next", () => {
    const v = jobView(def("value-board-warm"), run("value-board-warm", at("2026-12-15T14:17:20Z")), NOW);
    expect(v.state).toBe("ok");
    expect(v.next).toBe("2026-12-15T16:17:00.000Z");
    expect(v.report).toBe(true);
  });

  it("is running while its lease is held", () => {
    expect(jobView(def("refresh-scores"), run("refresh-scores", NOW - MIN, { locked_until: iso(NOW + 30_000) }), NOW).state).toBe("running");
  });

  it("is failed when the last result is anything but ok", () => {
    const v = jobView(def("espn-sweep"), run("espn-sweep", NOW - MIN, { last_result: "ESPN said no" }), NOW);
    expect(v.state).toBe("failed");
    expect(v.error).toBe("ESPN said no");
  });

  it("gives a minute job ten quiet minutes before calling it stopped", () => {
    expect(allowedSilenceMs(def("refresh-news"), NOW)).toBe(HQ_RULES.minSilenceMs);
    expect(jobView(def("refresh-news"), run("refresh-news", NOW - 9 * MIN), NOW).state).toBe("ok");
    expect(jobView(def("refresh-news"), run("refresh-news", NOW - 12 * MIN), NOW).state).toBe("late");
  });

  it("uses the health alerts' own limits where they exist", () => {
    expect(allowedSilenceMs(def("process-waivers"), NOW)).toBe(EXPECTED_JOBS["process-waivers"]);
    expect(jobView(def("process-waivers"), run("process-waivers", NOW - 50 * MIN), NOW).state).toBe("ok");
    expect(jobView(def("process-waivers"), run("process-waivers", NOW - 80 * MIN), NOW).state).toBe("late");
  });

  it("flags a missed nightly run two hours after it was due, not before", () => {
    const yesterday = at("2026-12-14T09:17:40Z");
    expect(jobView(def("cleanup-nightly"), run("cleanup-nightly", yesterday), at("2026-12-15T10:30:00Z")).state).toBe("ok");
    expect(jobView(def("cleanup-nightly"), run("cleanup-nightly", yesterday), at("2026-12-15T11:30:00Z")).state).toBe("late");
    expect(jobView(def("cleanup-nightly"), run("cleanup-nightly", at("2026-12-15T09:17:40Z")), at("2026-12-16T09:00:00Z")).state).toBe("ok");
  });

  it("does not call a job stopped outside the days it runs", () => {
    // PFF sync runs Tuesday and Wednesday only; on Monday last Wednesday's run is still current.
    const monday = at("2026-12-14T18:00:00Z");
    expect(jobView(def("refresh-pff-nfl"), run("refresh-pff-nfl", at("2026-12-09T12:50:30Z")), monday).state).toBe("ok");
    expect(jobView(def("refresh-pff-nfl"), run("refresh-pff-nfl", at("2026-12-02T12:50:30Z")), monday).state).toBe("late");
  });

  it("lets live fantasy go quiet between games", () => {
    expect(jobView(def("refresh-live"), run("refresh-live", NOW - 16 * MIN), NOW).state).toBe("ok");
    expect(jobView(def("refresh-live"), run("refresh-live", NOW - 25 * MIN), NOW).state).toBe("late");
  });

  it("separates never ran from keeps no record", () => {
    expect(jobView(def("waiver-digest"), undefined, NOW).state).toBe("waiting");
    const v = jobView(def("refresh-standings"), undefined, NOW);
    expect(v.state).toBe("norecord");
    expect(v.next).toBe("2026-12-16T05:05:00.000Z");
  });

  it("never calls a job without a schedule stopped", () => {
    expect(jobView(def("weekly-rankings"), run("weekly-rankings", NOW - 6 * 24 * HOUR), NOW).state).toBe("ok");
  });
});

describe("agent hq: the whole office", () => {
  it("shows a healthy app with nothing needing the admin", () => {
    const s = buildHq(healthy(), NOW);
    expect(s.agents.map((a) => a.id)).toEqual(HQ_AGENTS.map((a) => a.id));
    expect(s.flags).toEqual([]);
    expect(s.gaps).toEqual([]);
    expect(s.totals.failed).toBe(0);
    expect(s.totals.jobsOnTime).toBe(s.totals.jobsTracked);
    expect(s.totals.jobsNoRecord).toBe(HQ_JOBS.filter((d) => !d.recorded).length);
    expect(agent(s, "gm").state).toBe("working");
    expect(agent(s, "gm").line).toBe("Nothing needs you right now");
    expect(agent(s, "feed").state).toBe("working");
    expect(agent(s, "stat").line).toBe("Week 14: all 12 team scores match ESPN");
    expect(agent(s, "race").line).toBe("Week 15: all 180 projections match");
    expect(agent(s, "errors").line).toBe("No errors on anyone's screen in the last day");
    expect(agent(s, "feedback").line).toBe("Nothing waiting on you");
  });

  it("keeps button-only and unconnected agents honest", () => {
    const s = buildHq(healthy(), NOW);
    expect(agent(s, "bug").state).toBe("oncall");
    for (const id of ["release", "sec"]) {
      expect(agent(s, id).state).toBe("idle");
      expect(agent(s, id).pending).toMatch(/Not connected yet/);
      expect(agent(s, id).jobs).toEqual([]);
    }
  });

  it("sends the Data Janitor for coffee when the nightly job is hours away", () => {
    expect(agent(buildHq(healthy(), NOW), "janitor").state).toBe("idle");
    const night = at("2026-12-15T09:20:00Z");
    expect(agent(buildHq(healthy({ jobs: healthyRows(night) }), night), "janitor").state).toBe("working");
  });

  it("turns an agent red when one of its jobs failed, and tells the GM", () => {
    const jobs = healthyRows().map((r) => (r.job === "social-publish" ? { ...r, last_result: "X refused the post" } : r));
    const s = buildHq(healthy({ jobs }), NOW);
    expect(agent(s, "content").state).toBe("failed");
    expect(agent(s, "content").line).toBe("X posts failed");
    expect(s.totals.failed).toBe(1);
    expect(agent(s, "gm").line).toBe("1 thing needs you");
    expect(s.events[0]).toMatchObject({ agent: "content", text: "failed: X posts" });
  });

  it("flags a stopped job on its agent", () => {
    const jobs = healthyRows().map((r) => (r.job === "draft-clock" ? { ...r, last_run_at: iso(NOW - 45 * MIN) } : r));
    const s = buildHq(healthy({ jobs }), NOW);
    expect(agent(s, "commish").state).toBe("flag");
    expect(s.flags).toHaveLength(1);
    expect(s.flags[0]).toMatchObject({ key: "job-late:draft-clock", agent: "commish", title: "Draft clock has stopped" });
    expect(s.flags[0]!.body).toContain("45 minutes");
  });

  it("flags an ESPN score mismatch the way the Health screen does", () => {
    const s = buildHq(healthy({ settings: { scoring_check: { week: 14, checkedAt: iso(NOW - HOUR), compared: 12, diffs: [{ teamName: "Chasin Flowers" }, { teamName: "Team 2" }] } } }), NOW);
    expect(agent(s, "stat").state).toBe("flag");
    expect(s.flags[0]).toMatchObject({ agent: "stat", title: "Week 14 scores don't match ESPN", body: "2 teams: Chasin Flowers, Team 2." });
    expect(s.flags[0]!.link).toEqual({ label: "Scores vs ESPN", to: "/admin/health", find: "Scores vs ESPN" });
  });

  it("only flags projection gaps from five players up", () => {
    const check = (total: number) => buildHq(healthy({ settings: { projection_check: { week: 15, checkedAt: iso(NOW - HOUR), compared: 180, total } } }), NOW);
    expect(agent(check(4), "race").state).toBe("working");
    expect(agent(check(4), "race").line).toBe("Week 15: 4 of 180 projections differ");
    expect(agent(check(HQ_RULES.projectionFlagAt), "race").state).toBe("flag");
  });

  it("reads the health check's own marks for stale live data and a late switchover", () => {
    const s = buildHq(healthy({ settings: { health_alerts_sent: { "seen:live-stale": iso(NOW - 20 * MIN), "live-stale": iso(NOW - 8 * MIN), "rollover-late": iso(NOW - 30 * MIN), "job-failed:x": iso(NOW - 5 * MIN) } } }), NOW);
    expect(s.flags.map((f) => f.key).sort()).toEqual(["live-stale", "rollover-late"]);
    expect(agent(s, "feed").state).toBe("flag");
    expect(agent(s, "commish").state).toBe("flag");
    const old = buildHq(healthy({ settings: { health_alerts_sent: { "live-stale": iso(NOW - 3 * HOUR), "rollover-late": iso(NOW - 3 * HOUR) } } }), NOW);
    expect(old.flags).toEqual([]);
  });

  it("flags a failed switchover step", () => {
    const s = buildHq(healthy({ settings: { nfl_week_rollover: { week: 15, rolledAt: iso(NOW - HOUR), errors: ["Power rankings: timed out"] } } }), NOW);
    expect(agent(s, "commish").flags[0]).toMatchObject({ title: "A switchover step failed", body: "Power rankings: timed out" });
  });

  it("counts app errors like the Health screen and names the worst screen", () => {
    const s = buildHq(healthy({ errors: [{ message: "a", route: "/roster", count: 4, last_seen: iso(NOW) }, { message: "b", route: "/matchup", count: 9, last_seen: iso(NOW) }, { message: "c", route: "/roster", count: 1, last_seen: iso(NOW) }] }), NOW);
    expect(agent(s, "errors").line).toBe("14 errors in the last day, most on /matchup");
    expect(agent(s, "errors").stats[0]).toEqual({ label: "Errors, 24 hours", value: "14" });
    expect(agent(s, "errors").state).toBe("working");
  });

  it("reads phone timings for Speed Scout and ready copies for Cache Warmer", () => {
    const speed = [
      { source: "phone", screen: "My Team", samples: 40, p50: 900, p90: 2100, instantShare: null, buildP50: null },
      { source: "phone", screen: "Matchup", samples: 25, p50: 1840, p90: 3900, instantShare: null, buildP50: null },
      { source: "server", screen: "teamWeek", samples: 300, p50: 40, p90: 900, instantShare: 0.9, buildP50: 800 },
      { source: "server", screen: "weekScoreboard", samples: 100, p50: 60, p90: 1200, instantShare: 0.7, buildP50: 1100 },
    ];
    const s = buildHq(healthy({ speed }), NOW);
    expect(agent(s, "speed").line).toBe("Slowest screen: Matchup, 1.84s typical");
    expect(agent(s, "speed").stats[2]).toEqual({ label: "Timings, 24 hours", value: "65" });
    expect(agent(s, "speed").state).toBe("working");
    expect(agent(s, "cache").stats[0]).toEqual({ label: "Opened from a ready copy", value: "85%" });
    expect(agent(buildHq(healthy({ speed: undefined }), NOW), "speed").line).toBe("Reading the last day of timings");
    expect(agent(buildHq(healthy({ speed: null }), NOW), "speed").line).toBe("Speed timings could not be read");
  });

  it("flags a locked-out request after a day", () => {
    const fresh = buildHq(healthy({ lockedOut: [{ created_at: iso(NOW - 3 * HOUR) }], feedbackNew: 2 }), NOW);
    expect(agent(fresh, "feedback").state).toBe("working");
    expect(agent(fresh, "feedback").line).toBe("1 locked-out request, 2 new feedback notes");
    const stale = buildHq(healthy({ lockedOut: [{ created_at: iso(NOW - 30 * HOUR) }] }), NOW);
    expect(agent(stale, "feedback").state).toBe("flag");
    expect(stale.flags[0]).toMatchObject({ key: "locked-out", body: "Open for 30 hours." });
  });

  it("seats run records it has no line for instead of hiding them", () => {
    const jobs = [...healthyRows(), run("lab-usage-extra-2026", NOW - HOUR), run("brand-new-job", NOW - MIN, { last_result: "boom" }), run("public-gate:refresh-college", NOW)];
    const s = buildHq(healthy({ jobs }), NOW);
    expect(agent(s, "cache").jobs.some((v) => v.job === "lab-usage-extra-2026" && v.label === "Snaps and red zone data (2026)")).toBe(true);
    expect(agent(s, "gm").jobs.some((v) => v.job === "brand-new-job" && v.state === "failed")).toBe(true);
    expect(agent(s, "gm").state).toBe("failed");
    expect(s.agents.flatMap((a) => a.jobs).some((v) => v.job.startsWith("public-gate:"))).toBe(false);
  });

  it("says what it could not read instead of showing green", () => {
    const s = buildHq(healthy({ jobs: null, settings: null, errors: null, lockedOut: null, feedbackNew: null }), NOW);
    expect(s.gaps).toEqual(["job runs", "nightly checks", "app errors", "feedback"]);
    expect(s.totals.jobsTracked).toBe(0);
    expect(s.agents.flatMap((a) => a.jobs).every((v) => v.state === "norecord")).toBe(true);
    expect(s.flags).toEqual([]);
  });

  it("keeps minute-by-minute jobs out of the event feed", () => {
    const s = buildHq(healthy(), NOW);
    expect(s.events.length).toBeGreaterThan(3);
    expect(s.events.some((e) => e.text === "finished: Live scores")).toBe(false);
    expect(s.events.some((e) => e.text === "finished: Trade value boards")).toBe(true);
    expect(s.events.some((e) => e.agent === "stat" && e.text === "checked ESPN scores: all match")).toBe(true);
    expect([...s.events].sort((a, b) => b.at.localeCompare(a.at))).toEqual(s.events);
  });
});

describe("agent hq: what the 3D page may open", () => {
  const s = buildHq(healthy({ settings: { scoring_check: { week: 14, checkedAt: iso(NOW - HOUR), compared: 12, diffs: [{ teamName: "A" }] } } }), NOW);
  it("opens a link the state handed out, matched exactly", () => {
    expect(hqLinkFor(s, "/admin/health", "Scores vs ESPN")).toEqual({ label: "Scores vs ESPN", to: "/admin/health", find: "Scores vs ESPN" });
    expect(hqLinkFor(s, "/admin/feedback", "")).toEqual({ label: "Feedback", to: "/admin/feedback" });
    expect(hqLinkFor(s, "/admin/feedback", undefined)?.to).toBe("/admin/feedback");
  });
  it("ignores anything else", () => {
    expect(hqLinkFor(s, "/admin/people", "")).toBeNull();
    expect(hqLinkFor(s, "https://example.com", "")).toBeNull();
    expect(hqLinkFor(s, "/admin/health", "Something else")).toBeNull();
    expect(hqLinkFor(s, { to: "/admin/health" }, "")).toBeNull();
    expect(hqLinkFor(null, "/admin/health", "")).toBeNull();
  });
});
