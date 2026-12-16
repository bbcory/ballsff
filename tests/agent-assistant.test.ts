import { describe, expect, it } from "vitest";

import { assistantList, assistantPlan, fixSummary } from "../src/lib/agent-assistant";
import { buildHq, HQ_AGENTS, viewerHq, type HqFlag } from "../src/lib/agent-hq";

const flag = (key: string, extra: Partial<HqFlag> = {}): HqFlag => ({ key, agent: "gm", kind: "flag", title: "T", body: "B", ...extra });

describe("the GM's Assistant", () => {
  it("re-runs only a job the HQ already lets you run by hand", () => {
    const can = assistantPlan(flag("job-late:draft-clock", { title: "Draft clock has stopped", run: "draft-clock" }));
    expect(can).toMatchObject({ kind: "rerun", job: "draft-clock" });
    expect(can.says).toContain("Run Draft clock again now");
    const cant = assistantPlan(flag("job-failed:nfl-rollover:2026-12-15", { kind: "failed", title: "Weekly switchover failed" }));
    expect(cant.kind).toBeNull();
    expect(cant.job).toBeUndefined();
  });

  it("clears saved screens for a My Team vs Lab finding, and leaves scores, switchovers, feeds, bugs and lockouts to you", () => {
    expect(assistantPlan(flag("projection:15")).kind).toBe("copies");
    for (const k of ["scoring:14", "rollover-step:15:x", "rollover-late", "live-stale", "event-feeds-stale", "error-new:abc", "error-spike:abc", "locked-out"]) {
      expect(assistantPlan(flag(k)).kind, k).toBeNull();
    }
  });

  it("files news that needs nothing changed, from today's real inbox", () => {
    for (const k of [
      "report:depth:starter:WAS:QB:Jayden Daniels",
      "report:activity:quiet:l1:u1:never:never",
      "report:projgrade:behind:7",
      "report:content:quiet:tiktok:never",
      "report:content:quiet:x:2026-11-11T00:24:12.46+00:00",
      "report:economy:spike:2026-12-16",
      "report:pickrace:slid:2026-12-16",
      "report:rankings:failed:2026-12-16",
    ]) expect(assistantPlan(flag(k)).kind, k).toBe("file");
  });

  it("leaves anything about odds, records, security, What's New and switching features on with you", () => {
    for (const k of [
      "report:economy:odds:goldfoil", "report:economy:oversold", "report:economy:negative:2026-12-16", "report:economy:earner:2026-12-16:0",
      "report:audit:missing:l1", "report:audit:unlocked:l1", "report:audit:dupe:l1",
      "report:sec:admin-grant:2026-12-16", "report:sec:rate-limit:2026-12-16",
      "report:notes:draft:new", "report:content:note:never", "report:playoffs:off:15", "report:release:ci:abc", "report:speed:slow:My Team:2026-12-16",
      "report:someone:new-thing:1", "something-new",
    ]) expect(assistantPlan(flag(k)).kind, k).toBeNull();
  });

  it("never files a flag whose key stays the same (a handled mark lasts 30 days and would hide the next one)", () => {
    for (const k of ["live-stale", "event-feeds-stale", "rollover-late", "locked-out", "report:economy:oversold"]) expect(assistantPlan(flag(k)).kind, k).not.toBe("file");
    // a payout spike is only filed when it carries its day
    expect(assistantPlan(flag("report:economy:spike")).kind).toBeNull();
  });

  it("says something for every flag, and only ever one of three safe actions", () => {
    const keys = ["job-late:a", "projection:1", "scoring:1", "report:depth:starter:x", "report:audit:missing:x", "x"];
    for (const k of keys) {
      const p = assistantPlan(flag(k, k === "job-late:a" ? { run: "a", title: "A has stopped" } : {}));
      expect(p.says.length, k).toBeGreaterThan(20);
      expect([null, "rerun", "copies", "file"]).toContain(p.kind);
    }
  });

  it("lists what he can do first, then what is yours", () => {
    const list = assistantList([flag("scoring:1"), flag("report:depth:starter:x"), flag("locked-out"), flag("projection:2")]);
    expect(list.map((f) => f.key)).toEqual(["report:depth:starter:x", "projection:2", "scoring:1", "locked-out"]);
  });

  it("sits beside the GM, carries the inbox in the state, and viewers never see it", () => {
    expect(HQ_AGENTS[1]!.id).toBe("assistant");
    const settings = { agent_report: undefined, "agent_report:depth": { at: "2026-12-16T00:00:00Z", line: "x", stats: [], flags: [{ key: "starter:WAS:QB:A", title: "New QB1 in WAS: A", body: "b" }] } };
    const s = buildHq({ jobs: [], settings, errors: [], speed: null, lockedOut: [], feedbackNew: 0, lastNoteAt: undefined }, Date.parse("2026-12-16T12:00:00Z"));
    const fix = s.fixes.find((f) => f.key === "report:depth:starter:WAS:QB:A");
    expect(fix?.kind).toBe("file");
    const helper = s.agents.find((a) => a.id === "assistant")!;
    expect(helper.flags).toEqual([]);
    expect(helper.line).toMatch(/I can sort out/);
    expect(viewerHq(s).fixes).toEqual([]);
  });

  it("sums up a batch in one line", () => {
    expect(fixSummary([{ ok: true, text: "filed: A" }, { ok: true, text: "Draft clock: ran" }, { ok: false, text: "that one has already cleared or changed" }]))
      .toBe("Done 2: filed: A; Draft clock: ran. 1 didn't work: that one has already cleared or changed.");
    expect(fixSummary([])).toBe("Nothing to do.");
  });
});
