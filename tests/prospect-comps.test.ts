import { describe, expect, it } from "vitest";
import { categorize, compSummary, findComps, fromPastFile, outcomeOf, spearman, type PastPlayer } from "../src/lib/prospect-comps";

const wr = (i: number, yds: number, h: number, w: number, o: [number, number, number, number]): PastPlayer => ({
  year: 2020, pick: i + 1, round: 1, name: `Past ${i}`, pos: "WR", group: "WR", school: "U", heightIn: h, weightLb: w, grade: 80, ovr: i + 1, seasons: 3,
  season: { receiving: { REC: Math.round(yds / 14), YDS: yds, AVG: 14, TD: Math.round(yds / 110) } },
  outcome: { wAv: o[0], games: o[1], started: o[2], proBowls: o[3], allPro: 0, age: 21 },
});
const pool = Array.from({ length: 20 }, (_, i) => wr(i, 500 + i * 50, 70 + (i % 6), 185 + i * 2, [10 + i, 60 + i, i > 12 ? 5 : i > 6 ? 2 : 0, i > 17 ? 2 : 0]));

describe("prospect comps", () => {
  it("reads the past-classes file and a flat season line into the same categories", () => {
    const players = fromPastFile({ fetchedAt: "x", labels: { receiving: ["REC", "YDS", "AVG", "TD", "LNG"] }, rows: [[2022, 8, 1, "Drake London", "WR", "USC", 76, 213, "1", 92, 9, 3, { receiving: ["88", "1,084", "12.3", "7", "40"] }, [20, 60, 4, 0, 0, 21]], [2022, 200, 6, "A Kicker", "PK", "U", 70, 180, "2", 0, 0, 4, {}, null]] });
    expect(players).toHaveLength(1);
    expect(players[0]!.season["receiving"]!["YDS"]).toBe(1084);
    expect(players[0]!.outcome!.started).toBe(4);
    expect(categorize(["REC", "YDS", "AVG", "TD", "LNG", "CAR", "YDS", "AVG", "TD", "LNG", "FUM", "LST"], ["94", "1,572", "16.7", "20", "72", "2", "7", "3.5", "0", "5", "0", "0"])).toEqual({
      receiving: { REC: 94, YDS: 1572, AVG: 16.7, TD: 20, LNG: 72 }, rushing: { CAR: 2, YDS: 7, AVG: 3.5, TD: 0, LNG: 5 }, fumbles: { FUM: 0, LST: 0 },
    });
  });
  it("finds the closest past picks by size and production", () => {
    const target = { group: "WR", heightIn: 75, weightLb: 221, season: { receiving: { REC: 100, YDS: 1400, AVG: 14, TD: 13 } } };
    const comps = findComps(target, pool, 2026);
    expect(comps).toHaveLength(5);
    expect(["Past 17", "Past 18"]).toContain(comps[0]!.player.name);
    expect(comps[0]!.similarity).toBeGreaterThan(comps[4]!.similarity);
    expect(comps.every((c) => c.shared >= 3)).toBe(true);
    // No stats to compare, or a pool too small or too recent: nothing rather than a guess.
    expect(findComps({ ...target, season: {} }, pool, 2026)).toEqual([]);
    expect(findComps(target, pool.slice(0, 8), 2026)).toEqual([]);
    expect(findComps(target, pool, 2021)).toEqual([]);
    expect(findComps({ ...target, group: "QB" }, pool, 2026)).toEqual([]);
    // Linemen: size alone is not a comparison.
    expect(findComps({ group: "OL", heightIn: 77, weightLb: 315, season: {} }, pool.map((p) => ({ ...p, group: "OL" })), 2026)).toEqual([]);
    expect(findComps({ group: "OL", heightIn: 77, weightLb: 315, season: {}, rank: 12 }, pool.map((p) => ({ ...p, group: "OL" })), 2026)).toHaveLength(5);
  });
  it("says what each became and how the group turned out", () => {
    expect(outcomeOf(pool[19]!, 2026)).toMatchObject({ tier: "star", label: "Star" });
    expect(outcomeOf(pool[14]!, 2026).tier).toBe("starter");
    expect(outcomeOf(pool[8]!, 2026).tier).toBe("contributor");
    expect(outcomeOf({ ...pool[0]!, outcome: { wAv: 1, games: 9, started: 0, proBowls: 0, allPro: 0, age: 22 } }, 2026).tier).toBe("backup");
    expect(outcomeOf(pool[19]!, 2026).line).toBe("5 of 7 seasons as a starter, 79 games, 2 Pro Bowls");
    const comps = findComps({ group: "WR", heightIn: 75, weightLb: 221, season: { receiving: { REC: 100, YDS: 1400, AVG: 14, TD: 13 } } }, pool, 2026);
    expect(compSummary(comps, 2026)).toMatch(/^Of the 5 past picks most like him on paper, 5 became starters, \d of them a star\. They went between picks \d+ and \d+\.$/);
  });
  it("rank correlation", () => {
    const x = Array.from({ length: 12 }, (_, i) => i);
    expect(spearman(x, x.map((v) => v * 2))).toBe(1);
    expect(spearman(x, x.map((v) => -v))).toBe(-1);
    expect(spearman([1, 2], [1, 2])).toBeNull();
  });
});

import { parseSize, pastClassView } from "../src/lib/prospect-comps";
describe("prospect comps: rank, size and past classes", () => {
  it("reads size text", () => {
    expect(parseSize("6' 3\"", "215 lbs")).toEqual({ heightIn: 75, weightLb: 215 });
    expect(parseSize("6-1", "198")).toEqual({ heightIn: 73, weightLb: 198 });
    expect(parseSize("", "")).toEqual({ heightIn: null, weightLb: null });
  });
  it("a top-ranked prospect is matched with players who were ranked the same way", () => {
    const target = { group: "WR", heightIn: 72, weightLb: 200, season: { receiving: { REC: 68, YDS: 950, AVG: 14, TD: 9 } } };
    const plain = findComps(target, pool, 2026).map((c) => c.player.pick);
    const top = findComps({ ...target, rank: 1 }, pool, 2026).map((c) => c.player.pick);
    expect(Math.min(...top)).toBeLessThan(Math.min(...plain));
    expect(top).toContain(1);
  });
  it("past class view", () => {
    const v = pastClassView([...pool, { ...pool[0]!, year: 2026, pick: 1, name: "New" }], undefined, 2026);
    expect(v.years).toEqual([2026, 2020]);
    expect(v.year).toBe(2020);
    expect(v.rows).toHaveLength(20);
    expect(v.rows[19]).toMatchObject({ pick: 20, tier: "star", preRank: 20 });
    expect(v.lines[0]).toBe("7 of 20 first-round picks became starters or better.");
    const early = pastClassView([...pool, { ...pool[0]!, year: 2026, pick: 1, name: "New" }], 2026, 2026);
    expect(early.rows[0]!.tier).toBeNull();
    expect(early.lines[0]).toMatch(/^Too early/);
  });
});
