import { describe, expect, it } from "vitest";
import { matchInjury } from "@/lib/injury-library";
import { recoveryRange, similarCases, type Stint } from "@/lib/injury-cases";

const s = (id: string, key: string, start: string, back: string | null, worst = "out", pos = "WR"): Stint => ({
  sport: "nfl", athleteId: id, name: id, position: pos, teamCode: "X", injuryKey: key, region: "ankle", startedOn: start, returnedOn: back, worstLevel: worst,
});

describe("injury guide", () => {
  it("prefers the specific comment over the body part", () => {
    expect(matchInjury("Ankle", "Suffered a high-ankle sprain")?.key).toBe("high_ankle");
    expect(matchInjury("Ankle", "")?.key).toBe("ankle");
    expect(matchInjury("Knee", "Torn ACL")?.key).toBe("acl");
  });
  it("trusts the report's injury field over loose words in the comment", () => {
    expect(matchInjury("Left Knee Sprain", "Head coach said he'll miss time")?.key).toBe("knee");
    expect(matchInjury("Hamstring Strain", "He came back to practice")?.key).toBe("hamstring");
    expect(matchInjury("Knee", "Felt a pop in his hip")?.key).toBe("knee");
  });
  it("ignores everyday words that only look like body parts", () => {
    expect(matchInjury("", "He scored twice before leaving")).toBeNull();
    expect(matchInjury("", "Football operations confirmed he contributed in March")).toBeNull();
    expect(matchInjury("", "Hit a three-pointer, then a jumper")).toBeNull();
    expect(matchInjury("", "Expected back next week")).toBeNull();
  });
  it("still reads real injuries from the comment when the field is blank", () => {
    expect(matchInjury("", "Suffered a concussion")?.key).toBe("concussion");
    expect(matchInjury("Lower Back", "")?.key).toBe("back");
    expect(matchInjury("Back Spasms", "")?.key).toBe("back");
    expect(matchInjury("Foot", "")?.key).toBe("foot");
  });
  it("does not guess for illness or rest", () => {
    expect(matchInjury("Illness", "")).toBeNull();
  });
  it("needs three finished cases before showing a recovery range", () => {
    expect(recoveryRange([s("a", "ankle", "2025-01-01", "2025-01-15"), s("b", "ankle", "2025-01-01", "2025-01-08")], "ankle")).toBeNull();
    const r = recoveryRange([s("a", "ankle", "2025-01-01", "2025-01-08"), s("b", "ankle", "2025-01-01", "2025-01-15"), s("c", "ankle", "2025-01-01", "2025-01-22", "questionable")], "ankle");
    expect(r?.medianWeeks).toBe(2);
    expect(r?.playedThroughPct).toBe(33);
  });
  it("ranks exact injury + position first and skips the player himself", () => {
    const list = similarCases([s("me", "ankle", "2025-01-01", null), s("rb", "ankle", "2025-02-01", "2025-02-10", "out", "RB"), s("wr", "ankle", "2024-01-01", "2024-01-10")], { athleteId: "me", injuryKey: "ankle", region: "ankle", position: "WR" });
    expect(list.map((c) => c.stint.athleteId)).toEqual(["wr", "rb"]);
  });
});
