import { describe, expect, it } from "vitest";
import { availabilityMultiplier, blendLines, observedLine, priorLine, projectPlayerWeek } from "./projection-model";
import { DEFAULT_SCORING } from "./league-settings";
import { scoreStatLine } from "./scoring";

const neutralContext = {
  matchupRatio: null,
  impliedTotal: null,
  spread: null,
  windMph: null,
  precipPct: null,
  dome: false,
  bye: false,
  injuryStatus: "",
};

describe("priorLine", () => {
  it("scales an archetype to the requested point total", () => {
    const line = priorLine("WR", 14);
    expect(scoreStatLine(line, "WR", DEFAULT_SCORING)).toBeCloseTo(14, 1);
  });
});

describe("observedLine", () => {
  it("weights recent games more heavily", () => {
    const { line, games } = observedLine(
      [
        { week: 1, stats: { rec: 2, rec_yd: 20 } },
        { week: 4, stats: { rec: 10, rec_yd: 100 } },
      ],
      4,
    );
    expect(games).toBe(2);
    expect(line["rec"]!).toBeGreaterThan(6);
  });
});

describe("blendLines", () => {
  it("leans on the prior with few games and on observed with many", () => {
    const early = blendLines({ rec: 4 }, { rec: 10 }, 1);
    const late = blendLines({ rec: 4 }, { rec: 10 }, 12);
    expect(early["rec"]!).toBeLessThan(late["rec"]!);
    expect(late["rec"]!).toBeGreaterThan(8);
  });
});

describe("availabilityMultiplier", () => {
  it("zeroes players ruled out and trims questionable ones", () => {
    expect(availabilityMultiplier("Out")).toBe(0);
    expect(availabilityMultiplier("IR")).toBe(0);
    expect(availabilityMultiplier("Questionable")).toBeLessThan(1);
    expect(availabilityMultiplier("")).toBe(1);
  });
});

describe("projectPlayerWeek", () => {
  it("returns zero on a bye", () => {
    const result = projectPlayerWeek({
      position: "RB",
      priorPoints: 15,
      observed: [],
      throughWeek: 5,
      context: { ...neutralContext, bye: true },
    });
    expect(result.points).toBe(0);
  });

  it("rewards a good matchup and a high team total", () => {
    const base = projectPlayerWeek({ position: "WR", priorPoints: 12, observed: [], throughWeek: 5, context: neutralContext });
    const boosted = projectPlayerWeek({
      position: "WR",
      priorPoints: 12,
      observed: [],
      throughWeek: 5,
      context: { ...neutralContext, matchupRatio: 1.25, impliedTotal: 28 },
    });
    expect(boosted.points).toBeGreaterThan(base.points);
    expect(boosted.contributions.matchup).toBeGreaterThan(0);
    expect(boosted.contributions.gameScript).toBeGreaterThan(0);
  });

  it("docks passing games in heavy wind but not in a dome", () => {
    const windy = projectPlayerWeek({
      position: "QB",
      priorPoints: 20,
      observed: [],
      throughWeek: 5,
      context: { ...neutralContext, windMph: 25 },
    });
    const indoors = projectPlayerWeek({
      position: "QB",
      priorPoints: 20,
      observed: [],
      throughWeek: 5,
      context: { ...neutralContext, windMph: 25, dome: true },
    });
    expect(windy.points).toBeLessThan(indoors.points);
  });

  it("gains confidence once games and odds are available", () => {
    const observed = [1, 2, 3, 4].map((week) => ({ week, stats: { rec: 5, rec_yd: 60, rec_tgt: 7 } }));
    const result = projectPlayerWeek({
      position: "WR",
      priorPoints: 12,
      observed,
      throughWeek: 5,
      context: { ...neutralContext, impliedTotal: 24, spread: -3 },
    });
    expect(result.confidence).toBe("high");
    expect(result.contributions.games).toBe(4);
  });
});

describe("breakout cap", () => {
  it("limits a two-game spike to at most 4 points over the prior", () => {
    const spike = { rec: 6, rec_yd: 110, rec_td: 1, tgt: 8 };
    const r = projectPlayerWeek({ position: "WR", priorPoints: 6, observed: [{ week: 6, stats: spike }, { week: 7, stats: spike }], throughWeek: 7, context: neutralContext });
    expect(r.contributions.base).toBeLessThanOrEqual(6 + 4 + 0.05);
  });
});
