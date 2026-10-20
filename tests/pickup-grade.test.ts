import { describe, expect, it } from "vitest";
import { pickupGrade } from "../src/lib/pickup-grade";
import type { LabPlayer } from "../src/lib/lab";
const player = (id: string, perWeek: number, team = id) => ({ id, name: id, pos: "RB", team, perWeek, ppg: perWeek, injury: "", trend: 0 } as LabPlayer);
describe("pickup grades", () => {
  it("grades the waiver-level player C, not an overall-value F", () => {
    const pool = [player("low", 3), player("mid", 6), player("high", 9)];
    expect(pickupGrade(pool[1]!, pool).letter).toBe("C");
  });
  it("prefers a lead-in-waiting over an equal-projection depth backup", () => {
    const lead = player("lead", 16, "A"), cuff = player("cuff", 6, "A");
    const otherLead = player("otherLead", 18, "B"), second = player("second", 10, "B"), depth = player("depth", 6, "B");
    const available = [cuff, depth];
    const players = [lead, cuff, otherLead, second, depth];
    expect(pickupGrade(cuff, available, { players }).score).toBeGreaterThan(pickupGrade(depth, available, { players }).score);
  });
  it("uses personal lineup gain and keeps kickers in their own group", () => {
    const a = player("a", 4), b = player("b", 12);
    expect(pickupGrade(a, [a, b], { gains: new Map([["a", 5], ["b", 0]]) }).letter).toBe("A+");
    const kicker = { ...a, id: "k", pos: "K" };
    expect(pickupGrade(kicker, [kicker, b], { group: "stream" }).letter).toBe("C");
  });
});
