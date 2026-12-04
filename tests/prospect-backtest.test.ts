import { describe, expect, it } from "vitest";
import { backtestOnField, type ChartPlayer } from "../src/lib/prospect-backtest";
import type { PastPlayer } from "../src/lib/prospect-comps";

describe("on-field back-test", () => {
  it("links past picks to their last college season and scores each part against careers", () => {
    const past: PastPlayer[] = Array.from({ length: 30 }, (_, i) => ({
      year: 2021, pick: i + 1, round: 1, name: `Player ${String.fromCharCode(65 + (i % 26))}${i}`, pos: "WR", group: "WR", school: `School ${i}`, heightIn: 72, weightLb: 200, grade: 80, ovr: 30 - ((i * 7) % 30), seasons: 3, season: {},
      // Careers follow the charting grade (below), not the pre-draft rank.
      outcome: { wAv: i * 2, games: 50, started: 3, proBowls: 0, allPro: 0, age: 21 },
    }));
    const chart: ChartPlayer[] = past.map((p, i) => ({ pffId: 1000 + i, name: p.name, position: "WR", team: p.school, stats: { rec_grades_offense: 55 + i, rec_grades_pass_route: 54 + i, rec_yprr: 1 + i / 20 } }));
    const r = backtestOnField(past, new Map([[2020, chart.slice(0, 28)]]));
    expect(r.of).toBe(30);
    expect(r.linked).toBe(28);
    expect(r.all.onField).toBeGreaterThan(0.95);
    expect(r.all.outlook!).toBeLessThan(0.5);
    expect(r.best!.outlook).toBe(0);
    expect(r.best!.onField).toBeGreaterThan(0);
    expect(r.best!.score).toBeGreaterThan(0.95);
    expect(r.rows[0]).toMatchObject({ group: "WR", n: 28 });
    expect(r.lines[0]).toBe("Matched 28 of 30 drafted players to their last college season.");
    // A class with no charting season loaded isn't counted.
    expect(backtestOnField(past, new Map()).linked).toBe(0);
  });
});
