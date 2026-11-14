import { describe, expect, it } from "vitest";
import { clockForRound, clockPlanLabel, lateClockOf, roundForPick } from "../src/lib/draft-rules";

describe("two-speed pick clock", () => {
  const late = { from_round: 11, seconds: 30 };

  it("gives the normal clock before the switch round and the later clock from it", () => {
    expect(clockForRound(44, 1, late)).toBe(44);
    expect(clockForRound(44, 10, late)).toBe(44);
    expect(clockForRound(44, 11, late)).toBe(30);
    expect(clockForRound(44, 17, late)).toBe(30);
  });

  it("uses one clock when the setting is off or broken", () => {
    expect(clockForRound(90, 12, null)).toBe(90);
    expect(clockForRound(90, 12, undefined)).toBe(90);
    expect(clockForRound(90, 12, { from_round: 1, seconds: 30 })).toBe(90);
    expect(clockForRound(90, 12, { from_round: 5, seconds: 3 })).toBe(90);
    expect(lateClockOf({ from_round: "8", seconds: "45" })).toEqual({ from_round: 8, seconds: 45 });
  });

  it("works out the round from the overall pick", () => {
    expect(roundForPick(1, 12)).toBe(1);
    expect(roundForPick(12, 12)).toBe(1);
    expect(roundForPick(13, 12)).toBe(2);
    expect(roundForPick(121, 12)).toBe(11);
  });

  it("describes the plan", () => {
    expect(clockPlanLabel(44, 17, late)).toBe("Rounds 1–10: 44s · Rounds 11–17: 30s");
    expect(clockPlanLabel(44, 17, null)).toBe("44s");
    expect(clockPlanLabel(44, 8, late)).toBe("44s");
    expect(clockPlanLabel(60, 2, { from_round: 2, seconds: 30 })).toBe("Round 1: 60s · Round 2: 30s");
  });
});
