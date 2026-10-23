import { describe, expect, it } from "vitest";
import { computeBBScore, hasBBScore } from "@/lib/bb-score";

const score = (s: Record<string, number>) => computeBBScore("soccer", s, { won: true }).score;

describe("soccer BB Score", () => {
  it("soccer is graded", () => {
    expect(hasBBScore("soccer")).toBe(true);
  });
  it("a goal outranks a quiet appearance", () => {
    expect(score({ played: 1, goals: 1, shots: 3, shots_on_target: 2 })).toBeGreaterThan(score({ played: 1, shots: 1 }));
  });
  it("a hat trick with an assist is elite (90+)", () => {
    expect(score({ played: 1, goals: 3, assists: 1, shots: 6, shots_on_target: 4 })).toBeGreaterThanOrEqual(90);
  });
  it("a red card drags a line down", () => {
    expect(score({ played: 1, shots: 2, red: 1 })).toBeLessThan(score({ played: 1, shots: 2 }));
  });
});
