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
    expect(r).toMatchObject({ sha: "141adb9", startupBytes: 607022, line: "Push 141adb9 passed tests and type check", flags: [] });
  });

  it("flags a red push and launch code that grew 5% or more", () => {
    const prev = releaseReport({ sha: "aaaaaaa", ci: "success", startupBytes: 600000 }, null, AT);
    const r = releaseReport({ sha: "bbbbbbb", ci: "failure", startupBytes: 640000 }, prev, AT);
    expect(r.flags!.map((f) => f.title)).toEqual(["Tests or type check failed on main", "Launch code grew"]);
    expect(releaseReport({ sha: "ccccccc", ci: "success", startupBytes: 620000 }, prev, AT).flags).toEqual([]);
    // A report without a size keeps the last known one for the next comparison.
    expect(releaseReport({ sha: "ddddddd", ci: "success" }, prev, AT).startupBytes).toBe(600000);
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
