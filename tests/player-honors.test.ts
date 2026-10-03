import { describe, expect, it } from "vitest";

import { currentPlayerHonors } from "../src/lib/player-honors";
import { starterUnitNumber } from "../src/components/live/player-honor-marks";

describe("player identity marks", () => {
  it("uses sport-aware starting unit numbers", () => {
    expect(starterUnitNumber("nba")).toBe(5);
    expect(starterUnitNumber("nfl")).toBe(11);
    expect(starterUnitNumber("mlb")).toBe(9);
    expect(starterUnitNumber("nhl")).toBe(6);
    expect(starterUnitNumber("ufc")).toBe(0);
  });

  it("shows no more than two current honors in priority order", () => {
    const honors = currentPlayerHonors("nba", [
      { id: "a", name: "NBA All-Star", count: "1x", seasons: ["2026"] },
      { id: "b", name: "NBA Most Valuable Player", count: "1x", seasons: ["2025"] },
      { id: "c", name: "All-NBA 1st Team", count: "1x", seasons: ["2026"] },
    ], 2026);
    expect(honors.map((honor) => honor.kind)).toEqual(["mvp", "all-star"]);
  });

  it("ignores old awards", () => {
    expect(currentPlayerHonors("nba", [{ id: "a", name: "NBA MVP", count: "1x", seasons: ["2019"] }], 2026)).toEqual([]);
  });
});