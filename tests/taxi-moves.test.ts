import { describe, expect, it } from "vitest";
import { checkTaxiMove, emptyTaxiLog, moveCost, movesLeft, movesLine, normalizeTaxiLog, recordTaxiMove, taxiSeasonMode, withTaxiSeasonMode, type TaxiMove } from "../src/lib/taxi-moves";

const limit3 = { taxiMovesPerSeason: 3, taxiNoReturn: false };
const noReturn = { taxiMovesPerSeason: 0, taxiNoReturn: true };
const off = { taxiMovesPerSeason: 0, taxiNoReturn: false };
const move = (m: Partial<TaxiMove>): TaxiMove => ({ season: 2026, teamId: "t1", inSeason: true, stash: [], promote: [], ...m });

describe("move limit", () => {
  it("a swap is one move, two stashes are two", () => {
    expect(moveCost({ stash: ["a"], promote: ["b"] })).toBe(1);
    expect(moveCost({ stash: ["a", "b"], promote: [] })).toBe(2);
    expect(moveCost({ stash: [], promote: ["a"] })).toBe(1);
  });
  it("counts stashes and promotions in season and stops at the limit", () => {
    let log = emptyTaxiLog();
    for (const m of [move({ stash: ["a"] }), move({ promote: ["a"] }), move({ stash: ["b"], promote: ["c"] })]) {
      expect(checkTaxiMove(limit3, log, m)).toBeNull();
      log = recordTaxiMove(limit3, log, m, "2026-10-01");
    }
    expect(movesLeft(limit3, log, 2026, "t1")).toBe(0);
    expect(checkTaxiMove(limit3, log, move({ promote: ["b"] }))).toContain("used all 3");
    expect(checkTaxiMove(limit3, log, move({ teamId: "t2", stash: ["z"] }))).toBeNull();
  });
  it("says how many are left when a move needs more than that", () => {
    const log = recordTaxiMove(limit3, emptyTaxiLog(), move({ stash: ["a", "b"] }), "2026-10-01");
    expect(checkTaxiMove(limit3, log, move({ stash: ["c", "d"] }))).toBe("That takes 2 taxi moves and your team has 1 left this season (the league allows 3).");
  });
  it("the offseason is free and a new season starts over", () => {
    let log = recordTaxiMove(limit3, emptyTaxiLog(), move({ stash: ["a", "b", "c"] }), "2026-10-01");
    expect(checkTaxiMove(limit3, log, move({ inSeason: false, stash: ["d"] }))).toBeNull();
    log = recordTaxiMove(limit3, log, move({ inSeason: false, stash: ["d"] }), "2027-03-01");
    expect(movesLeft(limit3, log, 2026, "t1")).toBe(0);
    expect(movesLeft(limit3, log, 2027, "t1")).toBe(3);
  });
  it("nothing is counted while the rule is off", () => {
    const log = recordTaxiMove(off, emptyTaxiLog(), move({ stash: ["a"], promote: ["b"] }), "2026-10-01");
    expect(log).toEqual(emptyTaxiLog());
    expect(movesLeft(off, log, 2026, "t1")).toBeNull();
  });
});

describe("no return", () => {
  it("a player moved up can't go back on that team's taxi, but can on another team's", () => {
    const log = recordTaxiMove(noReturn, emptyTaxiLog(), move({ promote: ["a"] }), "2026-10-01");
    expect(checkTaxiMove(noReturn, log, move({ stash: ["a"] }), () => "Tyler Warren")).toContain("Tyler Warren was already moved up");
    expect(checkTaxiMove(noReturn, log, move({ inSeason: false, stash: ["a"] }))).not.toBeNull();
    expect(checkTaxiMove(noReturn, log, move({ teamId: "t2", stash: ["a"] }))).toBeNull();
    expect(checkTaxiMove(noReturn, log, move({ stash: ["b"] }))).toBeNull();
  });
  it("is not checked when the rule is off, even with an old record", () => {
    const log = recordTaxiMove(noReturn, emptyTaxiLog(), move({ promote: ["a"] }), "2026-10-01");
    expect(checkTaxiMove(off, log, move({ stash: ["a"] }))).toBeNull();
  });
});

describe("the saved log and the screen line", () => {
  it("reads anything safely", () => {
    expect(normalizeTaxiLog(null)).toEqual(emptyTaxiLog());
    expect(normalizeTaxiLog({ moves: { "2026": { t1: 2 } } })).toEqual({ moves: { "2026": { t1: 2 } }, promoted: {} });
  });
  it("keeps only the two newest seasons of counts", () => {
    let log = emptyTaxiLog();
    for (const season of [2024, 2025, 2026]) log = recordTaxiMove(limit3, log, move({ season, stash: ["a"] }), `${season}-10-01`);
    expect(Object.keys(log.moves)).toEqual(["2025", "2026"]);
  });
  it("tells the manager where he stands", () => {
    const log = recordTaxiMove(limit3, emptyTaxiLog(), move({ stash: ["a"] }), "2026-10-01");
    expect(movesLine(limit3, log, 2026, "t1", true)).toBe("2 of 3 taxi moves left this season. A swap counts as one.");
    expect(movesLine(limit3, log, 2026, "t1", false)).toContain("Offseason");
    expect(movesLine(off, log, 2026, "t1", true)).toBeNull();
  });
});

describe("the in-season choice on the settings screen", () => {
  it("maps the stored fields to one choice and back", () => {
    const base = { taxiLocksInSeason: false, taxiMovesPerSeason: 0 };
    expect(taxiSeasonMode(base)).toBe("open");
    expect(withTaxiSeasonMode(base, "limited")).toEqual({ taxiLocksInSeason: false, taxiMovesPerSeason: 3 });
    expect(withTaxiSeasonMode({ taxiLocksInSeason: false, taxiMovesPerSeason: 5 }, "limited").taxiMovesPerSeason).toBe(5);
    expect(withTaxiSeasonMode({ taxiLocksInSeason: false, taxiMovesPerSeason: 5 }, "locked")).toEqual({ taxiLocksInSeason: true, taxiMovesPerSeason: 0 });
    expect(taxiSeasonMode({ taxiLocksInSeason: true, taxiMovesPerSeason: 4 })).toBe("locked");
    expect(withTaxiSeasonMode({ taxiLocksInSeason: true, taxiMovesPerSeason: 0 }, "open")).toEqual(base);
  });
});
