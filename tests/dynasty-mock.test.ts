import { describe, expect, it } from "vitest";
import { aiDynastyPick, assignStrategies, bestLineup, gradeDraft, isSuperflex, positionTargets, seededRng, slotPicks, snakeSlot, styleLean, type DynastyMockPlayer } from "../src/lib/dynasty-mock";

const CORY = [
  { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 },
  { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "IR", count: 2 },
];
const ONE_QB = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 3 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "K", count: 1 }, { slot: "DEF", count: 1 }, { slot: "BN", count: 6 }];

function board(): DynastyMockPlayer[] {
  const pos = ["QB", "RB", "WR", "WR", "TE", "RB", "WR", "QB"];
  const out: DynastyMockPlayer[] = [];
  for (let i = 0; i < 300; i++) out.push({ id: `p${i}`, name: `P${i}`, position: pos[i % pos.length]!, team: "CIN", age: 22 + (i % 10), headshot: null, rank: i + 1, score: 100 - i * 0.3 });
  for (let i = 0; i < 4; i++) {
    out.push({ id: `k${i}`, name: `K${i}`, position: "K", team: "CIN", age: 30, headshot: null, rank: 301 + i * 2, score: 5 });
    out.push({ id: `d${i}`, name: `D${i}`, position: "DEF", team: "CIN", age: null, headshot: null, rank: 302 + i * 2, score: 5 });
  }
  return out;
}

function runMock(slots: typeof CORY, teams: number, rounds: number, seed: number) {
  const rng = seededRng(seed);
  const styles = assignStrategies(teams, rng);
  let avail = board();
  const rosters: DynastyMockPlayer[][] = Array.from({ length: teams }, () => []);
  for (let o = 1; o <= teams * rounds; o++) {
    const slot = snakeSlot(o, teams);
    const roster = rosters[slot - 1]!;
    const p = aiDynastyPick(avail, roster, { round: Math.ceil(o / teams), rounds, slots, strategy: styles[slot - 1]!, personality: 1, picksLeft: rounds - roster.length, rng })!;
    roster.push(p);
    avail = avail.filter((x) => x.id !== p.id);
  }
  return rosters;
}

describe("dynasty mock", () => {
  it("snake order and a slot's picks agree", () => {
    expect([1, 12, 13, 24, 25].map((o) => snakeSlot(o, 12))).toEqual([1, 12, 12, 1, 1]);
    expect(slotPicks(1, 12, 3)).toEqual([1, 24, 25]);
    for (const o of slotPicks(5, 12, 19)) expect(snakeSlot(o, 12)).toBe(5);
  });

  it("superflex counts as a QB starter", () => {
    expect(isSuperflex(CORY)).toBe(true);
    expect(isSuperflex(ONE_QB)).toBe(false);
    expect(positionTargets(CORY, 19).starters.QB).toBe(2);
    expect(positionTargets(CORY, 19).cap.QB).toBe(3);
  });

  it("every superflex team ends with at least two QBs and a full lineup", () => {
    for (const r of runMock(CORY, 12, 19, 7)) {
      expect(r).toHaveLength(19);
      expect(r.filter((p) => p.position === "QB").length).toBeGreaterThanOrEqual(2);
      expect(bestLineup(r, CORY).rows.every((row) => row.player)).toBe(true);
    }
  });

  it("K and DEF only come at the end, and only when the lineup starts them", () => {
    const rosters = runMock(ONE_QB, 2, 15, 3);
    for (const r of rosters) {
      const kIdx = r.findIndex((p) => p.position === "K");
      const dIdx = r.findIndex((p) => p.position === "DEF");
      expect(kIdx).toBeGreaterThanOrEqual(13);
      expect(dIdx).toBeGreaterThanOrEqual(13);
    }
    expect(runMock(CORY, 12, 19, 9).flat().some((p) => p.position === "K" || p.position === "DEF")).toBe(false);
  });

  it("styles lean the right way", () => {
    expect(styleLean({ age: 21, position: "WR" }, "youth")).toBeGreaterThan(1);
    expect(styleLean({ age: 28, position: "RB" }, "youth")).toBeLessThan(1);
    expect(styleLean({ age: 26, position: "WR" }, "win_now")).toBeGreaterThan(1);
    expect(styleLean({ age: 21, position: "WR", rookie: true }, "win_now")).toBeLessThan(1);
    expect(styleLean({ age: 30, position: "WR" }, "balanced")).toBe(1);
  });

  it("grades the best roster A+ and the worst D", () => {
    const b = board();
    const strong = { slot: 1, picks: b.slice(0, 19) };
    const weak = { slot: 2, picks: b.slice(200, 219) };
    const mid = { slot: 3, picks: b.slice(100, 119) };
    const g = gradeDraft([strong, weak, mid], CORY);
    expect(g.find((x) => x.slot === 1)!.grade).toBe("A+");
    expect(g.find((x) => x.slot === 2)!.grade).toBe("D");
    expect(g.find((x) => x.slot === 1)!.place).toBe(1);
  });
});

describe("daily-sport dynasty mocks", () => {
  const NBA_ELIG = { PG: ["PG"], SG: ["SG"], SF: ["SF"], PF: ["PF"], C: ["C"], G: ["PG", "SG"], F: ["SF", "PF"], UTIL: ["PG", "SG", "SF", "PF", "C"] };
  const NBA_SLOTS = [{ slot: "PG", count: 1 }, { slot: "SG", count: 1 }, { slot: "SF", count: 1 }, { slot: "PF", count: 1 }, { slot: "C", count: 1 }, { slot: "G", count: 1 }, { slot: "F", count: 1 }, { slot: "UTIL", count: 2 }, { slot: "BN", count: 3 }, { slot: "IR", count: 2 }];
  const hoops = (): DynastyMockPlayer[] => {
    const pos = ["PG", "SG/SF", "SF/PF", "PF/C", "C", "PG/SG"];
    return Array.from({ length: 200 }, (_, i) => ({ id: `h${i}`, name: `H${i}`, position: pos[i % pos.length]!, team: "BOS", age: 20 + (i % 15), headshot: null, rank: i + 1, score: 100 - i * 0.4 }));
  };

  it("fills every basketball slot, using any listed position", () => {
    const picks = hoops().slice(0, 12);
    const { rows } = bestLineup(picks, NBA_SLOTS, NBA_ELIG);
    expect(rows).toHaveLength(9);
    expect(rows.every((r) => r.player)).toBe(true);
    expect(rows.map((r) => r.slot)).not.toContain("SF_");
  });

  it("targets come from the sport's slots", () => {
    const t = positionTargets(NBA_SLOTS, 12, NBA_ELIG);
    expect(Object.keys(t.starters).sort()).toEqual(["C", "PF", "PG", "SF", "SG"]);
    expect(t.starters.C).toBeCloseTo(1.4, 1);
  });

  it("AI teams in a basketball mock end up with a full lineup", () => {
    const rng = seededRng(7);
    const left = hoops();
    const rosters: DynastyMockPlayer[][] = Array.from({ length: 10 }, () => []);
    for (let overall = 1; overall <= 120; overall++) {
      const slot = snakeSlot(overall, 10);
      const r = rosters[slot - 1]!;
      const p = aiDynastyPick(left, r, { round: Math.ceil(overall / 10), rounds: 12, slots: NBA_SLOTS, strategy: "balanced", personality: 1, picksLeft: 12 - r.length, rng, eligibility: NBA_ELIG, ages: { young: 25, old: 30 } })!;
      left.splice(left.indexOf(p), 1);
      r.push(p);
    }
    for (const r of rosters) expect(bestLineup(r, NBA_SLOTS, NBA_ELIG).rows.every((x) => x.player)).toBe(true);
    const g = gradeDraft(rosters.map((picks, i) => ({ slot: i + 1, picks })), NBA_SLOTS, NBA_ELIG);
    expect(g.map((x) => x.place).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("styles use the sport's age bands", () => {
    const vet = { age: 31, position: "C" };
    expect(styleLean(vet, "youth", { young: 25, old: 30 })).toBeLessThan(1);
    expect(styleLean({ age: 25, position: "C" }, "youth", { young: 25, old: 30 })).toBeGreaterThan(1);
  });
});
