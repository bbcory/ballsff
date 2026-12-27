import { describe, expect, it } from "vitest";
import { WINNERS, WINNERS_MAX, WINNERS_STANDINGS, winnersSay, winnersStanding, type WinnersPlace } from "./winners";

const PLACES: WinnersPlace[] = ["cage", "lot"];
const all = PLACES.flatMap((p) => WINNERS_STANDINGS.flatMap((s) => WINNERS[p][s].map((t) => ({ p, s, t }))));

describe("what the winners say at the gate", () => {
  it("has four lines for each of five standings at each place, forty in all, none twice", () => {
    expect(all).toHaveLength(40);
    expect(new Set(all.map((l) => l.t.toLowerCase())).size).toBe(40);
    for (const p of PLACES) for (const s of WINNERS_STANDINGS) expect(WINNERS[p][s]).toHaveLength(4);
  });

  it("keeps every line short enough to call across a court", () => {
    for (const l of all) {
      expect(l.t.length, l.t).toBeLessThanOrEqual(WINNERS_MAX);
      expect(l.t.trim()).toBe(l.t);
      expect(l.t.length).toBeGreaterThan(8);
      expect(/[\u2013\u2014]/.test(l.t), l.t).toBe(false);
    }
  });

  it("says nothing about betting, odds or cash, and names nobody real", () => {
    for (const l of all) expect(/\b(bet|bets|betting|odds|wager|gambl\w*|cash|money|dollars?|paid|pays?|NBA|NFL)\b|\$/i.test(l.t), l.t).toBe(false);
  });

  it("goes by his row there", () => {
    expect(winnersStanding({ row: 0, played: false })).toBe("new");
    expect(winnersStanding({ row: 0, played: true, lostLast: true })).toBe("lost");
    expect(winnersStanding({ row: 0, played: true })).toBe("lost");
    expect(winnersStanding({ row: 1, played: true })).toBe("won");
    expect(winnersStanding({ row: 2, played: true })).toBe("won");
    expect(winnersStanding({ row: 3, played: true })).toBe("run");
    expect(winnersStanding({ row: 5, played: true })).toBe("run");
    expect(winnersStanding({ row: 6, played: true })).toBe("owns");
    expect(winnersStanding({ row: 40, played: true })).toBe("owns");
  });

  it("gives a line for every place, row and visit, and a different one on the next visit", () => {
    for (const p of PLACES)
      for (const row of [0, 1, 2, 3, 5, 6, 12])
        for (const played of [false, true])
          for (let turn = -2; turn < 6; turn++) {
            const now = { row: played ? row : 0, played, lostLast: row === 0 };
            const t = winnersSay(p, now, turn);
            expect(WINNERS[p][winnersStanding(now)]).toContain(t);
            expect(winnersSay(p, now, turn + 1)).not.toBe(t);
            expect(winnersSay(p, now, turn + 4)).toBe(t);
          }
  });

  it("keeps the Cage's words at the Cage and the Lot's at the Lot", () => {
    for (const l of all) {
      if (/fence|wall|twenty-one/.test(l.t)) expect(l.p).toBe("cage");
      if (/tarmac|end zone|grill|chain man|car park|cars/.test(l.t)) expect(l.p).toBe("lot");
    }
  });
});
