import { describe, expect, it } from "vitest";

import { CHECK_RULES, addFix, fixTried, morningBriefing, releaseReport, securitySweep, speedSummary, type SpeedDay } from "../src/lib/agent-hq-checks";

const AT = "2026-12-16T09:17:30.000Z";
const phone = (screen: string, p50: number, samples: number) => ({ source: "phone", screen, samples, p50, p90: p50 * 2, instantShare: null, buildP50: null });
const days = (p50s: number[]): SpeedDay[] => p50s.map((p50, i) => ({ day: `2026-12-${String(8 + i).padStart(2, "0")}`, screens: { matchup: { p50, n: 40 } } }));

describe("agent hq checks: speed summary", () => {
  it("flags a screen that got slower than its own recent days", () => {
    const r = speedSummary([phone("matchup", 2100, 36)], { days: days([1000, 1100, 900, 1000]) }, "2026-12-15", AT);
    expect(r.flags).toHaveLength(1);
    expect(r.flags![0]).toMatchObject({ key: "slow:matchup:2026-12-15", title: "matchup got slower" });
    expect(r.flags![0]!.body).toContain("2.10s over 36 timings, against 1.00s");
    expect(r.line).toBe("matchup got slower");
  });

  it("needs enough timings, enough history and a real gap", () => {
    const hist = { days: days([1000, 1100, 900, 1000]) };
    expect(speedSummary([phone("matchup", 2100, CHECK_RULES.minTimings - 1)], hist, "2026-12-15", AT).flags).toEqual([]);
    expect(speedSummary([phone("matchup", 2100, 36)], { days: days([1000, 1100]) }, "2026-12-15", AT).flags).toEqual([]);
    expect(speedSummary([phone("matchup", 1250, 36)], hist, "2026-12-15", AT).flags).toEqual([]); // 25% slower
    expect(speedSummary([phone("matchup", 260, 36)], { days: days([100, 100, 100]) }, "2026-12-15", AT).flags).toEqual([]); // under 300 ms
  });

  it("keeps a rolling history, one entry per day, phone timings only", () => {
    const many = { days: Array.from({ length: 25 }, (_, i) => ({ day: `d${i}`, screens: { matchup: { p50: 1000, n: 30 } } })) };
    const r = speedSummary([phone("matchup", 1000, 30), { ...phone("teamWeek", 40, 900), source: "server" }], many, "2026-12-15", AT);
    expect(r.days).toHaveLength(CHECK_RULES.keepDays);
    expect(r.days.at(-1)).toEqual({ day: "2026-12-15", screens: { matchup: { p50: 1000, n: 30 } } });
    const again = speedSummary([phone("matchup", 1200, 30)], r, "2026-12-15", AT);
    expect(again.days.filter((d) => d.day === "2026-12-15")).toHaveLength(1);
    expect(speedSummary([], null, "2026-12-15", AT).line).toBe("No phone timings in the last day");
  });
});

describe("agent hq checks: security sweep", () => {
  it("is quiet on a normal day", () => {
    const r = securitySweep({ grants: [{ role: "member", created_at: AT }, { role: "beta", created_at: AT }], limitCounts: [4, 12] }, "2026-12-15", AT);
    expect(r.flags).toEqual([]);
    expect(r.line).toBe("No new admin or creator grants, no rate-limit spikes");
  });

  it("flags a new admin, a new creator and a caller stuck on a limit, without naming anyone", () => {
    const r = securitySweep({ grants: [{ role: "admin", created_at: AT }, { role: "creator", created_at: AT }], limitCounts: [3, 50, 71] }, "2026-12-15", AT);
    expect(r.flags!.map((f) => f.title)).toEqual(["1 new admin grant", "1 new creator grant", "2 callers kept hitting a rate limit"]);
    expect(r.stats).toEqual([{ label: "New admin grants", value: "1" }, { label: "New creator grants", value: "1" }, { label: "Callers over a limit", value: "2" }]);
  });
});

describe("agent hq checks: release report", () => {
  it("passes a green push and remembers the launch size", () => {
    const r = releaseReport({ sha: "141adb9b52f2ef49", ci: "success", startupBytes: 607022 }, null, AT);
    expect(r).toMatchObject({ sha: "141adb9", startupBytes: 607022, line: "Push 141adb9 passed tests and type check; launch code 593 KB", flags: [] });
  });

  it("flags a red push and launch code that grew 5% or more", () => {
    const prev = releaseReport({ sha: "aaaaaaa", ci: "success", startupBytes: 600000 }, null, AT);
    const r = releaseReport({ sha: "bbbbbbb", ci: "failure", startupBytes: 640000 }, prev, AT);
    expect(r.flags!.map((f) => f.title)).toEqual(["Tests or type check failed on main", "Launch code grew"]);
    expect(releaseReport({ sha: "ccccccc", ci: "success", startupBytes: 620000 }, prev, AT).flags).toEqual([]);
    // A report without a size keeps the last known one for the next comparison.
    expect(releaseReport({ sha: "ddddddd", ci: "success" }, prev, AT).startupBytes).toBe(600000);
  });

  it("merges the test run and the bundle build of the same push, in either order", () => {
    const prev = releaseReport({ sha: "aaaaaaa", ci: "success", startupBytes: 600000 }, null, AT);
    expect(releaseReport({ sha: "bbbbbbb", startupBytes: 601000 }, prev, AT).line).toBe("Push bbbbbbb: waiting for the test run; launch code 587 KB");
    const sized = releaseReport({ sha: "bbbbbbb", startupBytes: 650000 }, prev, AT);
    expect(sized.stats!.find((s) => s.label === "Tests and types")!.value).toBe("Waiting");
    const both = releaseReport({ sha: "bbbbbbb", ci: "success" }, sized, AT);
    expect(both.flags!.map((f) => f.title)).toEqual(["Launch code grew"]);
    expect(both.startupBytes).toBe(650000);
    const other = releaseReport({ sha: "ccccccc", ci: "success" }, prev, AT);
    const then = releaseReport({ sha: "ccccccc", startupBytes: 601000 }, other, AT);
    expect(then).toMatchObject({ ci: "success", startupBytes: 601000, flags: [], line: "Push ccccccc passed tests and type check; launch code 587 KB" });
  });
});

describe("agent hq checks: fixes and the morning briefing", () => {
  it("tries a fix once per problem within its window and keeps a short log", () => {
    const now = Date.parse(AT);
    const log = addFix([], { key: "rerun:draft-clock", at: new Date(now - 3_600_000).toISOString(), agent: "commish", text: "re-ran Draft clock", ok: true });
    expect(fixTried(log, "rerun:draft-clock", now, 6 * 3_600_000)).toBe(true);
    expect(fixTried(log, "rerun:draft-clock", now, 1_800_000)).toBe(false);
    expect(fixTried(log, "rerun:espn-sweep", now, 6 * 3_600_000)).toBe(false);
    let long = log;
    for (let i = 0; i < 40; i += 1) long = addFix(long, { key: `k${i}`, at: AT, agent: "gm", text: "x", ok: true });
    expect(long).toHaveLength(30);
    expect(long[0]!.key).toBe("k39");
  });

  it("leads with what needs the admin, falls back to errors, and stays quiet otherwise", () => {
    expect(morningBriefing({ needs: 0, titles: [], errors: 0, topErrors: [] })).toBeNull();
    expect(morningBriefing({ needs: 0, titles: [], errors: 4, topErrors: ["TypeError (/dynasty)"] })).toEqual({ title: "4 app errors in the last day", body: "TypeError (/dynasty)" });
    expect(morningBriefing({ needs: 1, titles: ["Draft clock has stopped"], errors: 0, topErrors: [] })).toEqual({ title: "1 thing needs you", body: "Draft clock has stopped" });
    const b = morningBriefing({ needs: 5, titles: ["a", "b", "c", "d", "e"], errors: 2, topErrors: [] })!;
    expect(b.title).toBe("5 things need you");
    expect(b.body).toBe("a · b · c · 2 app errors in the last day");
  });
});

import { cardEconomy, contentNudge, leagueAudit, type AuditLeague } from "../src/lib/agent-hq-checks";
import { FINISH_ODDS } from "../src/lib/packs";

describe("leagueAudit", () => {
  const base = (): AuditLeague => ({
    id: "L", name: "Big Balls", teams: ["a", "b", "c", "d"], firstWeek: 1, nowWeek: 4,
    matchups: [1, 2, 3].flatMap((w) => [{ week: w, home: "a", away: "b" }, { week: w, home: "c", away: "d" }]),
    scores: [1, 2, 3].flatMap((w) => ["a", "b", "c", "d"].map((t) => ({ team: t, week: w, actual: 100, final: w < 3 }))),
    dupPlayers: 0,
  });
  it("is quiet when everything adds up (last week may still be open)", () => {
    const r = leagueAudit([base()], "2026-12-16T09:00:00Z");
    expect(r.flags).toEqual([]);
    expect(r.line).toBe("1 league, 6 finished games: everything adds up");
  });
  it("flags missing or zero scores, unlocked old weeks, schedule clashes and shared players", () => {
    const lg = base();
    lg.scores = lg.scores.filter((s) => !(s.team === "a" && s.week === 2)).map((s) => (s.team === "c" && s.week === 1 ? { ...s, actual: 0 } : s.week === 1 && s.team === "d" ? { ...s, final: false } : s));
    lg.matchups.push({ week: 3, home: "a", away: "c" });
    lg.dupPlayers = 2;
    const r = leagueAudit([lg], "2026-12-16T09:00:00Z");
    expect(r.flags!.map((f) => f.key)).toEqual(["missing:L", "unlocked:L", "schedule:L", "dupe:L"]);
    expect(r.flags![0]!.title).toBe("Big Balls: 2 finished games missing a score");
    expect(r.flags![2]!.body).toContain("Week 3");
  });
  it("ignores weeks before a mid-season startup", () => {
    const lg = { ...base(), firstWeek: 3 };
    lg.scores = lg.scores.filter((s) => s.week === 3);
    expect(leagueAudit([lg], "2026-12-16T09:00:00Z").flags).toEqual([]);
  });
});

describe("cardEconomy", () => {
  const quiet = { packs: 10, finishes: { base: 20, holo: 8, refractor: 2 }, odds: FINISH_ODDS, paidByDay: [900, 1000, 800, 1200, 950], bigEarners: [], negatives: 0, oversold: 0 };
  it("is quiet on a normal day and says when there are too few pulls to judge", () => {
    const r = cardEconomy(quiet, "2026-12-16T09:00:00Z");
    expect(r.flags).toEqual([]);
    expect(r.line).toContain("too few to judge the odds");
  });
  it("flags spikes, big single-account days, negative balances and oversold numbered cards", () => {
    const r = cardEconomy({ ...quiet, paidByDay: [9000, 1000, 800, 1200], bigEarners: [{ amount: 6200, reasons: ["level_reward", "Superlative: QB1 Factory"] }], negatives: 1, oversold: 2 }, "2026-12-16T09:00:00Z");
    expect(r.flags!.map((f) => f.title)).toEqual(["BB Points payouts spiked", "One account earned 6,200 points in a day", "1 balance went below zero", "2 numbered cards were pulled past the print run"]);
  });
  it("flags a rare finish pulled far above its shown odds once there are enough cards", () => {
    const cards = 600;
    const r = cardEconomy({ ...quiet, finishes: { base: cards - 20, black: 20 } }, "2026-12-16T09:00:00Z");
    expect(r.flags!.map((f) => f.key)).toEqual(["odds:black"]);
  });
});

describe("contentNudge", () => {
  const now = Date.parse("2026-12-15T17:00:00Z");
  it("nudges for an old What's New note and a quiet platform", () => {
    const r = contentNudge({ lastNoteAt: "2026-10-30T11:19:52Z", platforms: [{ platform: "x", lastPostedAt: "2026-11-11T00:24:12Z", pastDue: 403, failed: 7, next7: 40 }, { platform: "tiktok", lastPostedAt: null, pastDue: 0, failed: 0, next7: 0 }] }, now);
    expect(r.notes.flags![0]!.title).toBe("No What's New note in 46 days");
    expect(r.content.flags!.map((f) => f.title)).toEqual(["X: nothing posted in 34 days", "X: 7 posts failed in 30 days"]);
    expect(r.content.flags![0]!.key).toBe("quiet:x:2026-11-11T00:24:12Z");
  });
  it("is quiet when posts are going out", () => {
    const r = contentNudge({ lastNoteAt: "2026-12-10T00:00:00Z", platforms: [{ platform: "x", lastPostedAt: "2026-12-14T00:00:00Z", pastDue: 0, failed: 0, next7: 5 }] }, now);
    expect(r.notes.flags).toEqual([]);
    expect(r.content.flags).toEqual([]);
    expect(r.content.line).toBe("Posts are going out on schedule");
  });
});
