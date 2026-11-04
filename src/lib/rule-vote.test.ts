import { describe, expect, it } from "vitest";

import { resultLine, ruleVoteOutcome } from "./rule-vote";

const v = (yes: number, no: number, eligible: number, closed = false, threshold: "majority" | "two_thirds" = "majority") =>
  ruleVoteOutcome({ yes, no, eligible, threshold, closed });

describe("rule votes", () => {
  it("stays open while the result can still change", () => {
    expect(v(3, 2, 10)).toBe("open");
  });

  it("passes early once a majority of the whole league says yes", () => {
    expect(v(6, 0, 10)).toBe("passed");
    expect(v(5, 0, 10)).toBe("open"); // exactly half is not more than half
  });

  it("fails early once yes can't win", () => {
    expect(v(1, 5, 10)).toBe("failed");
  });

  it("counts only cast votes at close, with a half-league quorum", () => {
    expect(v(4, 1, 10, true)).toBe("passed");
    expect(v(3, 1, 10, true)).toBe("failed"); // only 4 of 10 voted
    expect(v(3, 3, 10, true)).toBe("failed"); // a tie isn't a majority
  });

  it("supports a two-thirds threshold", () => {
    expect(v(7, 0, 10, false, "two_thirds")).toBe("passed");
    expect(v(6, 0, 10, false, "two_thirds")).toBe("open");
    expect(v(4, 2, 10, true, "two_thirds")).toBe("passed");
    expect(v(3, 2, 10, true, "two_thirds")).toBe("failed");
    expect(v(2, 4, 10, false, "two_thirds")).toBe("failed");
  });

  it("decides when everyone has voted", () => {
    expect(v(2, 2, 4)).toBe("failed");
    expect(v(3, 1, 4)).toBe("passed");
  });

  it("writes the result line saved with the rule", () => {
    expect(resultLine("passed", 7, 2, new Date("2026-11-04T18:00:00Z"))).toBe("Passed by league vote, 7–2, on Nov 4, 2026.");
  });
});
