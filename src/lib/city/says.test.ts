import { describe, expect, it } from "vitest";
import { SAYS_MAX, SAYS_WHEN, STREET_VOICES, says, saysNext, saysWhen } from "./says";

const all = STREET_VOICES.flatMap((v) => SAYS_WHEN.flatMap((w) => v.lines[w].map((t, i) => ({ who: v.id, when: w, how: i === 0 ? "pass" : "tap", t }) as const)));

describe("what Coral Street says", () => {
  it("has the six who were asked for, and everybody else who stands there", () => {
    const ids = STREET_VOICES.map((v) => v.id);
    for (const id of ["city-lou", "city-pell", "city-junie", "city-barber", "city-drip", "city-busker"]) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives everybody eight lines: two for each of the four times", () => {
    for (const v of STREET_VOICES) {
      expect(Object.keys(v.lines).sort()).toEqual([...SAYS_WHEN].sort());
      for (const w of SAYS_WHEN) expect(v.lines[w]).toHaveLength(2);
    }
    expect(all).toHaveLength(STREET_VOICES.length * 8);
  });

  it("keeps every line short enough for a phone, and none empty", () => {
    for (const l of all) {
      expect(l.t.trim().length, `${l.who} ${l.when} ${l.how}`).toBeGreaterThan(0);
      expect(l.t.length, `${l.who} ${l.when} ${l.how}: ${l.t}`).toBeLessThanOrEqual(SAYS_MAX[l.how]);
      expect(l.t, l.t).toBe(l.t.trim());
    }
  });

  it("never says the same thing twice, whoever says it", () => {
    const seen = new Set(all.map((l) => l.t.toLowerCase()));
    expect(seen.size).toBe(all.length);
  });

  it("says nothing about betting, odds or cash", () => {
    const no = /\b(bet|bets|betting|odds|wager|gambl\w*|parlay|cash|money|dollars?|bucks?|paid|pay|price|prices|coins?|points? spread|jackpot|lottery|casino)\b|\$/i;
    for (const l of all) expect(no.test(l.t), l.t).toBe(false);
  });

  it("has no long dashes, and no real league or brand", () => {
    for (const l of all) {
      expect(/[\u2013\u2014]/.test(l.t), l.t).toBe(false);
      expect(/\b(NBA|NFL|NCAA|Nike|Jordan|Adidas|ESPN)\b/i.test(l.t), l.t).toBe(false);
    }
  });

  it("puts a game before the hour", () => {
    expect(saysWhen({ night: false })).toBe("day");
    expect(saysWhen({ night: true, last: null })).toBe("night");
    expect(saysWhen({ night: true, last: "win" })).toBe("win");
    expect(saysWhen({ night: false, last: "loss" })).toBe("loss");
  });

  it("answers by id, and says nothing for somebody who isn't there", () => {
    expect(says("city-lou", "loss", "pass")).toBe("Extra onion, don't argue.");
    expect(says("city-dad", "win", "pass")).toBe("Hey. Good game.");
    expect(says("city-nobody", "day", "tap")).toBe("");
  });

  it("never has anybody say the same thing twice running", () => {
    for (const v of STREET_VOICES)
      for (const night of [false, true])
        for (const last of [null, "win", "loss"] as const)
          for (const how of ["pass", "tap"] as const) {
            const now = { night, last };
            const a = saysNext(v.id, now, how, 0), b = saysNext(v.id, now, how, 1), c = saysNext(v.id, now, how, 2);
            expect(a).not.toBe("");
            expect(b).not.toBe(a);
            expect(c).toBe(a);
          }
  });
});
