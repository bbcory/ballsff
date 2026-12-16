import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CRON_ALIASES, HQ_AGENTS, HQ_JOBS, HQ_RULES, allowedSilenceMs, buildHq, errorWatch, hqFlagFor, hqLinkFor, jobView, nextAcks, runTarget, nextFire, parseCron, prevFire, type HqInput, type JobDef, type JobRunRow } from "../src/lib/agent-hq";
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
  it("seats all 35 agents once", () => {
    expect(HQ_AGENTS).toHaveLength(35);
    expect(new Set(HQ_AGENTS.map((a) => a.id)).size).toBe(35);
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

  it("only links to in-app screens (working desks may open the screen their work is for)", () => {
    for (const a of HQ_AGENTS) for (const l of a.links) expect(l.to).toMatch(/^\/[a-z]/);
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
    const v = jobView(def("purge-job-logs"), undefined, NOW);
    expect(v.state).toBe("norecord");
    expect(v.next).toBe("2026-12-16T04:17:00.000Z");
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
    expect(agent(s, "release").pending).toMatch(/Not connected yet/);
    for (const id of ["release", "sec", "audit", "economy"]) {
      expect(agent(s, id).state).toBe("idle");
      expect(agent(s, id).pending).toBeTruthy();
      expect(agent(s, id).jobs).toEqual([]);
    }
  });

  it("sends the Data Janitor for coffee when the nightly job is hours away", () => {
    expect(agent(buildHq(healthy(), NOW), "janitor").state).toBe("idle");
    const night = at("2026-12-15T09:20:00Z");
    expect(agent(buildHq(healthy({ jobs: healthyRows(night) }), night), "janitor").state).toBe("working");
  });

  it("turns an agent red when one of its jobs failed, and tells the GM", () => {
    const jobs = healthyRows().map((r) => (r.job === "social-publish" ? { ...r, last_result: "Buffer refused the post" } : r));
    const s = buildHq(healthy({ jobs }), NOW);
    expect(agent(s, "posts").state).toBe("failed");
    expect(agent(s, "posts").line).toBe("Post Agent: Buffer hand-off failed");
    expect(s.totals.failed).toBe(1);
    expect(agent(s, "gm").line).toBe("1 thing needs you");
    expect(s.events[0]).toMatchObject({ agent: "posts", text: "failed: Post Agent: Buffer hand-off" });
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
    const old = iso(NOW - 5 * 24 * HOUR);
    const s = buildHq(healthy({ errors: [{ message: "a", route: "/roster", count: 4, last_seen: iso(NOW), first_seen: old }, { message: "b", route: "/matchup", count: 9, last_seen: iso(NOW), first_seen: old }, { message: "c", route: "/roster", count: 1, last_seen: iso(NOW), first_seen: old }, { message: "d", route: "/trades", count: 50, last_seen: iso(NOW - 3 * 24 * HOUR), first_seen: old }] }), NOW);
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

describe("agent hq: error rules", () => {
  const row = (message: string, route: string, count: number, hoursAgo: number, firstHoursAgo: number) => ({ message, route, count, last_seen: iso(NOW - hoursAgo * HOUR), first_seen: iso(NOW - firstHoursAgo * HOUR), stack: "at x (app.js:1)", user_agent: "iPhone" });

  it("flags an error that started today once it keeps happening", () => {
    expect(errorWatch([row("boom", "/dynasty", 2, 1, 5)], NOW).flags).toEqual([]);
    const w = errorWatch([row("boom", "/dynasty", 4, 1, 5)], NOW);
    expect(w.flags).toHaveLength(1);
    expect(w.flags[0]).toMatchObject({ title: "New error on /dynasty" });
    expect(w.flags[0]!.key.startsWith("error-new:")).toBe(true);
    expect(w.flags[0]!.body).toContain("4 hits");
  });

  it("flags an older error only when it runs far above its own week", () => {
    const steady = [row("slow", "/roster", 12, 2, 200), row("slow", "/roster", 70, 60, 200)]; // 10 a day before
    expect(errorWatch(steady, NOW).flags).toEqual([]);
    const spike = [row("slow", "/roster", 12, 2, 200), row("slow", "/roster", 7, 60, 200)]; // 1 a day before
    expect(errorWatch(spike, NOW).flags[0]).toMatchObject({ title: "Error spiking on /roster" });
    expect(errorWatch([row("slow", "/roster", 9, 2, 200)], NOW).flags).toEqual([]); // under ten hits
  });

  it("counts the day the way Health does and builds an evidence pack per top error", () => {
    const w = errorWatch([row("boom", "/dynasty", 4, 1, 5), row("old", "/roster", 30, 100, 150)], NOW);
    expect(w).toMatchObject({ total: 4, kinds: 1, topRoute: "/dynasty" });
    expect(w.packs).toHaveLength(1);
    expect(w.packs[0]!.text).toContain("Error: boom");
    expect(w.packs[0]!.text).toContain("Screen: /dynasty");
    expect(w.packs[0]!.text).toContain("Hits: 4 in the last 24 hours");
    expect(w.packs[0]!.text).toContain("at x (app.js:1)");
  });

  it("puts the flag on Error Watcher and the packs on the state", () => {
    const s = buildHq(healthy({ errors: [row("boom", "/dynasty", 4, 1, 5)] }), NOW);
    expect(agent(s, "errors").state).toBe("flag");
    expect(s.packs).toHaveLength(1);
  });
});

describe("agent hq: handled flags, hand runs and reports", () => {
  const failing = () => healthyRows().map((r) => (r.job === "espn-sweep" ? { ...r, last_result: "ESPN said no" } : r));

  it("treats a failed run as a flag that can be marked handled", () => {
    const s = buildHq(healthy({ jobs: failing() }), NOW);
    const f = agent(s, "stat").flags[0]!;
    expect(f).toMatchObject({ kind: "failed", title: "ESPN moves into the linked league failed", body: "ESPN said no", run: "espn-sweep" });
    expect(s.totals).toMatchObject({ needs: 1, failed: 1, flags: 0 });
    const acked = buildHq(healthy({ jobs: failing(), settings: { agent_acks: { [f.key]: iso(NOW - MIN) } } }), NOW);
    expect(agent(acked, "stat").state).toBe("working");
    expect(agent(acked, "stat").handled).toHaveLength(1);
    expect(acked.totals.needs).toBe(0);
    expect(agent(acked, "gm").line).toBe("Nothing needs you right now");
  });

  it("flags the next failure again after an earlier one was handled", () => {
    const first = agent(buildHq(healthy({ jobs: failing() }), NOW), "stat").flags[0]!;
    const later = failing().map((r) => (r.job === "espn-sweep" ? { ...r, last_run_at: iso(NOW - 30_000) } : r));
    const s = buildHq(healthy({ jobs: later, settings: { agent_acks: { [first.key]: iso(NOW - HOUR) } } }), NOW);
    expect(agent(s, "stat").state).toBe("failed");
  });

  it("only accepts keys of flags it is holding, and keeps the handled list small", () => {
    const s = buildHq(healthy({ jobs: failing() }), NOW);
    expect(hqFlagFor(s, agent(s, "stat").flags[0]!.key)?.agent).toBe("stat");
    expect(hqFlagFor(s, "made-up")).toBeNull();
    expect(hqFlagFor(s, 42)).toBeNull();
    const next = nextAcks({ old: iso(NOW - 40 * 24 * HOUR), keep: iso(NOW - HOUR), drop: iso(NOW - HOUR) }, "new", true, NOW);
    expect(Object.keys(next).sort()).toEqual(["drop", "keep", "new"]);
    expect(Object.keys(nextAcks(next, "drop", false, NOW)).sort()).toEqual(["keep", "new"]);
  });

  it("lets only frequent, harmless jobs be run by hand, through the scheduler's own endpoint", () => {
    expect(runTarget("espn-sweep", NOW)).toEqual({ path: "/api/public/hooks/espn-sweep", body: {} });
    expect(runTarget("nfl-week-touchup", NOW)).toEqual({ path: "/api/public/hooks/nfl-week-rollover", body: { mode: "touchup" } });
    for (const job of ["cleanup-nightly", "waiver-digest", "error-digest", "refresh-pff-nfl", "lab-alerts", "projection-watch", "refresh-standings", "purge-job-logs", "weekly-rankings", "nope"]) expect(runTarget(job, NOW)).toBeNull();
  });

  it("connects an agent once its report exists, and carries the report's flags", () => {
    const s = buildHq(healthy({ settings: { "agent_report:sec": { at: iso(NOW - 2 * HOUR), line: "No new admin or creator grants", stats: [{ label: "New grants", value: "0" }], flags: [] }, "agent_report:release": { at: iso(NOW - HOUR), line: "Last push failed CI", flags: [{ key: "ci:abc", title: "CI failed on main", body: "Tests failed on abc1234." }] } } }), NOW);
    expect(agent(s, "sec").pending).toBeUndefined();
    expect(agent(s, "sec").line).toBe("No new admin or creator grants");
    expect(agent(s, "sec").state).toBe("working");
    expect(agent(s, "release").state).toBe("flag");
    expect(agent(s, "release").flags[0]).toMatchObject({ key: "report:release:ci:abc", title: "CI failed on main" });
  });
});

describe("agent hq: the live rows of Dec 15, 2026", () => {
  // A cut of the real run records at 4:29 PM UTC that day, with the cases that are easy to misjudge.
  const at0 = at("2026-12-15T16:29:19Z");
  const live: JobRunRow[] = [
    run("refresh-live", at("2026-12-15T16:14:46Z")),             // quiet between games: 14 minutes is normal
    run("projection-watch", at("2026-12-14T23:37:12Z")),          // never runs on Tuesdays
    run("waiver-digest", at("2026-12-09T01:41:04Z")),             // Wednesdays only
    run("refresh-pff-nfl", at("2026-12-15T12:50:11Z")),           // its Tuesday window closed at 12:50
    run("refresh-events", at("2026-12-15T16:28:43Z"), { locked_until: "2026-12-15T16:29:55Z" }),
    run("cleanup-nightly", at("2026-12-15T09:17:58Z")),
    run("market-roster-mlb", at("2026-12-15T06:52:50Z"), { last_result: "Memory limit exceeded before EOF." }),
    run("sync-espn-hoops", at("2026-10-21T10:14:20Z")),           // retired jobs still have a row
    run("correct-current-fantasy-stats", at("2026-11-01T23:07:48Z")),
  ];
  const s = buildHq(healthy({
    jobs: live,
    settings: {
      scoring_check: { week: 14, checkedAt: "2026-12-15T09:17:53.046Z", compared: 10, diffs: Array.from({ length: 9 }, (_, i) => ({ teamName: `Team ${i}` })) },
      projection_check: { week: 15, checkedAt: "2026-12-15T09:17:51.891Z", compared: 374, total: 0 },
      health_alerts_sent: { "job-silent:nfl-week-rollover": "2026-12-15T06:35:12.601Z", "live-stale": "2026-11-29T17:35:46.112Z", "event-feeds-stale:GOLF": "2026-11-22T16:10:42.199Z" },
    },
    errors: [{ message: "TypeError: n.getQueryData(gt.queryKey) is not a function", route: "/dynasty", count: 4, last_seen: "2026-12-15T02:47:50Z", first_seen: "2026-12-15T02:24:34Z" }],
    lockedOut: [{ created_at: "2026-11-14T04:43:42Z" }],
    lastNoteAt: "2026-10-30T11:19:52Z",
  }), at0);
  const state = (job: string) => s.agents.flatMap((a) => a.jobs).find((v) => v.job === job)?.state;

  it("calls none of the quiet jobs stopped", () => {
    for (const job of ["refresh-live", "projection-watch", "waiver-digest", "refresh-pff-nfl", "cleanup-nightly"]) expect(state(job)).toBe("ok");
    expect(state("refresh-events")).toBe("running");
  });

  it("hides retired jobs and keeps the real failure", () => {
    expect(state("sync-espn-hoops")).toBeUndefined();
    expect(state("correct-current-fantasy-stats")).toBeUndefined();
    expect(agent(s, "cache").state).toBe("failed");
    expect(agent(s, "cache").flags[0]).toMatchObject({ title: "Roster % from ESPN (mlb) failed", body: "Memory limit exceeded before EOF." });
  });

  it("raises what was really open that afternoon and nothing else", () => {
    expect(agent(s, "stat").flags.map((f) => f.title)).toEqual(["Week 14 scores don't match ESPN"]);
    expect(agent(s, "feedback").flags[0]).toMatchObject({ key: "locked-out", body: "Open for 31 days." });
    expect(agent(s, "errors").flags[0]).toMatchObject({ title: "New error on /dynasty" });
    expect(agent(s, "feed").flags).toEqual([]);
    expect(agent(s, "commish").flags).toEqual([]);
    expect(agent(s, "race").line).toBe("Week 15: all 374 projections match");
  });
});

describe("viewerHq (Dec 15, 2026: others may watch, never edit or see private detail)", () => {
  it("keeps the room and strips every private detail and every action", async () => {
    const { viewerHq } = await import("@/lib/agent-hq");
    const s = {
      at: "2026-12-15T23:00:00Z",
      agents: [{ id: "errors", name: "Error Watcher", what: "Counts errors.", state: "alert", line: "TypeError in roster.tsx (12 hits)",
        stats: [{ label: "Errors today", value: "12" }],
        jobs: [{ job: "x", label: "X", state: "failed", lastRun: null, ms: 5, next: null, report: true, error: "boom at /secret", run: true }],
        flags: [{ key: "k", agent: "errors", kind: "flag", title: "TypeError", body: "stack…", link: { label: "Errors", to: "/admin/errors" }, run: "x" }],
        handled: [], links: [{ label: "Errors", to: "/admin/errors" }] }],
      flags: [{ key: "k", agent: "errors", kind: "flag", title: "TypeError", body: "stack…" }],
      totals: { agents: 1, working: 0, flags: 1, failed: 1, needs: 2, jobsTracked: 1, jobsOnTime: 0, jobsNoRecord: 0 },
      packs: [{ key: "p", title: "TypeError", text: "stack…" }],
      events: [{ at: "2026-12-15T22:00:00Z", agent: "errors", text: "flagged: TypeError in roster.tsx" }],
      gaps: ["client_errors: permission denied"],
    } as never;
    const v = viewerHq(s);
    const text = JSON.stringify(v);
    for (const secret of ["TypeError", "stack", "/secret", "boom", "/admin/errors", "permission denied", "12 hits"]) expect(text).not.toContain(secret);
    expect(v.flags).toEqual([]); expect(v.packs).toEqual([]);
    expect(v.agents[0]!.jobs[0]).not.toHaveProperty("run");
    expect(v.agents[0]!.line).toBe("Looking into something");
    expect(v.totals.needs).toBe(2);
  });
  it("lets in the people the sharing setting names", async () => {
    const { mayWatch, readSharing } = await import("@/lib/agent-hq");
    expect(mayWatch(readSharing(null), "u1")).toBe(false);
    expect(mayWatch(readSharing({ mode: "everyone" }), "u1")).toBe(true);
    expect(mayWatch(readSharing({ mode: "list", users: ["u1"] }), "u1")).toBe(true);
    expect(mayWatch(readSharing({ mode: "list", users: ["u2"] }), "u1")).toBe(false);
  });
});
