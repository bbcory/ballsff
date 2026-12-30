import { describe, expect, it } from "vitest";
import { onSeat } from "./hoops-open";

describe("the crowd at the Cage", () => {
  it("are different people who sit, with a few on their feet, and stay where they are", () => {
    const crowd = Array.from({ length: 15 }, (_, i) => onSeat(i, 70, 3.1, -60 - i));
    expect(new Set(crowd.map((s) => s.look.id)).size).toBe(15);
    const up = crowd.filter((s) => (s.pose as string) === "cheer");
    expect(up.length).toBeGreaterThanOrEqual(2);
    expect(up.length).toBeLessThan(6);
    for (const s of crowd) expect(s.still).toBe(true);
  });
});
