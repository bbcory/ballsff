import { describe, expect, it } from "vitest";
import { decideLeagueCopy } from "../src/lib/league-copy";

const H = 3_600_000, now = Date.parse("2026-12-04T05:00:00Z");

describe("saved league copies", () => {
  it("serves a copy of the same league data without rebuilding", () => {
    expect(decideLeagueCopy({ v: 42, builtAt: now - 20 * 60_000 }, 42, now, 3 * H)).toBe("serve");
  });
  it("a roster, lineup, taxi or pick change serves the old copy and rebuilds behind it", () => {
    expect(decideLeagueCopy({ v: 42, builtAt: now - 60_000 }, 43, now, 3 * H)).toBe("serve-rebuild");
  });
  it("values and projections move on their own, so a copy past its age is rebuilt behind", () => {
    expect(decideLeagueCopy({ v: 42, builtAt: now - 4 * H }, 42, now, 3 * H)).toBe("serve-rebuild");
  });
  it("builds while waiting with no copy or one over a week old", () => {
    expect(decideLeagueCopy(null, 42, now, 3 * H)).toBe("build");
    expect(decideLeagueCopy({ v: 42, builtAt: now - 8 * 24 * H }, 42, now, 3 * H)).toBe("build");
    expect(decideLeagueCopy({ v: 42, builtAt: NaN }, 42, now, 3 * H)).toBe("build");
  });
  it("without the version table, age alone decides on a short clock", () => {
    expect(decideLeagueCopy({ v: -1, builtAt: now - 5 * 60_000 }, null, now, 3 * H)).toBe("serve");
    expect(decideLeagueCopy({ v: -1, builtAt: now - 15 * 60_000 }, null, now, 3 * H)).toBe("serve-rebuild");
  });
});
