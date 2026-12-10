import { describe, expect, it } from "vitest";
import { cleanSource, growthWeeks, weekStart } from "../src/lib/growth-source";

describe("link source tags", () => {
  it("accepts short plain tags and nothing else", () => {
    expect(cleanSource("reddit")).toBe("reddit");
    expect(cleanSource(" X-Bio ")).toBe("x-bio");
    expect(cleanSource("r")).toBeNull();
    expect(cleanSource("has space")).toBeNull();
    expect(cleanSource("<script>")).toBeNull();
    expect(cleanSource("a".repeat(30))).toBeNull();
    expect(cleanSource(null)).toBeNull();
  });
});

describe("sign-ups by week", () => {
  const now = Date.parse("2026-12-10T08:00:00Z"); // a Thursday
  it("weeks start on Monday", () => {
    expect(weekStart("2026-12-10T08:00:00Z")).toBe("2026-12-07");
    expect(weekStart("2026-12-07T00:00:00Z")).toBe("2026-12-07");
    expect(weekStart("2026-12-06T23:59:00Z")).toBe("2026-11-30");
  });
  it("counts each week and splits by source, newest week first", () => {
    const weeks = growthWeeks({
      signups: [
        { userId: "a", createdAt: "2026-12-08T10:00:00Z" }, { userId: "b", createdAt: "2026-12-09T10:00:00Z" },
        { userId: "c", createdAt: "2026-12-09T11:00:00Z" }, { userId: "d", createdAt: "2026-12-01T10:00:00Z" },
        { userId: "old", createdAt: "2026-01-01T10:00:00Z" },
      ],
      sources: new Map([["a", "reddit"], ["b", "reddit"]]),
      invited: new Set(["c"]),
      now,
    });
    expect(weeks).toHaveLength(8);
    expect(weeks[0]).toEqual({ start: "2026-12-07", signups: 3, bySource: [{ source: "reddit", count: 2 }, { source: "invite", count: 1 }] });
    expect(weeks[1]).toEqual({ start: "2026-11-30", signups: 1, bySource: [{ source: "unknown", count: 1 }] });
    expect(weeks[2]!.signups).toBe(0);
  });
  it("a link tag wins over an invite", () => {
    const w = growthWeeks({ signups: [{ userId: "a", createdAt: "2026-12-08T10:00:00Z" }], sources: new Map([["a", "discord"]]), invited: new Set(["a"]), now });
    expect(w[0]!.bySource).toEqual([{ source: "discord", count: 1 }]);
  });
});
