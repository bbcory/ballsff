import { describe, expect, it } from "vitest";
import { xLength } from "../src/lib/x-post";

describe("xLength", () => {
  it("counts like X", () => {
    expect(xLength("hello")).toBe(5);
    expect(xLength("see https://bbsports.app/lab/trade?x=1")).toBe(4 + 23);
    expect(xLength("🔥")).toBe(2);
    expect(xLength("👍🏽")).toBe(2);
    expect(xLength("👨‍👩‍👧")).toBe(2);
    expect(xLength("日本")).toBe(4);
    expect(xLength("")).toBe(0);
  });
});

import { msUntilEasternMidnight, resetCountdown } from "../src/lib/points";

describe("daily reset countdown", () => {
  it("counts down to Eastern midnight", () => {
    // 10:30 PM Eastern (EST) on Nov 8, 2026 → 1h 30m left.
    const t = Date.parse("2026-11-09T03:30:00Z");
    expect(msUntilEasternMidnight(t)).toBe(90 * 60_000);
    expect(resetCountdown(t)).toBe("1h 30m");
  });
});
