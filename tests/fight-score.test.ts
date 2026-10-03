import { describe, expect, it } from "vitest";
import { computeFightScore } from "../src/lib/play-score";

describe("computeFightScore", () => {
  it("orders quick title KO > late decision > loss", () => {
    const ko = computeFightScore({ result: "W", method: "KO/TKO", round: 1, time: "0:13", scheduledRounds: 5, title: true }).score;
    const dec = computeFightScore({ result: "W", method: "U Dec", round: 3, time: "5:00", scheduledRounds: 3, title: false }).score;
    const loss = computeFightScore({ result: "L", method: "KO/TKO", round: 1, time: "0:13", scheduledRounds: 3, title: false }).score;
    expect(ko).toBeGreaterThan(9);
    expect(ko).toBeGreaterThan(dec);
    expect(dec).toBeGreaterThan(loss);
  });
});
