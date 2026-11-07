import { describe, expect, it } from "vitest";
import { FINISHES, FINISH_ODDS, FINISH_POOL_MIN, NUMBERED_STEP_DOWN, PRINT_RUN, finishBelow, finishRarity, nextPity } from "../src/lib/packs";
import { boomStat, comparePulls, duoPairs, holidayFor, holidayWindow, milestoneFor, rollInsert, thanksgiving, INSERT_ORDER, INSERT_ODDS, CARD_TYPES } from "../src/lib/card-types";
import { FOILS } from "../src/lib/card-materials";
import { expansionMode } from "../src/lib/card-gl";

describe("expansion finishes", () => {
  it("odds sum to 1 and every finish has a foil", () => {
    expect(Object.values(FINISH_ODDS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    for (const f of FINISHES) expect(FOILS[f]).toBeTruthy();
  });
  it("pool minimums climb with rarity", () => {
    const order = FINISHES.filter((f) => f !== "moment") as Array<keyof typeof FINISH_POOL_MIN>;
    for (let i = 1; i < order.length; i++) expect(FINISH_POOL_MIN[order[i]!]).toBeGreaterThanOrEqual(FINISH_POOL_MIN[order[i - 1]!]);
  });
  it("numbered runs shrink as rarity climbs; Black is one of one", () => {
    const runs = [...NUMBERED_STEP_DOWN].reverse().map((f) => PRINT_RUN[f]!);
    for (let i = 1; i < runs.length; i++) expect(runs[i]!).toBeLessThan(runs[i - 1]!);
    expect(PRINT_RUN.black).toBe(1);
    expect(finishRarity("black").oneInCards).toBe(2500);
  });
  it("Black and Moment step down to Superfractor", () => {
    expect(finishBelow("black")).toBe("super");
    expect(finishBelow("moment")).toBe("super");
    expect(finishBelow("glass")).toBe("ice");
  });
  it("Molten and Black reset the Gold Foil guarantee; Stained Glass doesn't", () => {
    expect(nextPity({ sinceFoil: 3, sinceGold: 10 }, ["molten"]).sinceGold).toBe(0);
    expect(nextPity({ sinceFoil: 3, sinceGold: 10 }, ["black"]).sinceGold).toBe(0);
    expect(nextPity({ sinceFoil: 3, sinceGold: 10 }, ["glass"]).sinceGold).toBe(11);
  });
  it("routes the new finishes and card types to the expansion shader", () => {
    expect(expansionMode("nebula", "base")).toEqual({ mode: 8, over: 0 });
    expect(expansionMode("holo", "base")).toBeNull();
    expect(expansionMode("goldfoil", "city")).toEqual({ mode: 20, over: 4 });
    expect(expansionMode("black", "duo")).toEqual({ mode: 24, over: 5 });
  });
});

describe("card types", () => {
  it("has every insert in the roll order", () => {
    expect(INSERT_ORDER.length).toBe(CARD_TYPES.length - 1);
    for (const t of INSERT_ORDER) expect(INSERT_ODDS[t]).toBeGreaterThan(0);
  });
  it("rolls only available types, and holiday only in its week", () => {
    expect(rollInsert(() => 0, { city: false, boom: true }, false)).toBe("boom");
    expect(rollInsert(() => 0, { holiday: true }, false)).toBeNull();
    expect(rollInsert(() => 0, { holiday: true }, true)).toBe("holiday");
    expect(rollInsert(() => 0.99, { city: true, boom: true, duo: true, rookie: true, milestone: true, holiday: true }, true)).toBeNull();
  });
  it("finds the Boom stat", () => {
    expect(boomStat("nba", { pts: 45, reb: 5 })).toEqual({ value: "45", label: "POINTS" });
    expect(boomStat("nba", { pts: 22, reb: 11, ast: 10 })?.label).toBe("TRIPLE-DOUBLE");
    expect(boomStat("nfl", { pass_td: 4, rush_td: 2 })).toEqual({ value: "6", label: "TOTAL TDS" });
    expect(boomStat("nba", { pts: 30 })).toBeNull();
  });
  it("finds career highs only after enough games", () => {
    const earlier = Array.from({ length: 20 }, (_, i) => ({ pts: 20 + (i % 10) }));
    expect(milestoneFor("nba", { pts: 41 }, earlier)).toEqual({ headline: "CAREER HIGH", value: "41", label: "POINTS" });
    expect(milestoneFor("nba", { pts: 25 }, earlier)).toBeNull();
    expect(milestoneFor("nba", { pts: 41 }, earlier.slice(0, 5))).toBeNull();
  });
  it("knows the holidays", () => {
    expect(thanksgiving(2026)).toBe("2026-11-26");
    expect(holidayFor("nba", "2026-12-25")?.name).toBe("CHRISTMAS DAY");
    expect(holidayFor("nfl", "2026-11-26")?.name).toBe("THANKSGIVING");
    expect(holidayWindow("nba", "2026-12-28")).toBe("2026-12-25");
    expect(holidayWindow("nba", "2027-01-02")).toBeNull();
  });
  it("pairs teammates for a Duo", () => {
    const g = (a: string, s: number, team = "OKC") => ({ athleteId: a, gameId: "1", teamCode: team, bbScore: s });
    const pairs = duoPairs([g("a", 90), g("b", 80), g("c", 76), g("d", 95, "DEN")]);
    expect(pairs.length).toBe(1);
    expect(pairs[0]!.map((x) => x.athleteId)).toEqual(["a", "b"]);
  });
  it("ranks pulls by finish, then serial", () => {
    const p = (finish: string, serial: number | null, cardType = "base") => ({ finish, cardType, serial, bbScore: 80, acquiredAt: "2026-11-07T01:00:00Z" });
    const list = [p("goldfoil", 3), p("black", 1), p("goldfoil", 1), p("ice", 2, "city")];
    list.sort(comparePulls(FINISHES));
    expect(list.map((x) => `${x.finish}${x.serial}`)).toEqual(["black1", "goldfoil1", "goldfoil3", "ice2"]);
  });
});

import { boostedOdds, rollPackFinishes, finishRank as rankOf } from "../src/lib/packs";
describe("odds boosts", () => {
  it("scales every rare finish and keeps the table summing to 1", () => {
    const b = boostedOdds(10);
    expect(Object.values(b).reduce((a, x) => a + x, 0)).toBeCloseTo(1, 9);
    expect(b.black).toBeCloseTo(0.004, 6);
    expect(b.base).toBeLessThan(0.67);
    const huge = boostedOdds(100);
    expect(huge.base).toBeCloseTo(0.02, 6);
    expect(boostedOdds(1)).toEqual(FINISH_ODDS);
  });
  it("a floor raises the best card", () => {
    const out = rollPackFinishes(() => 0.99, { sinceFoil: 0, sinceGold: 0 }, { luck: 1, floor: "goldfoil", inserts: 1 });
    expect(Math.max(...out.map(rankOf))).toBe(rankOf("goldfoil"));
  });
  it("boosts inserts", () => {
    expect(rollInsert(() => 0.1, { city: true }, false, 1)).toBeNull();
    expect(rollInsert(() => 0.1, { city: true }, false, 10)).toBe("city");
  });
});

import { binderValue, cardPoints } from "../src/lib/binder-value";
describe("binder value", () => {
  const c = (finish: any, extra: Partial<{ serial: number | null; cardType: string; athleteId: string }> = {}) => ({ finish, serial: null, bbScore: 80, athleteId: "a", sport: "nba", ...extra });
  it("rarer finishes are worth far more", () => {
    expect(cardPoints(c("black"))).toBeGreaterThan(cardPoints(c("super")) * 4);
    expect(cardPoints(c("holo"))).toBeGreaterThan(cardPoints(c("base")));
  });
  it("serial #1 and inserts add value", () => {
    expect(cardPoints(c("goldfoil", { serial: 1 }))).toBeGreaterThan(cardPoints(c("goldfoil", { serial: 30 })));
    expect(cardPoints(c("holo", { cardType: "city" }))).toBeGreaterThan(cardPoints(c("holo")));
  });
  it("adds variety and picks the best card", () => {
    const v = binderValue([c("base"), c("base", { athleteId: "b" }), c("molten", { serial: 3 })]);
    expect(v.players).toBe(2);
    expect(v.best?.finish).toBe("molten");
    expect(v.value).toBe(Math.round(1.8 + 1.8 + 90 * 1.2 + 0.8 + 4));
  });
});
