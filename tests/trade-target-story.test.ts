import { describe, expect, it } from "vitest";
import { tradeTargetStory, type TargetFacts } from "../src/lib/trade-target-story";
const base: TargetFacts = { name: "A Guy", pos: "WR", side: "buy", shareBefore: 15, shareNow: 24, pts: 9, xp: 14, perWeek: 13, tdsLast3: 0, snapBefore: 70, snapNow: 85, rzPerGame: 2.5, adot: null, wopr: null, implied: 26, schedRank: 5, teams: 32, rostered: 90, started: 70, age: 25, projTrend: 0, leadOnIrNote: null, games: 5 };
describe("buy/sell write-ups", () => {
  it("two different players get different explanations", () => {
    const a = tradeTargetStory(base);
    const b = tradeTargetStory({ ...base, name: "B Man", shareBefore: 20, shareNow: 20, snapBefore: 80, snapNow: 60, rzPerGame: 0.3, implied: 17, schedRank: 20 });
    expect(a.why).not.toBe(b.why);
    expect(a.reasons.join()).not.toBe(b.reasons.join());
  });
  it("lightly rostered buys point to waivers instead of a trade", () => {
    expect(tradeTargetStory({ ...base, rostered: 20 }).action).toMatch(/waiver/);
  });
  it("falling snaps lower buy confidence", () => {
    expect(tradeTargetStory(base).confidence).toBe("High");
    expect(tradeTargetStory({ ...base, snapNow: 55, rzPerGame: 0.3, schedRank: 28, games: 3 }).confidence).toBe("Low");
  });
  it("heavy red-zone role weakens a sell-high", () => {
    const s = { ...base, side: "sell" as const, pts: 22, xp: 12, shareNow: 15, shareBefore: 15, schedRank: 20 };
    expect(tradeTargetStory({ ...s, rzPerGame: 3 }).keep).toBe(true);
    expect(tradeTargetStory({ ...s, rzPerGame: 3, snapBefore: 60, snapNow: 75, games: 3 }).keep).toBe(false);
  });
});

import { injuryRead } from "../src/lib/trade-target-story";
describe("injury context reads usage, not just the tag", () => {
  const f: TargetFacts = { ...base, shareBefore: 22, shareNow: 22, snapBefore: 85, snapNow: 84 };
  it("a tagged player with steady snaps and share is not downgraded", () => {
    expect(injuryRead({ ...f, injuryTag: "Questionable" }).adj).toBe(0);
  });
  it("a tagged player whose snaps dropped is downgraded on a buy", () => {
    expect(injuryRead({ ...f, injuryTag: "Questionable", snapNow: 60 }).adj).toBeLessThan(0);
  });
  it("back from injury at full role reads as healthy", () => {
    expect(injuryRead({ ...f, missedRecently: 2 }).adj).toBeGreaterThan(0);
  });
  it("a hurt teammate's shrinking role props up the next man", () => {
    const s = tradeTargetStory({ ...base, hurtTeammate: { name: "Big Star", tag: "Questionable", shareBefore: 28, shareNow: 18 } });
    expect(s.reasons.some((r) => r.includes("Star"))).toBe(true);
  });
});
