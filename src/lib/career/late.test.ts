import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { lateCap, lateFade, lateMoney, lateStep, trainerLine } from "./late";

afterEach(() => forceArcade(false));

describe("the late years", () => {
  it("start by position and end by 41, 38 or 42", () => {
    forceArcade(true);
    expect([lateStep("RB", 29, 0, false), lateStep("RB", 30, 0, false), lateStep("QB", 37, 0, false), lateStep("QB", 38, 0, false)]).toEqual(["no", "smaller", "no", "smaller"]);
    expect([lateStep("PG", 36, 0, false), lateStep("PG", 37, 0, false), lateStep("PG", 38, 0, false), lateStep("PG", 38, 95, false)]).toEqual(["smaller", "camp", "last", "smaller"]);
    expect([lateCap("QB", 0), lateCap("WR", 95), lateCap("C", 95)]).toEqual([41, 38, 42]);
    // Already past it: one last season, then it is over.
    expect([lateStep("C", 50, 0, false), lateStep("C", 51, 0, true)]).toEqual(["last", "over"]);
    expect(lateMoney("PG", 34)).toBeLessThan(1);
    expect(lateFade("PG", 37)).toBeGreaterThan(lateFade("PG", 34));
    expect(trainerLine("last", "PG", 38)).toContain("last");
  });
  it("is nothing in the old look", () => {
    forceArcade(false);
    expect([lateStep("PG", 45, 0, true), lateMoney("PG", 45), lateFade("PG", 45)]).toEqual(["no", 1, 1]);
  });
});
