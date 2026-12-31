import { describe, expect, it } from "vitest";
import { lotteryLine } from "./lottery-line";

describe("lottery line", () => {
  it("says where you landed", () => {
    expect(lotteryLine(3, 7)).toBe("Up 4. You're picking third.");
    expect(lotteryLine(6, 4)).toBe("Down 2. You're picking sixth.");
    expect(lotteryLine(5, 5)).toBe("No move. You're picking fifth.");
    expect(lotteryLine(1, 3, "Ann Example")).toBe("You're picking first. Ann Example is waiting.");
    expect(lotteryLine(1, 1)).toBe("You're picking first.");
  });
});
