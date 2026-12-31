import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { campCalls, lateCap, lateFade, lateMoney, lateStep, trainerLine } from "./late";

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
  it("a camp may not call: never the first late season or a very great one, likelier the older and weaker", () => {
    forceArcade(true);
    const share = (age: number, ovr: number, score = 0) => Array.from({ length: 100 }, (_, i) => campCalls("PG", age, ovr, score, (i + 0.5) / 100)).filter(Boolean).length;
    expect([share(34, 40), share(36, 40, 95)]).toEqual([100, 100]);
    expect(share(35, 68)).toBeGreaterThan(share(35, 60));
    expect(share(35, 64)).toBeGreaterThan(share(37, 64));
    expect(share(37, 50)).toBeGreaterThan(0);
  });
  it("is nothing in the old look", () => {
    forceArcade(false);
    expect([lateStep("PG", 45, 0, true), lateMoney("PG", 45), lateFade("PG", 45)]).toEqual(["no", 1, 1]);
  });
});
