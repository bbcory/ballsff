import { describe, expect, it } from "vitest";

import { gradeLabel, gradeTone } from "../src/lib/grade-tone";
import { canonicalTeamCode, NFL_TEAM_CODES } from "../src/lib/nfl-team-codes";

describe("matchup grade direction", () => {
  it("keeps easy grades green and hard grades red", () => {
    expect(gradeTone(1)).toContain("success");
    expect(gradeLabel(1)).toBe("Easiest");
    expect(gradeTone(10)).toContain("destructive");
    expect(gradeLabel(10)).toBe("Avoid");
  });

  it("keeps the midpoint neutral", () => {
    expect(gradeTone(5)).toContain("muted-foreground");
    expect(gradeLabel(5)).toBe("Neutral");
  });
});

describe("NFL team canonicalization", () => {
  it.each([
    ["JAC", "JAX"],
    ["WSH", "WAS"],
    ["OAK", "LV"],
    ["SD", "LAC"],
    ["STL", "LAR"],
  ])("maps %s to %s", (input, output) => {
    expect(canonicalTeamCode(input)).toBe(output);
  });

  it("contains exactly 32 canonical defenses", () => {
    expect(new Set(NFL_TEAM_CODES).size).toBe(32);
  });
});