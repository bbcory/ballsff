import { describe, expect, it } from "vitest";
import { FORECAST_YEARS, leagueForecast, tierFor, valueAt, type ForecastInputTeam } from "@/lib/dynasty-forecast";

const SLOTS = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 8 }];

function roster(id: string, ages: number, scale: number): ForecastInputTeam["players"] {
  const mk = (pos: string, n: number, v: number, a: number) => Array.from({ length: n }, (_, i) => ({ id: `${id}-${pos}${i}`, name: `${pos}${i} ${id}son`, position: pos, age: a + i, value: Math.round(v * scale * (1 - i * 0.22)) }));
  return [...mk("QB", 3, 6000, ages + 2), ...mk("RB", 5, 5000, ages - 1), ...mk("WR", 6, 5500, ages), ...mk("TE", 2, 3500, ages + 1)];
}

const teams: ForecastInputTeam[] = [
  { id: "old", name: "Old Guard", players: roster("old", 29, 1.25), picks: [] },
  { id: "young", name: "Kid Table", players: roster("young", 22, 0.85), picks: [{ season: 2027, round: 1, value: 5200 }, { season: 2027, round: 1, value: 4000 }, { season: 2028, round: 1, value: 4500 }, { season: 2028, round: 2, value: 1800 }] },
  ...Array.from({ length: 10 }, (_, i) => ({ id: `mid${i}`, name: `Mid ${i}`, players: roster(`mid${i}`, 25 + (i % 3), 0.9 + i * 0.02), picks: [{ season: 2027, round: 1, value: 3500 }, { season: 2028, round: 1, value: 3500 }] })),
];

describe("valueAt", () => {
  it("holds a prime player, drops an old one, and brackets the base case", () => {
    expect(valueAt(5000, "RB", 30, 2)).toBeLessThan(5000 * 0.7);
    expect(valueAt(5000, "WR", 25, 1)).toBeGreaterThan(4500);
    for (const [pos, age] of [["RB", 23], ["WR", 30], ["QB", 27], ["TE", 22]] as const) {
      const base = valueAt(4000, pos, age, 3);
      expect(valueAt(4000, pos, age, 3, "best")).toBeGreaterThanOrEqual(base);
      expect(valueAt(4000, pos, age, 3, "worst")).toBeLessThanOrEqual(base);
    }
    expect(valueAt(4000, "WR", 26, 0, "worst")).toBe(4000);
  });
});

describe("leagueForecast", () => {
  const f = leagueForecast(teams, SLOTS, 2026);
  const old = f.teams.find((t) => t.teamId === "old")!;
  const young = f.teams.find((t) => t.teamId === "young")!;

  it("covers this season plus five, every team ranked once a season", () => {
    expect(f.seasons).toEqual([2026, 2027, 2028, 2029, 2030, 2031]);
    expect(old.years).toHaveLength(FORECAST_YEARS);
    for (let y = 0; y < FORECAST_YEARS; y++) {
      const ranks = f.teams.map((t) => t.years[y]!.rank).sort((a, b) => a - b);
      expect(ranks[0]).toBe(1);
      expect(Math.max(...ranks)).toBeLessThanOrEqual(12);
    }
  });

  it("an old contender peaks now and fades; a young team with picks climbs", () => {
    expect(old.years[0]!.rank).toBe(1);
    expect(old.peak.season).toBe(2026);
    expect(old.years[4]!.rank).toBeGreaterThan(old.years[0]!.rank);
    expect(young.years[0]!.rank).toBeGreaterThan(young.years[3]!.rank);
    expect(young.peak.season).toBeGreaterThan(2026);
    expect(young.years[1]!.arrivals).toHaveLength(2);
  });

  it("best and worst case bracket the projected rank; this season has no range", () => {
    for (const t of f.teams) for (const y of t.years) {
      expect(y.bestRank).toBeLessThanOrEqual(y.rank);
      expect(y.worstRank).toBeGreaterThanOrEqual(y.rank);
      if (y.offset === 0) expect(y.bestRank).toBe(y.worstRank);
    }
  });

  it("writes a headline, specific notes and one action for every season, with no repeated note inside a season", () => {
    for (const t of f.teams) for (const y of t.years) {
      expect(y.headline).toMatch(/of 12/);
      expect(y.notes.length).toBeGreaterThanOrEqual(1);
      expect(new Set(y.notes).size).toBe(y.notes.length);
      expect(y.action.length).toBeGreaterThan(30);
      for (const s of [y.headline, y.action, ...y.notes]) expect(s).not.toMatch(/undefined|NaN|null/);
    }
    expect(old.summary).toMatch(/best projected year/);
  });

  it("a team's write-up changes from season to season", () => {
    const actions = new Set(old.years.slice(0, 3).map((y) => y.action));
    expect(actions.size).toBeGreaterThan(1);
  });

  it("tiers follow rank thirds", () => {
    expect(tierFor(1, 12)).toBe("favorite");
    expect(tierFor(4, 12)).toBe("contender");
    expect(tierFor(6, 12)).toBe("playoff");
    expect(tierFor(8, 12)).toBe("bubble");
    expect(tierFor(11, 12)).toBe("rebuilding");
  });

  it("core assets carry a value for every season", () => {
    expect(young.core.length).toBeGreaterThan(4);
    for (const c of young.core) expect(c.values).toHaveLength(FORECAST_YEARS);
    expect(young.core.some((c) => c.pick)).toBe(true);
  });
});
