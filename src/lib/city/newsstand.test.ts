import { describe, expect, it } from "vitest";
import { frontPage, NEWS_MAX, NEWS_PAGES, newsIds, type NewsFact, type NewsWhere } from "./newsstand";

const PARK: [NewsWhere, "hoops" | "football", string][] = [
  ["cage", "hoops", "The Lighthouse"], ["old-gym", "hoops", "Night Watch"], ["shore", "hoops", "Sunday Shift"],
  ["lot", "football", "The Regulars"], ["roof", "football", "Screen Door"], ["sand", "football", "Deep End"],
];
const SCORES: [number, number][] = [[21, 19], [21, 8], [21, 12], [19, 21], [9, 21], [14, 21], [7, 0], [28, 27], [6, 7], [35, 7]];
const facts: NewsFact[] = [];
for (const [where, sport, foe] of PARK)
  for (const [mine, theirs] of SCORES)
    for (const row of [0, 1, 3, 6])
      for (const first of [false, true]) {
        const won = mine > theirs;
        facts.push({ name: "Okonkwo-Reyes", where, sport, won, mine, theirs, foe, row: won ? Math.max(1, row) : 0, first: won && first });
      }
for (const stage of ["hs", "college", "pro"] as const)
  for (const [mine, theirs] of [[88, 61], [70, 68], [64, 66], [55, 90], [77, 70]] as const)
    for (const started of [true, false]) {
      for (const line of [{ pts: 34, reb: 4, ast: 3 }, { pts: 14, reb: 12, ast: 2 }, { pts: 12, reb: 3, ast: 11 }, { pts: 5, reb: 1, ast: 1 }, { pts: 17, reb: 5, ast: 4 }])
        facts.push({ name: "Vandersloot", where: "career", sport: "hoops", won: mine > theirs, mine, theirs, foe: "Coastal Carolina", stage, started, ...line });
      for (const line of [{ yds: 212, td: 3 }, { yds: 164, td: 1 }, { yds: 12, td: 0 }, { yds: 88, td: 1 }])
        facts.push({ name: "Vandersloot", where: "career", sport: "football", won: mine > theirs, mine: Math.round(mine / 3), theirs: Math.round(theirs / 3), foe: "Coastal Carolina", stage, started, ...line });
    }
const pages = facts.flatMap((f) => [0, 1, 2, 3].map((day) => ({ f, p: frontPage(f, day) })));
const numbers = (t: string) => [...t.matchAll(/\d+/g)].map((m) => Number(m[0]));

describe("the newsstand", () => {
  it("has forty pages, each its own", () => {
    expect(NEWS_PAGES).toBe(40);
    expect(new Set(newsIds()).size).toBe(40);
  });

  it("prints a page about the game for every place, won or lost, and every stage of a career", () => {
    for (const { f, p } of pages) expect(p.id.startsWith("quiet."), `${f.where} ${f.mine}-${f.theirs} ${f.stage ?? ""}`).toBe(false);
  });

  it("uses every one of the forty for some game or some quiet day", () => {
    const used = new Set([...pages.map((x) => x.p.id), ...[0, 1, 2, 3].map((d) => frontPage(null, d).id)]);
    for (const id of newsIds()) expect(used.has(id), id).toBe(true);
  });

  it("prints only numbers the game really had", () => {
    for (const { f, p } of pages) {
      const real = new Set([f.mine, f.theirs, Math.abs(f.mine - f.theirs), f.row, f.pts, f.reb, f.ast, f.yds, f.td].filter((x): x is number => typeof x === "number"));
      for (const n of numbers(`${p.head} ${p.under}`)) expect(real.has(n), `${p.id}: ${n} in "${p.head} / ${p.under}"`).toBe(true);
    }
  });

  it("says who won the right way round", () => {
    for (const { f, p } of pages) {
      if (p.id.endsWith(".win") || p.id.endsWith(".first") || p.id.endsWith(".row") || p.id.endsWith(".shutout") || p.id.endsWith(".shutdown")) expect(f.won, p.id).toBe(true);
      if (p.id.endsWith(".loss")) expect(f.won, p.id).toBe(false);
    }
  });

  it("fits a phone: a headline in capitals, a short line under it, nothing empty", () => {
    for (const { p } of [...pages, ...[0, 1, 2, 3].map((d) => ({ p: frontPage(null, d) }))]) {
      expect(p.head.length, `${p.id}: ${p.head}`).toBeLessThanOrEqual(NEWS_MAX.head);
      expect(p.under.length, `${p.id}: ${p.under}`).toBeLessThanOrEqual(NEWS_MAX.under);
      expect(p.head, p.id).toBe(p.head.toUpperCase());
      expect(p.head.length).toBeGreaterThan(4);
      expect(`${p.head}${p.under}`).not.toMatch(/undefined|NaN|\[object|[\u2013\u2014]/);
    }
  });

  it("says nothing about betting, odds or cash", () => {
    for (const { p } of pages) expect(/\b(bet|bets|betting|odds|wager|gambl\w*|cash|money|dollars?|paid|pays?)\b|\$/i.test(`${p.head} ${p.under}`), p.id).toBe(false);
  });

  it("shows the same page all day, and the town's own page when nothing was played", () => {
    const f = facts[0]!;
    expect(frontPage(f, 5)).toEqual(frontPage(f, 5));
    expect(frontPage(null, 2).id.startsWith("quiet.")).toBe(true);
    expect(new Set([0, 1, 2, 3].map((d) => frontPage(undefined, d).id)).size).toBe(4);
  });
});
