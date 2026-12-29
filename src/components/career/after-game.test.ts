import { describe, expect, it } from "vitest";
import { afterGame } from "./after-game";

describe("what the game was, for how he stands", () => {
  it("goes by the margin, in each sport's own numbers", () => {
    expect(afterGame({ us: 110, them: 92, sport: "nba" })).toBe("bigWin");
    expect(afterGame({ us: 101, them: 98, sport: "nba" })).toBe("win");
    expect(afterGame({ us: 24, them: 10, sport: "nfl" })).toBe("win");
    expect(afterGame({ us: 31, them: 10, sport: "nfl" })).toBe("bigWin");
    expect(afterGame({ us: 98, them: 104, sport: "nba" })).toBe("closeLoss");
    expect(afterGame({ us: 80, them: 104, sport: "nba" })).toBe("badLoss");
    expect(afterGame({ us: 14, them: 14, sport: "nfl" })).toBe("closeLoss");
  });
  it("is proud after a great one in a loss, and hurt before everything", () => {
    expect(afterGame({ us: 80, them: 104, sport: "nba", greatGame: true })).toBe("proudLoss");
    expect(afterGame({ us: 110, them: 92, sport: "nba", greatGame: true })).toBe("bigWin");
    expect(afterGame({ us: 110, them: 92, sport: "nba", hurt: true })).toBe("hurt");
  });
});
