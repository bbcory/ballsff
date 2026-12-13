import { describe, expect, it } from "vitest";
import { activeCalls, expiredCalls, tagAfterCall, withoutCalled, type CallStore } from "@/lib/injury-calls";

const store: CallStore = {
  gibbs: { code: "Out", at: "2026-12-13T11:00:00Z", season: 2026, week: 14 },
  swift: { code: "Out", at: "2026-12-13T11:01:00Z", season: 2026, week: 14 },
  old: { code: "Doubtful", at: "2026-12-06T11:00:00Z", season: 2026, week: 13 },
};

describe("injury desk calls", () => {
  it("a call is the final word only in the week it was made", () => {
    expect(Object.keys(activeCalls(store, 2026, 14)).sort()).toEqual(["gibbs", "swift"]);
    expect(expiredCalls(store, 2026, 14)).toEqual(["old"]);
    expect(Object.keys(activeCalls(store, 2026, 15))).toEqual([]);
    expect(expiredCalls(store, 2026, 15).sort()).toEqual(["gibbs", "old", "swift"]);
    expect(activeCalls(null, 2026, 14)).toEqual({});
  });
  it("the automatic sources can't touch a called player, and everyone else is untouched", () => {
    const writes = new Map([["gibbs", "Questionable"], ["swift", ""], ["chase", "Questionable"]]);
    expect([...withoutCalled(writes, activeCalls(store, 2026, 14))]).toEqual([["chase", "Questionable"]]);
    expect(withoutCalled(writes, {})).toBe(writes);
  });
  it("running it twice changes nothing more (no flip-flop for the news job to chase)", () => {
    const calls = activeCalls(store, 2026, 14);
    const once = withoutCalled(new Map([["gibbs", "Questionable"]]), calls);
    expect(once.size).toBe(0);
    expect(withoutCalled(once, calls).size).toBe(0);
  });
  it("when a call ends the tag goes back to the report, then a headline, then healthy", () => {
    const call = store["gibbs"]!;
    expect(tagAfterCall(call, "Out", "Questionable", undefined)).toBe("Questionable");
    expect(tagAfterCall(call, "Out", undefined, "IR")).toBe("IR");
    expect(tagAfterCall(call, "Out", undefined, undefined)).toBe("");
    expect(tagAfterCall(call, "Out", "Out", undefined)).toBeNull(); // the report agrees: nothing to write
    expect(tagAfterCall(call, "IR", "Questionable", undefined)).toBeNull(); // something newer already wrote it
    expect(tagAfterCall({ ...call, code: "" }, "", "Questionable", undefined)).toBe("Questionable");
  });
});
