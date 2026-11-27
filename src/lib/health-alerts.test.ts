import { describe, expect, it } from "vitest";

import { dueIssues, findIssues } from "./health-alerts";

const now = Date.parse("2026-11-08T18:00:00Z");
const ago = (min: number) => new Date(now - min * 60_000).toISOString();

describe("findIssues", () => {
  it("flags a recent job failure", () => {
    const issues = findIssues({ now, jobs: [{ job: "process-waivers", last_run_at: ago(5), last_result: "boom" }], staleLiveGames: 0, liveGames: 0 });
    expect(issues.map((i) => i.key)).toEqual(["job-failed:process-waivers"]);
  });

  it("ignores old failures and successful runs", () => {
    const issues = findIssues({
      now,
      jobs: [
        { job: "refresh-news", last_run_at: ago(120), last_result: "boom" },
        { job: "refresh-scores", last_run_at: ago(1), last_result: "ok" },
      ],
      staleLiveGames: 0,
      liveGames: 3,
    });
    expect(issues).toEqual([]);
  });

  it("flags a key job that went silent", () => {
    const issues = findIssues({ now, jobs: [{ job: "draft-clock", last_run_at: ago(25), last_result: "ok" }], staleLiveGames: 0, liveGames: 0 });
    expect(issues[0]?.key).toBe("job-silent:draft-clock");
  });

  it("flags stale live games only while games are live", () => {
    expect(findIssues({ now, jobs: [], staleLiveGames: 2, liveGames: 6 })[0]?.key).toBe("live-stale");
    expect(findIssues({ now, jobs: [], staleLiveGames: 0, liveGames: 6 })).toEqual([]);
  });
});

describe("dueIssues", () => {
  const issue = { key: "job-silent:draft-clock", title: "t", body: "b" };
  it("holds repeats for an hour", () => {
    expect(dueIssues([issue], { "job-silent:draft-clock": ago(20) }, now)).toEqual([]);
    expect(dueIssues([issue], { "job-silent:draft-clock": ago(61) }, now)).toEqual([issue]);
    expect(dueIssues([issue], {}, now)).toEqual([issue]);
  });
});

describe("weekly switchover alert", () => {
  const base = { now: Date.parse("2026-11-10T12:00:00Z"), jobs: [], liveGames: 0, staleLiveGames: 0 };
  it("flags a switchover that is hours late", () => {
    expect(findIssues({ ...base, rollover: { behindWeeks: 1, hoursIntoWeek: 7 } }).map((i) => i.key)).toContain("rollover-late");
  });
  it("waits a few hours after the flip and stays quiet once it ran", () => {
    expect(findIssues({ ...base, rollover: { behindWeeks: 1, hoursIntoWeek: 1 } })).toEqual([]);
    expect(findIssues({ ...base, rollover: { behindWeeks: 0, hoursIntoWeek: 30 } })).toEqual([]);
  });
});

describe("event feed health", () => {
  it("flags live event feeds that stopped updating, once per sport set", () => {
    const issues = findIssues({ now: Date.now(), jobs: [], liveGames: 0, staleLiveGames: 0, staleEventFeeds: [{ key: "detail:f1::1:", sport: "f1" }, { key: "detail:f1::1:2", sport: "f1" }] });
    expect(issues).toHaveLength(1);
    expect(issues[0]!.key).toBe("event-feeds-stale:F1");
    expect(findIssues({ now: Date.now(), jobs: [], liveGames: 0, staleLiveGames: 0 })).toHaveLength(0);
  });
});

describe("live-data alerts wait to see if they last", () => {
  const issue = { key: "live-stale", title: "t", body: "b" };
  it("holds a stale-scores push until it has lasted 12 minutes", async () => {
    const { seenMarks } = await import("./health-alerts");
    const first = seenMarks([issue], {}, now);
    expect(dueIssues([issue], first, now)).toEqual([]);
    expect(dueIssues([issue], first, now + 13 * 60_000)).toEqual([issue]);
  });
  it("forgets the sighting once it clears", async () => {
    const { seenMarks } = await import("./health-alerts");
    const marks = seenMarks([], { "seen:live-stale": ago(30), "live-stale": ago(90) }, now);
    expect(marks["seen:live-stale"]).toBeUndefined();
    expect(marks["live-stale"]).toBe(ago(90));
  });
  it("job failures still push right away", () => {
    const job = { key: "job-failed:x", title: "t", body: "b" };
    expect(dueIssues([job], {}, now)).toEqual([job]);
  });
});
