import { describe, expect, it } from "vitest";

import { regradeLine, regradeMilestone } from "./trade-retro";

describe("trade re-grade check-ins", () => {
  it("checks in four weeks after the deal and at season end", () => {
    expect(regradeMilestone(4, 9, 17)).toBe("four_weeks");
    expect(regradeMilestone(3, 9, 17)).toBeNull();
    expect(regradeMilestone(10, 17, 17)).toBe("season_end");
    expect(regradeMilestone(1, 17, 17)).toBeNull(); // too new for a final verdict
  });

  it("writes the line from each team's side", () => {
    const names = (id: string) => ({ a: "Aces", b: "Bombers" })[id] ?? id;
    const r = { winnerNow: "a", winnerThen: "b", margin: 41.6, flipped: true };
    expect(regradeLine(r, "a", names)).toBe("Bombers looked ahead at the time. You're up 42 points now — it's flipped since the deal.");
    expect(regradeLine(r, "b", names)).toBe("You looked ahead at the time. Aces is up 42 points now — it's flipped since the deal.");
    expect(regradeLine({ winnerNow: null, winnerThen: null, margin: 0, flipped: false }, "a", names)).toBe("It looked even at the time, and it's still even.");
  });
});
